import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

/**
 * 判断当前是否运行在 Tauri 容器里。
 * 在纯浏览器（`npm run dev` 直接开网页）下会自动退回 localStorage 实现，
 * 方便只调 UI 时不必启动 Rust 侧。
 */
export const isTauri = (): boolean =>
    typeof window !== 'undefined' && '__TAURI_INTERNALS__' in (window as any);

/** 统一调用 Rust 命令，非 Tauri 环境下给出明确报错。 */
export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
    if (!isTauri()) {
        throw new Error(`原生能力不可用：${command}（当前不在 Tauri 环境中运行）`);
    }
    return invoke<T>(command, args);
}

/** 订阅 Rust 侧推送的事件，返回取消订阅函数。 */
export async function subscribe<T>(event: string, handler: (payload: T) => void): Promise<UnlistenFn> {
    if (!isTauri()) return () => { };
    return listen<T>(event, (e) => handler(e.payload));
}

/** 原生能力集合：路径配置、目录选择、备份导入导出、主色提取。 */
export const native = {
    isAvailable: isTauri,
    getPathConfig: () =>
        call<{ dataPath?: string; defaultPath: string }>('get_path_config'),
    selectFolder: () => call<string | null>('select_folder'),
    setDataPath: (path: string) => call<boolean>('set_data_path', { path }),
    saveBackup: (data: unknown) => call<string | null>('save_backup', { data }),
    loadBackup: () => call<any | null>('load_backup'),
    extractColor: (url: string) => call<number[] | null>('extract_color', { url }),
    saveImage: (url: string, fileName: string) =>
        call<string | null>('save_image', { url, fileName }),
};
