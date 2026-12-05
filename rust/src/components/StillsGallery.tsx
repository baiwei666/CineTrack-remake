import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, X, ChevronLeft, ChevronRight, Check, Loader2, Maximize2 } from 'lucide-react';
import { native } from '../lib/bridge';
import { toOriginalUrl, buildImageFileName } from '../lib/media';

const EASE = [0.16, 1, 0.3, 1] as const;

interface StillsGalleryProps {
    images: string[];
    title: string;
}

/**
 * 剧照画廊。
 *
 * 之前是一行横向滚动 + 隐藏滚动条：桌面上鼠标滚轮只会纵向滚，看起来就是「拖不动」，
 * 而且 `object-cover` 把画面裁掉了。这里改成网格缩略图 + 灯箱查看：
 * 缩略图能一眼看全，点开是完整原图，并支持原图下载。
 */
export default function StillsGallery({ images, title }: StillsGalleryProps) {
    const [active, setActive] = useState<number | null>(null);
    const [downloading, setDownloading] = useState<number | null>(null);
    const [savedHint, setSavedHint] = useState<string | null>(null);

    const isOpen = active !== null;

    const close = useCallback(() => setActive(null), []);
    const prev = useCallback(() => setActive(i => (i === null ? i : (i - 1 + images.length) % images.length)), [images.length]);
    const next = useCallback(() => setActive(i => (i === null ? i : (i + 1) % images.length)), [images.length]);

    // 键盘操作：Esc 关闭、左右切换
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close();
            else if (e.key === 'ArrowLeft') prev();
            else if (e.key === 'ArrowRight') next();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, close, prev, next]);

    // 打开灯箱时锁定页面滚动
    useEffect(() => {
        if (!isOpen) return;
        const original = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = original; };
    }, [isOpen]);

    const handleDownload = async (index: number) => {
        const source = images[index];
        if (!source) return;

        const originalUrl = toOriginalUrl(source);
        const fileName = buildImageFileName(title, index, originalUrl);
        setDownloading(index);

        try {
            if (native.isAvailable()) {
                const saved = await native.saveImage(originalUrl, fileName);
                if (saved) {
                    setSavedHint(`已保存到 ${saved}`);
                    setTimeout(() => setSavedHint(null), 4000);
                }
            } else {
                // 浏览器预览模式：交给浏览器下载
                const a = document.createElement('a');
                a.href = originalUrl;
                a.download = fileName;
                a.target = '_blank';
                a.rel = 'noreferrer';
                document.body.appendChild(a);
                a.click();
                a.remove();
            }
        } catch (e) {
            alert(`下载失败: ${e}`);
        } finally {
            setDownloading(null);
        }
    };

    if (!images || images.length === 0) return null;

    return (
        <>
            {/* 缩略图网格：完整展示，不裁剪成一条 */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {images.map((img, idx) => (
                    <div
                        key={`${img}-${idx}`}
                        className="group relative aspect-video rounded-2xl overflow-hidden bg-glass-soft cursor-zoom-in"
                        style={{ border: '1px solid var(--glass-border)' }}
                        onClick={() => setActive(idx)}
                    >
                        <img
                            src={img}
                            alt={`${title} 剧照 ${idx + 1}`}
                            className="w-full h-full object-cover transition-transform duration-500 ease-glass group-hover:scale-[1.04]"
                            loading="lazy"
                        />

                        {/* 悬停遮罩 */}
                        <div
                            className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-glass"
                            style={{ backgroundColor: 'rgba(6,10,19,0.45)', backdropFilter: 'blur(2px)' }}
                        >
                            <span className="w-9 h-9 rounded-full flex items-center justify-center"
                                style={{ backgroundColor: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.25)' }}>
                                <Maximize2 size={15} className="text-ink" />
                            </span>
                        </div>

                        {/* 单张下载 */}
                        <button
                            onClick={(e) => { e.stopPropagation(); handleDownload(idx); }}
                            disabled={downloading === idx}
                            className="absolute bottom-2 right-2 w-8 h-8 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500 ease-glass disabled:opacity-100"
                            style={{
                                backgroundColor: 'rgba(6,10,19,0.6)',
                                backdropFilter: 'blur(20px)',
                                border: '1px solid rgba(255,255,255,0.18)',
                            }}
                            title="下载原图"
                        >
                            {downloading === idx
                                ? <Loader2 size={13} className="text-ink animate-spin" />
                                : <Download size={13} className="text-ink" />}
                        </button>
                    </div>
                ))}
            </div>

            {/* 灯箱：查看完整原图 */}
            {createPortal(
                <AnimatePresence>
                    {isOpen && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.3, ease: EASE }}
                            className="fixed inset-0 z-[60] flex flex-col"
                            style={{ backgroundColor: 'rgba(3,7,18,0.88)', backdropFilter: 'blur(24px) saturate(140%)' }}
                            onClick={close}
                        >
                            {/* 顶部栏 */}
                            <div className="flex items-center justify-between px-6 py-4 shrink-0" onClick={e => e.stopPropagation()}>
                                <div className="flex items-center gap-3">
                                    <span className="label-caps">{title}</span>
                                    <span className="chip tabular">
                                        {active! + 1} / {images.length}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleDownload(active!)}
                                        disabled={downloading === active}
                                        className="btn-glass !py-2 !px-4 !text-[13px]"
                                    >
                                        {downloading === active
                                            ? <><Loader2 size={14} className="animate-spin" /> 保存中</>
                                            : <><Download size={14} /> 下载原图</>}
                                    </button>
                                    <button onClick={close} className="btn-glass !p-2.5 rounded-full" aria-label="关闭">
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* 主图 */}
                            <div className="flex-1 flex items-center justify-center px-4 md:px-16 pb-4 min-h-0" onClick={e => e.stopPropagation()}>
                                {images.length > 1 && (
                                    <button
                                        onClick={prev}
                                        className="absolute left-3 md:left-6 w-11 h-11 rounded-full flex items-center justify-center transition-all duration-500 ease-glass hover:-translate-x-0.5"
                                        style={{
                                            backgroundColor: 'rgba(255,255,255,0.08)',
                                            backdropFilter: 'blur(20px)',
                                            border: '1px solid rgba(255,255,255,0.15)',
                                        }}
                                        aria-label="上一张"
                                    >
                                        <ChevronLeft size={20} className="text-ink" />
                                    </button>
                                )}

                                <motion.img
                                    key={active}
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.4, ease: EASE }}
                                    src={toOriginalUrl(images[active!])}
                                    alt={`${title} 剧照 ${active! + 1}`}
                                    className="max-w-full max-h-full object-contain rounded-2xl"
                                    style={{
                                        boxShadow: '0 32px 80px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.2)',
                                        // 暗色剧照在深色幕布上会失去边界，用 1px 高光把轮廓勾出来
                                        border: '1px solid rgba(255,255,255,0.16)',
                                    }}
                                />

                                {images.length > 1 && (
                                    <button
                                        onClick={next}
                                        className="absolute right-3 md:right-6 w-11 h-11 rounded-full flex items-center justify-center transition-all duration-500 ease-glass hover:translate-x-0.5"
                                        style={{
                                            backgroundColor: 'rgba(255,255,255,0.08)',
                                            backdropFilter: 'blur(20px)',
                                            border: '1px solid rgba(255,255,255,0.15)',
                                        }}
                                        aria-label="下一张"
                                    >
                                        <ChevronRight size={20} className="text-ink" />
                                    </button>
                                )}
                            </div>

                            {/* 保存提示 */}
                            <AnimatePresence>
                                {savedHint && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: 8 }}
                                        transition={{ duration: 0.3, ease: EASE }}
                                        className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-full"
                                        style={{
                                            backgroundColor: 'rgba(228,184,99,0.14)',
                                            border: '1px solid rgba(228,184,99,0.35)',
                                            backdropFilter: 'blur(20px)',
                                        }}
                                    >
                                        <Check size={13} style={{ color: 'var(--champagne)' }} />
                                        <span className="text-[12px]" style={{ color: 'var(--champagne)' }}>{savedHint}</span>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </>
    );
}
