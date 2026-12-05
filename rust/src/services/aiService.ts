import { MovieRecord, AppSettings, LibraryInsights } from '../types';
import { call, isTauri, subscribe } from '../lib/bridge';

/**
 * AI 服务（薄封装）。
 *
 * 分批调用、失败跳过、合集合并去重、本地统计聚合等逻辑已全部移入
 * `src-tauri/src/ai.rs`；前端只负责：
 * 1. 把影片裁剪成精简结构传过去；
 * 2. 订阅 `ai://progress` 事件驱动进度条；
 * 3. 把返回的 movieIds 还原成完整影片对象。
 */

export interface CollectionSuggestion {
    id: string;
    name: string;
    description: string;
    movieIds: string[];
    movies: MovieRecord[];
    reason: string;
    confidence: number;
}

export interface BatchProgress {
    current: number;
    total: number;
    status: string;
}

const PROGRESS_EVENT = 'ai://progress';

function toAiMovies(movies: MovieRecord[]) {
    return movies.map((m) => ({
        id: m.id,
        title: m.title,
        year: m.year ?? 0,
        director: m.director ?? null,
        collectionId: m.collectionId ?? null,
        collectionName: m.collectionName ?? null,
        tags: m.tags ?? [],
        rating: m.rating ?? 0,
    }));
}

function toAiSettings(settings: AppSettings) {
    return {
        provider: settings.aiProvider,
        apiKey: settings.aiApiKey ?? '',
        model: settings.aiModel ?? '',
    };
}

/** 在任务执行期间转发 Rust 推送的进度，结束后自动退订。 */
async function withProgress<T>(
    onProgress: ((p: BatchProgress) => void) | undefined,
    run: () => Promise<T>
): Promise<T> {
    if (!onProgress) return run();

    const unlisten = await subscribe<BatchProgress>(PROGRESS_EVENT, (payload) => {
        try {
            onProgress(payload);
        } catch (e) {
            console.error('[AIService] progress handler error', e);
        }
    });

    try {
        return await run();
    } finally {
        unlisten();
    }
}

export async function analyzeForCollectionsBatched(
    movies: MovieRecord[],
    appSettings: AppSettings,
    onProgress?: (progress: BatchProgress) => void
): Promise<CollectionSuggestion[]> {
    if (movies.length === 0) return [];

    if (appSettings.aiProvider === 'Mock' || !appSettings.aiApiKey) {
        throw new Error('NO_AI_CONFIG');
    }

    if (!isTauri()) {
        throw new Error('AI 分析需要在 CineTrack 桌面应用中运行');
    }

    const raw = await withProgress(onProgress, () =>
        call<Omit<CollectionSuggestion, 'movies'>[]>('ai_suggest_collections', {
            movies: toAiMovies(movies),
            settings: toAiSettings(appSettings),
        })
    );

    const byId = new Map(movies.map((m) => [m.id, m]));

    return raw
        .map((s) => ({
            ...s,
            movies: s.movieIds.map((id) => byId.get(id)).filter(Boolean) as MovieRecord[],
        }))
        .filter((s) => s.movieIds.length >= 2);
}

export async function generateLibraryInsights(
    movies: MovieRecord[],
    appSettings: AppSettings,
    onProgress?: (progress: BatchProgress) => void
): Promise<LibraryInsights> {
    if (movies.length === 0) {
        throw new Error('没有足够的电影数据进行分析');
    }

    if (appSettings.aiProvider === 'Mock' || !appSettings.aiApiKey) {
        throw new Error('NO_AI_CONFIG');
    }

    if (!isTauri()) {
        throw new Error('AI 分析需要在 CineTrack 桌面应用中运行');
    }

    return withProgress(onProgress, () =>
        call<LibraryInsights>('ai_library_insights', {
            movies: toAiMovies(movies),
            settings: toAiSettings(appSettings),
        })
    );
}
