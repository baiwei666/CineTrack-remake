import { MovieRecord, AppSettings } from './types';
import { call, isTauri, native } from './lib/bridge';

export const formatDate = (dateStr?: string) => {
  if (!dateStr) return '未知日期';
  try {
    return new Date(dateStr).toLocaleDateString('zh-CN');
  } catch (e) {
    return dateStr;
  }
};

export const generateId = () => Math.random().toString(36).substr(2, 9);

/**
 * 数据访问层。
 *
 * Rust 侧把 movies / settings / theme 作为一个整体快照存进 data.json，
 * 这里维持「内存缓存 + 串行落盘」的策略：
 * - 读取只在首次访问时发生一次（惰性 + 单例 Promise），之后全部走缓存；
 * - 写入按调用顺序排队，避免并发 rename 互相覆盖；
 * - 浏览器环境退回 localStorage，保证纯前端调试也能跑。
 *
 * 注意：`ThemeProvider` 是 `DataProvider` 的子组件，其 effect 会先执行，
 * 因此所有读写方法都必须 `await ensure()`，不能假设外部已经调用过 init()。
 */
const LS_MOVIES = 'cinetrack_data';
const LS_SETTINGS = 'cinetrack_settings';
const LS_THEME = 'cinetrack_theme';

interface Snapshot {
  movies: MovieRecord[];
  settings: AppSettings | null;
  theme: string;
}

const emptySnapshot = (): Snapshot => ({ movies: [], settings: null, theme: 'dark' });

class CineTrackDB {
  private cache: Snapshot | null = null;
  /** 磁盘上是否真的存在数据文件（区分「空库」与「首次运行」） */
  private hasFile = false;
  private writeQueue: Promise<unknown> = Promise.resolve();
  private initPromise: Promise<void> | null = null;

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.doInit();
    }
    return this.initPromise;
  }

  private ensure(): Promise<void> {
    return this.init();
  }

  private async doInit(): Promise<void> {
    if (isTauri()) {
      try {
        const raw = await call<any>('db_read');
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          this.cache = {
            movies: Array.isArray(raw.movies) ? raw.movies : [],
            settings: raw.settings ?? null,
            theme: typeof raw.theme === 'string' ? raw.theme : 'dark',
          };
          this.hasFile = true;
        } else {
          this.cache = emptySnapshot();
          this.hasFile = false;
        }
        return;
      } catch (e) {
        console.error('[db] 读取数据文件失败，退回浏览器存储:', e);
      }
    }

    // 浏览器兜底
    const lsMovies = localStorage.getItem(LS_MOVIES);
    const lsSettings = localStorage.getItem(LS_SETTINGS);
    const lsTheme = localStorage.getItem(LS_THEME);
    if (lsMovies || lsSettings) {
      this.cache = {
        movies: lsMovies ? JSON.parse(lsMovies) : [],
        settings: lsSettings ? JSON.parse(lsSettings) : null,
        theme: lsTheme || 'dark',
      };
      this.hasFile = true;
    } else {
      this.cache = emptySnapshot();
      this.hasFile = false;
    }
  }

  private snapshot(): Snapshot {
    return this.cache ?? emptySnapshot();
  }

  /** 串行落盘，并同步一份到 localStorage 作为浏览器兜底/迁移源。 */
  private persist(): Promise<void> {
    const data = this.snapshot();
    this.hasFile = true;

    if (isTauri()) {
      this.writeQueue = this.writeQueue
        .then(() => call<boolean>('db_write', { data }))
        .catch((e) => console.error('[db] 写入数据文件失败:', e));
    } else {
      localStorage.setItem(LS_MOVIES, JSON.stringify(data.movies));
      if (data.settings) localStorage.setItem(LS_SETTINGS, JSON.stringify(data.settings));
      localStorage.setItem(LS_THEME, data.theme);
    }

    return this.writeQueue as Promise<void>;
  }

  async getMovies(): Promise<MovieRecord[] | null> {
    await this.ensure();
    if (!this.hasFile) return null;
    return this.snapshot().movies;
  }

  async saveMovies(movies: MovieRecord[]) {
    await this.ensure();
    if (!this.cache) this.cache = emptySnapshot();
    this.cache.movies = movies;
    await this.persist();
  }

  async getAppSettings(): Promise<AppSettings | null> {
    await this.ensure();
    return this.snapshot().settings;
  }

  async saveAppSettings(settings: AppSettings) {
    await this.ensure();
    if (!this.cache) this.cache = emptySnapshot();
    this.cache.settings = settings;
    await this.persist();
  }

  async getTheme(): Promise<string | null> {
    await this.ensure();
    return this.snapshot().theme ?? null;
  }

  async saveTheme(theme: string) {
    await this.ensure();
    if (!this.cache) this.cache = emptySnapshot();
    this.cache.theme = theme;
    await this.persist();
  }
}

export const db = new CineTrackDB();

/** 原生能力统一出口，供设置页等组件使用。 */
export { native };
