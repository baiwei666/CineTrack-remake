import React, { useEffect, useState } from 'react';
import { Minus, Square, Copy, X } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauri } from '../lib/bridge';

/**
 * 自绘窗口控制按钮。
 *
 * 窗口使用 `decorations: false` 以保留沉浸式标题栏，因此最小化/最大化/关闭
 * 需要自己实现。拖拽由外层的 `data-tauri-drag-region` 负责，按钮区域不参与拖拽。
 */
export default function WindowControls() {
    const available = isTauri();
    const [maximized, setMaximized] = useState(false);

    useEffect(() => {
        if (!available) return;

        const win = getCurrentWindow();
        let unlisten: (() => void) | undefined;
        let disposed = false;

        win.isMaximized().then(setMaximized).catch(() => { });
        win.onResized(() => {
            win.isMaximized().then((v) => !disposed && setMaximized(v)).catch(() => { });
        }).then((fn) => {
            if (disposed) fn();
            else unlisten = fn;
        });

        return () => {
            disposed = true;
            unlisten?.();
        };
    }, [available]);

    if (!available) return null;

    const win = getCurrentWindow();
    const base = 'w-9 h-8 flex items-center justify-center rounded-md transition';

    return (
        <div className="flex items-center gap-1">
            <button
                onClick={() => win.minimize()}
                className={`${base} text-muted hover:bg-black/5 hover:bg-glass`}
                title="最小化"
            >
                <Minus size={15} />
            </button>
            <button
                onClick={() => win.toggleMaximize()}
                className={`${base} text-muted hover:bg-black/5 hover:bg-glass`}
                title={maximized ? '还原' : '最大化'}
            >
                {maximized ? <Copy size={13} /> : <Square size={13} />}
            </button>
            <button
                onClick={() => win.close()}
                className={`${base} text-muted hover:bg-red-500 hover:text-white`}
                title="关闭"
            >
                <X size={15} />
            </button>
        </div>
    );
}
