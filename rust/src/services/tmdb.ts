import { MovieRecord } from '../types';
import { call, isTauri } from '../lib/bridge';

/**
 * TMDB 服务（薄封装）。
 *
 * 真正的 HTTP 请求、字段映射、错误处理全部在 Rust 侧（`src-tauri/src/tmdb.rs`），
 * 这里只保留与原实现一致的函数签名，业务组件无需改动。
 */

export const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

export interface TMDBSearchResult {
    id: number;
    title?: string;
    name?: string;
    media_type: 'movie' | 'tv';
    poster_path?: string;
    release_date?: string;
    first_air_date?: string;
    overview?: string;
    vote_average?: number;
}

export const searchTMDB = async (query: string, apiKey: string): Promise<TMDBSearchResult[]> => {
    if (!query || !apiKey || !isTauri()) return [];
    try {
        return await call<TMDBSearchResult[]>('tmdb_search', { apiKey, query });
    } catch (error) {
        console.error('TMDB Search Error:', error);
        return [];
    }
};

export const getTMDBDetails = async (
    id: number,
    type: 'movie' | 'tv',
    apiKey: string
): Promise<Partial<MovieRecord> | null> => {
    if (!id || !apiKey || !isTauri()) return null;
    try {
        return await call<Partial<MovieRecord> | null>('tmdb_details', {
            apiKey,
            id,
            mediaType: type,
        });
    } catch (error) {
        console.error('TMDB Detail Error:', error);
        return null;
    }
};

export const getTMDBSeasonDetails = async (id: number, seasonNumber: number, apiKey: string) => {
    if (!id || !apiKey || !isTauri()) return null;
    try {
        return await call<any | null>('tmdb_season', {
            apiKey,
            id,
            season: seasonNumber,
        });
    } catch (error) {
        console.error('Failed to fetch season details', error);
        return null;
    }
};

/** 添加记录时同步季封面/简介用的轻量接口。 */
export const getTMDBSeasonSummary = async (id: number, seasonNumber: number, apiKey: string) => {
    if (!id || !apiKey || !isTauri()) return null;
    try {
        return await call<{
            poster_path?: string;
            overview: string;
            air_date?: string;
            year: number;
        } | null>('tmdb_season_summary', {
            apiKey,
            id,
            season: seasonNumber,
        });
    } catch (error) {
        console.error('Failed to fetch season summary', error);
        return null;
    }
};
