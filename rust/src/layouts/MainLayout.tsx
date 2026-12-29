import React, { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Clapperboard, LayoutGrid, List as ListIcon, BrainCircuit,
    Share2, Sun, Moon, Settings, Plus
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import SettingsModal from '../components/SettingsModal';
import AddEditModal from '../components/AddEditModal';
import ShareExportModal from '../components/ShareExportModal';
import WindowControls from '../components/WindowControls';
import AmbientBackdrop from '../components/AmbientBackdrop';

export default function MainLayout() {
    const { theme, toggleTheme } = useTheme();
    const {
        movies, setMovies, appSettings, saveSettings, clearAllData,
        stats
    } = useData();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);

    const [globalBackground, setGlobalBackground] = useState<string | null>(null);

    const navClass = ({ isActive }: { isActive: boolean }) =>
        `nav-item ${isActive ? 'nav-item-active' : ''}`;

    return (
        <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-night text-ink">
            {/* 背景光层：所有玻璃都从这一层取光 */}
            <AmbientBackdrop />

            {/* 详情页的沉浸式海报背景（模糊后作为玻璃的折射源） */}
            <div className="fixed inset-0 z-0 pointer-events-none">
                <AnimatePresence mode="wait">
                    {globalBackground && (
                        <motion.div
                            key={globalBackground}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                            className="absolute inset-0"
                        >
                            <img
                                src={globalBackground}
                                className="w-full h-full object-cover blur-[100px] scale-125 opacity-30"
                                alt=""
                            />
                            <div
                                className="absolute inset-0"
                                style={{ backgroundColor: 'var(--night-deep)', opacity: 0.55 }}
                            />
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* 自绘标题栏 */}
            <div
                data-tauri-drag-region
                className="relative z-50 h-9 shrink-0 flex items-center justify-end px-3 select-none"
            >
                <WindowControls />
            </div>

            {/* 窄屏头部 */}
            <div
                data-tauri-drag-region
                className="md:hidden relative z-40 flex items-center justify-between px-5 pb-4 select-none"
            >
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: 'rgba(228,184,99,0.16)', border: '1px solid rgba(228,184,99,0.35)' }}
                    >
                        <Clapperboard size={16} style={{ color: 'var(--champagne)' }} />
                    </div>
                    <span className="text-ink font-medium tracking-tight text-[16px]">CineTrack</span>
                </div>
                <div className="flex items-center gap-1">
                    <button onClick={toggleTheme} className="btn-ghost" aria-label="切换主题">
                        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                    </button>
                    <button onClick={() => setIsSettingsOpen(true)} className="btn-ghost" aria-label="设置">
                        <Settings size={18} />
                    </button>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="w-9 h-9 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: 'var(--champagne)', color: 'var(--on-champagne)' }}
                        aria-label="添加观影"
                    >
                        <Plus size={18} />
                    </button>
                </div>
            </div>

            <div className="relative z-10 flex-1 flex overflow-hidden">
                {/* 侧栏：一块完整玻璃 */}
                <aside className="hidden md:flex flex-col w-[264px] shrink-0 m-4 mr-0 p-5 glass rounded-panel">
                    <div className="flex items-center gap-3 px-2 pt-1 pb-8">
                        <div
                            className="w-10 h-10 rounded-2xl flex items-center justify-center"
                            style={{
                                backgroundColor: 'rgba(228,184,99,0.14)',
                                border: '1px solid rgba(228,184,99,0.32)',
                                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
                            }}
                        >
                            <Clapperboard size={20} style={{ color: 'var(--champagne)' }} />
                        </div>
                        <div className="flex flex-col leading-none">
                            <span className="text-ink font-medium text-[16px] tracking-tight">CineTrack</span>
                            <span className="label-caps mt-1.5 text-[10px]">观影档案</span>
                        </div>
                    </div>

                    <nav className="flex-1 space-y-1.5 overflow-y-auto scrollbar-none -mx-1 px-1">
                        <NavLink to="/dashboard" className={navClass}>
                            <LayoutGrid size={18} /> 仪表盘
                        </NavLink>
                        <NavLink to="/library" className={navClass}>
                            <ListIcon size={18} /> 全部记录
                        </NavLink>
                        <NavLink to="/analysis" className={navClass}>
                            <BrainCircuit size={18} /> AI 分析
                        </NavLink>

                        {appSettings.savedViews && appSettings.savedViews.length > 0 && (
                            <div className="pt-6">
                                <h3 className="label-caps px-4 mb-2">智能视图</h3>
                                <div className="space-y-1">
                                    {appSettings.savedViews.map(view => (
                                        <NavLink key={view.id} to={`/library?view=${view.id}`} className="nav-item text-[13px] py-2">
                                            <LayoutGrid size={14} /> {view.name}
                                        </NavLink>
                                    ))}
                                </div>
                            </div>
                        )}
                    </nav>

                    <div className="pt-4 mt-4 space-y-1" style={{ borderTop: '1px solid var(--glass-border)' }}>
                        <button onClick={() => setIsShareOpen(true)} className="nav-item">
                            <Share2 size={16} /> 分享长图
                        </button>
                        <button onClick={toggleTheme} className="nav-item">
                            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                            {theme === 'dark' ? '浅色模式' : '深色模式'}
                        </button>
                        <button onClick={() => setIsSettingsOpen(true)} className="nav-item">
                            <Settings size={16} /> 设置与数据
                        </button>
                        <button
                            onClick={() => setIsModalOpen(true)}
                            className="cta w-full mt-3 py-3 text-[14px]"
                        >
                            <Plus size={17} /> 添加观影
                        </button>
                    </div>
                </aside>

                {/* 主内容 */}
                <main id="main-scroll" className="flex-1 overflow-y-auto h-full px-4 md:px-8 pb-10">
                    <div className="mx-auto w-full max-w-page pt-1">
                        <Outlet context={{ setGlobalBackground }} />
                    </div>
                </main>
            </div>

            {isModalOpen && (
                <AddEditModal
                    onClose={() => setIsModalOpen(false)}
                    onSave={(m) => {
                        if (typeof m === 'object') {
                            setMovies(prev => [m, ...prev]);
                        }
                        setIsModalOpen(false);
                    }}
                    editingMovie={null}
                    appSettings={appSettings}
                />
            )}

            {isSettingsOpen && (
                <SettingsModal
                    onClose={() => setIsSettingsOpen(false)}
                    onSave={(s) => { saveSettings(s); setIsSettingsOpen(false); }}
                    onForceSave={clearAllData}
                    initialSettings={appSettings}
                    movies={movies}
                    setMovies={setMovies}
                />
            )}

            {isShareOpen && (
                <ShareExportModal
                    onClose={() => setIsShareOpen(false)}
                    movies={movies}
                    aiAnalysis={null}
                    stats={stats}
                />
            )}
        </div>
    );
}
