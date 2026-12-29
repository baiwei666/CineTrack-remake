import React, { useState, useMemo, useEffect, useLayoutEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    List as ListIcon, Search, Files, Film, Star, Layers, Quote, Clock, Calendar,
    User, Users, Edit2, Trash2, Filter, Folder, ArrowLeft
} from 'lucide-react';
import StarRating from '../components/StarRating';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import AddEditModal from '../components/AddEditModal';
import CollectionsView from '../components/CollectionsView';
import AddToCollectionModal from '../components/AddToCollectionModal';
import EditCollectionModal from '../components/EditCollectionModal';
import { formatDate, generateId } from '../utils';
import { useData } from '../context/DataContext';
import { FilterState, MovieRecord, FilterRule, SavedView, Collection } from '../types';
import FilterPanel from '../components/FilterPanel';

export default function Library() {
    const { movies, setMovies, appSettings, saveSettings, collections, setCollections } = useData();
    const navigate = useNavigate();

    const [searchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState<'records' | 'collections'>('records');
    const [viewingCollection, setViewingCollection] = useState<Collection | null>(null);
    const [editingCollection, setEditingCollection] = useState<Collection | null>(null);

    useEffect(() => {
        if (viewingCollection) {
            const current = collections.find(c => c.id === viewingCollection.id);
            if (current) setViewingCollection(current);
            else setViewingCollection(null);
        }
    }, [collections]);

    const handleUpdateCollection = (updated: Collection) => {
        setCollections(prev => prev.map(c => c.id === updated.id ? updated : c));
        setEditingCollection(null);
    };

    const handleDeleteCollection = () => {
        if (!editingCollection) return;
        if (confirm('确定要删除这个收藏夹吗？(不会删除里面的影片)')) {
            setCollections(prev => prev.filter(c => c.id !== editingCollection.id));
            setEditingCollection(null);
            setViewingCollection(null);
        }
    };

    const [showDuplicates, setShowDuplicates] = useState(false);
    const [movieToDelete, setMovieToDelete] = useState<MovieRecord | null>(null);
    const [editingMovie, setEditingMovie] = useState<MovieRecord | null>(null);
    const [addingToCollectionMovie, setAddingToCollectionMovie] = useState<MovieRecord | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const [showFilterPanel, setShowFilterPanel] = useState(false);
    const [advancedFilters, setAdvancedFilters] = useState<FilterRule[]>([]);

    useEffect(() => {
        const viewId = searchParams.get('view');
        if (viewId && appSettings.savedViews) {
            const view = appSettings.savedViews.find((v: SavedView) => v.id === viewId);
            if (view) {
                setAdvancedFilters(view.rules);
                setShowFilterPanel(true);
            }
        }
    }, [searchParams, appSettings.savedViews]);

    // 从详情页返回时恢复列表滚动位置（滚动发生在 MainLayout 的 main 容器上）
    const [initialScrollTop] = useState<number>(() => {
        const saved = sessionStorage.getItem('library_scroll_top');
        if (!saved) return 0;
        const parsed = parseInt(saved, 10);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    });

    useLayoutEffect(() => {
        sessionStorage.removeItem('library_scroll_top');
        if (!initialScrollTop) return;

        const container = document.getElementById('main-scroll');
        if (!container) return;

        const restore = () => {
            container.scrollTop = initialScrollTop;
        };
        restore();
        // 等布局/首帧渲染完成后再校正一次，避免被内容高度变化重置
        const raf = requestAnimationFrame(restore);
        const timer = window.setTimeout(restore, 80);
        return () => {
            cancelAnimationFrame(raf);
            clearTimeout(timer);
        };
    }, [initialScrollTop]);

    const handleCardClick = (id: string) => {
        const container = document.getElementById('main-scroll');
        const scrollTop = container ? container.scrollTop : window.scrollY;
        sessionStorage.setItem('library_scroll_top', String(scrollTop));
        navigate(`/movie/${id}`);
    };

    const handleSaveView = () => {
        const name = prompt("请输入视图名称 (例如 '2023高分科幻'):");
        if (name) {
            const newView: SavedView = {
                id: generateId(),
                name,
                icon: 'LayoutGrid',
                rules: advancedFilters
            };
            const updatedViews = [...(appSettings.savedViews || []), newView];
            saveSettings({ ...appSettings, savedViews: updatedViews });
        }
    };

    const [filters, setFilters] = useState<FilterState>({
        search: '',
        type: 'All',
        tag: 'All',
        sort: 'added_desc'
    });

    const allTags = useMemo(() => {
        const tags = new Set<string>();
        movies.forEach(m => m.tags?.forEach(t => tags.add(t)));
        return Array.from(tags).sort();
    }, [movies]);

    const duplicateIds = useMemo(() => {
        const lookup = new Map<string, string[]>();
        movies.forEach(m => {
            const key = m.title.toLowerCase().replace(/[^\w\u4e00-\u9fa5]/g, '');
            if (!lookup.has(key)) lookup.set(key, []);
            lookup.get(key)?.push(m.id);
        });
        const result = new Set<string>();
        for (const ids of lookup.values()) if (ids.length > 1) ids.forEach(id => result.add(id));
        return result;
    }, [movies]);

    const filteredMovies = useMemo(() => {
        let result = movies;

        if (viewingCollection) {
            result = result.filter(m => viewingCollection.movieIds.includes(m.id));
        }

        if (showDuplicates) return result.filter(m => duplicateIds.has(m.id)).sort((a, b) => a.title.localeCompare(b.title));

        return result.filter(m => {
            const searchLower = filters.search.toLowerCase();
            const matchSearch = m.title.toLowerCase().includes(searchLower) || m.tags.some(t => t.toLowerCase().includes(searchLower)) || m.actors?.some(a => a.toLowerCase().includes(searchLower)) || (m.director && m.director.toLowerCase().includes(searchLower));
            const matchType = filters.type === 'All' || m.type === filters.type;
            const matchTag = filters.tag === 'All' || m.tags.includes(filters.tag);

            const matchAdvanced = advancedFilters.every(rule => {
                const val = m[rule.field];
                if (val === undefined || val === null) return false;

                switch (rule.operator) {
                    case 'equals':
                        return String(val).toLowerCase() === String(rule.value).toLowerCase();
                    case 'contains':
                        if (Array.isArray(val)) return val.some(v => String(v).toLowerCase().includes(String(rule.value).toLowerCase()));
                        return String(val).toLowerCase().includes(String(rule.value).toLowerCase());
                    case 'gt':
                        return Number(val) > Number(rule.value);
                    case 'lt':
                        return Number(val) < Number(rule.value);
                    default:
                        return true;
                }
            });

            return matchSearch && matchType && matchTag && matchAdvanced;
        }).sort((a, b) => {
            switch (filters.sort) {
                case 'added_desc': return (new Date(b.createdAt || b.watchDate).getTime() || 0) - (new Date(a.createdAt || a.watchDate).getTime() || 0);
                case 'added_asc': return (new Date(a.createdAt || a.watchDate).getTime() || 0) - (new Date(b.createdAt || b.watchDate).getTime() || 0);
                case 'date_desc': return new Date(b.watchDate).getTime() - new Date(a.watchDate).getTime();
                case 'date_asc': return new Date(a.watchDate).getTime() - new Date(b.watchDate).getTime();
                case 'rating_desc': return b.rating - a.rating;
                case 'rating_asc': return a.rating - b.rating;
                case 'year_desc': return b.year - a.year;
                case 'year_asc': return a.year - b.year;
                case 'title_asc': return a.title.localeCompare(b.title, 'zh-CN');
                default: return 0;
            }
        });
    }, [movies, filters, showDuplicates, duplicateIds, viewingCollection, advancedFilters]);

    const handleDelete = () => {
        if (movieToDelete) {
            setMovies(prev => prev.filter(m => m.id !== movieToDelete.id));
            setMovieToDelete(null);
        }
    };

    const handleSave = (movie: MovieRecord) => {
        setMovies(prev => prev.map(m => m.id === movie.id ? movie : m));
        setEditingMovie(null);
        setIsModalOpen(false);
    };

    const showFilters = activeTab === 'records' || !!viewingCollection;
    const hasAdvancedFilter = showFilterPanel || advancedFilters.length > 0;

    const accentActiveStyle = {
        borderColor: 'rgba(228,184,99,0.4)',
        backgroundColor: 'rgba(228,184,99,0.1)',
    } as const;

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* 头部：标题 + 视图切换 + 筛选工具栏 */}
            <header className="glass p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                        {viewingCollection ? (
                            <>
                                <button
                                    onClick={() => setViewingCollection(null)}
                                    className="btn-glass !p-2.5 rounded-full shrink-0"
                                    aria-label="返回合集列表"
                                >
                                    <ArrowLeft size={18} />
                                </button>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <Folder size={18} style={{ color: 'var(--champagne)' }} />
                                        <h1 className="text-subheading text-ink truncate">{viewingCollection.name}</h1>
                                        <button
                                            onClick={() => setEditingCollection(viewingCollection)}
                                            className="btn-ghost !p-1.5"
                                            title="编辑合集"
                                        >
                                            <Edit2 size={14} />
                                        </button>
                                    </div>
                                    <p className="text-muted text-[12px] mt-1">
                                        包含 {viewingCollection.movieIds.length} 部影片
                                        {viewingCollection.description && <span className="text-dim"> · {viewingCollection.description}</span>}
                                    </p>
                                </div>
                            </>
                        ) : (
                            <div>
                                <p className="label-caps mb-2">Library</p>
                                <div className="flex items-center gap-3 min-w-0">
                                    <h1 className="text-heading text-ink whitespace-nowrap">全部记录</h1>
                                    {activeTab === 'records' && (
                                        <span className="chip tabular !px-3 !py-1.5 shrink-0">
                                            {filteredMovies.length} 条记录
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                        {showFilters && (
                            <button
                                onClick={() => setShowFilterPanel(!showFilterPanel)}
                                className={`btn-glass !h-11 !px-4 text-[13px] ${hasAdvancedFilter ? '!text-accent' : ''}`}
                                style={hasAdvancedFilter ? accentActiveStyle : undefined}
                                aria-expanded={showFilterPanel}
                            >
                                <Filter size={15} />
                                {showFilterPanel ? '收起筛选' : '高级筛选'}
                                {advancedFilters.length > 0 && (
                                    <span
                                        className="min-w-[18px] h-[18px] px-1 rounded-full text-[11px] tabular flex items-center justify-center"
                                        style={{ backgroundColor: 'rgba(228,184,99,0.18)', color: 'var(--champagne)' }}
                                    >
                                        {advancedFilters.length}
                                    </span>
                                )}
                            </button>
                        )}
                        {!viewingCollection && (
                            <div className="segment">
                                <button
                                    onClick={() => setActiveTab('records')}
                                    className={`segment-item ${activeTab === 'records' ? 'segment-item-active' : ''}`}
                                >
                                    <ListIcon size={15} /> 记录
                                </button>
                                <button
                                    onClick={() => setActiveTab('collections')}
                                    className={`segment-item ${activeTab === 'collections' ? 'segment-item-active' : ''}`}
                                >
                                    <Folder size={15} /> 合集
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {showFilters && (
                    <div className="mt-5 flex flex-col lg:flex-row lg:items-center gap-3">
                        <div className="relative flex-1 min-w-0">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim pointer-events-none" size={16} />
                            <input
                                type="text"
                                placeholder="搜片名 / 演员 / 标签"
                                value={filters.search}
                                onChange={e => setFilters({ ...filters, search: e.target.value })}
                                className="input !h-11 !py-0 !pl-10"
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
                            <select
                                value={filters.sort}
                                onChange={e => setFilters({ ...filters, sort: e.target.value as any })}
                                className="input !h-11 !py-0 flex-1 basis-[160px] lg:flex-none lg:w-[188px]"
                                aria-label="排序方式"
                            >
                                <option value="added_desc">添加时间 · 新→旧</option>
                                <option value="added_asc">添加时间 · 旧→新</option>
                                <option value="date_desc">观看日期 · 新→旧</option>
                                <option value="date_asc">观看日期 · 旧→新</option>
                                <option value="rating_desc">评分 · 高→低</option>
                                <option value="rating_asc">评分 · 低→高</option>
                                <option value="year_desc">年份 · 新→旧</option>
                                <option value="title_asc">名称 · A→Z</option>
                            </select>
                            <select
                                value={filters.tag}
                                onChange={e => setFilters({ ...filters, tag: e.target.value })}
                                className="input !h-11 !py-0 flex-1 basis-[112px] lg:flex-none lg:w-[128px]"
                                aria-label="按标签筛选"
                            >
                                <option value="All">所有标签</option>
                                {allTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
                            </select>
                            <select
                                value={filters.type}
                                onChange={e => setFilters({ ...filters, type: e.target.value as any })}
                                className="input !h-11 !py-0 flex-1 basis-[112px] lg:flex-none lg:w-[124px]"
                                aria-label="按格式筛选"
                            >
                                <option value="All">所有格式</option>
                                <option value="Movie">电影</option>
                                <option value="Series">剧集</option>
                                <option value="Anime">动画</option>
                                <option value="Documentary">纪录片</option>
                            </select>
                            <button
                                onClick={() => setShowDuplicates(!showDuplicates)}
                                className={`btn-glass !h-11 !px-4 shrink-0 text-[13px] ${showDuplicates ? '!text-accent' : ''}`}
                                style={showDuplicates ? accentActiveStyle : undefined}
                                aria-pressed={showDuplicates}
                            >
                                <Files size={15} /> 查重
                            </button>
                        </div>
                    </div>
                )}
            </header>

            {activeTab === 'collections' && !viewingCollection ? (
                <CollectionsView onSelectCollection={(c) => setViewingCollection(c)} />
            ) : (
                <>
                    {showFilters && showFilterPanel && (
                        <FilterPanel
                            rules={advancedFilters}
                            onChange={setAdvancedFilters}
                            onClose={() => setShowFilterPanel(false)}
                            onSaveView={handleSaveView}
                        />
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {filteredMovies.map(movie => (
                            <MovieCard
                                key={movie.id}
                                movie={movie}
                                onOpen={() => handleCardClick(movie.id)}
                                onEdit={() => { setEditingMovie(movie); setIsModalOpen(true); }}
                                onCollect={() => setAddingToCollectionMovie(movie)}
                                onDelete={() => setMovieToDelete(movie)}
                            />
                        ))}
                        {filteredMovies.length === 0 && (
                            <div className="col-span-full glass p-16 text-center">
                                <Film size={32} className="mx-auto mb-4 text-dim" />
                                <p className="text-muted">没有匹配的记录</p>
                                <p className="text-dim text-[12px] mt-1">试试调整筛选条件，或添加一条新记录</p>
                            </div>
                        )}
                    </div>
                </>
            )}

            {isModalOpen && <AddEditModal onClose={() => setIsModalOpen(false)} onSave={handleSave} editingMovie={editingMovie} appSettings={appSettings} />}
            {movieToDelete && <DeleteConfirmModal movie={movieToDelete} onClose={() => setMovieToDelete(null)} onConfirm={handleDelete} />}
            {addingToCollectionMovie && <AddToCollectionModal movie={addingToCollectionMovie} onClose={() => setAddingToCollectionMovie(null)} />}
            {editingCollection && (
                <EditCollectionModal
                    collection={editingCollection}
                    onClose={() => setEditingCollection(null)}
                    onSave={handleUpdateCollection}
                    onDelete={handleDeleteCollection}
                />
            )}
        </div>
    );
}

/* ---------------- 影片卡片 ---------------- */

function MovieCard({ movie, onOpen, onEdit, onCollect, onDelete }: {
    movie: MovieRecord;
    onOpen: () => void;
    onEdit: () => void;
    onCollect: () => void;
    onDelete: () => void;
}) {
    return (
        <article
            onClick={onOpen}
            className="glass glass-interactive overflow-hidden flex flex-col cursor-pointer group"
        >
            <div className="relative w-full aspect-[2/3] overflow-hidden shrink-0">
                {movie.coverUrl ? (
                    <img
                        src={movie.coverUrl}
                        className="w-full h-full object-cover transition duration-500 ease-glass group-hover:scale-[1.04]"
                        alt={movie.title}
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-dim bg-glass-soft">
                        <Film size={36} />
                    </div>
                )}

                {/* 顶部徽标 */}
                <div className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: 'rgba(6,10,19,0.55)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.14)' }}>
                    <Star size={12} className="text-accent" fill="currentColor" />
                    <span className="text-[12px] text-ink tabular font-medium">{movie.rating}</span>
                </div>
                <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                    {movie.year > 0 && (
                        <span className="chip !bg-[rgba(6,10,19,0.5)] !text-ink-soft !border-[rgba(255,255,255,0.14)]">
                            {movie.year}
                        </span>
                    )}
                    {movie.season && <span className="chip chip-accent">S{movie.season}</span>}
                    {movie.episodes && movie.episodes > 1 && (
                        <span className="chip">
                            <Layers size={10} /> {movie.episodes} 集
                        </span>
                    )}
                </div>

                {/* 悬停详情：玻璃覆盖，不使用不透明填充 */}
                <div
                    className="absolute inset-0 p-5 flex flex-col opacity-0 group-hover:opacity-100 transition-all duration-500 ease-glass translate-y-3 group-hover:translate-y-0"
                    style={{
                        backgroundColor: 'rgba(6,10,19,0.55)',
                        backdropFilter: 'blur(28px) saturate(160%)',
                    }}
                >
                    <div className="flex items-center gap-3 pb-4 mb-4" style={{ borderBottom: '1px solid var(--glass-border)' }}>
                        <span className="text-[32px] leading-none text-accent font-semibold tabular tracking-tight">
                            {movie.rating}
                        </span>
                        <div className="flex flex-col gap-1">
                            <span className="label-caps text-[9px]">我的评分</span>
                            <StarRating rating={movie.rating} size={11} />
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto scrollbar-none space-y-4">
                        {movie.overview && (
                            <div>
                                <div className="flex items-center gap-1.5 mb-1.5">
                                    <Film size={11} className="text-moon-light" />
                                    <span className="label-caps text-[9px]">内容简介</span>
                                </div>
                                <p className="text-[12px] text-ink-soft leading-relaxed line-clamp-6">{movie.overview}</p>
                            </div>
                        )}
                        {(movie.comment || movie.review) && (
                            <div>
                                <div className="flex items-center gap-1.5 mb-1.5">
                                    <Quote size={11} style={{ color: 'var(--champagne)' }} />
                                    <span className="label-caps text-[9px]">心得</span>
                                </div>
                                <p className="text-[12px] text-ink-soft leading-relaxed whitespace-pre-wrap line-clamp-6">
                                    {movie.comment || movie.review}
                                </p>
                            </div>
                        )}
                    </div>

                    {movie.tags?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-3 mt-3" style={{ borderTop: '1px solid var(--glass-border)' }}>
                            {movie.tags.slice(0, 4).map(t => (
                                <span key={t} className="chip !text-[10px] !px-2 !py-0.5">{t}</span>
                            ))}
                        </div>
                    )}
                </div>

                {/* 底部渐隐，让海报与悬停面板过渡自然 */}
                <div
                    className="absolute inset-x-0 bottom-0 h-24 pointer-events-none"
                    style={{ background: 'linear-gradient(to top, rgba(6,10,19,0.7) 0%, transparent 100%)' }}
                />
            </div>

            {/* 卡片底部操作 */}
            <div className="p-4 flex items-center justify-between">
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: movie.rating >= 8 ? 'var(--champagne)' : 'var(--moon-steel)' }}
                        />
                        <h4 className="text-ink text-[13px] font-medium truncate">{movie.title}</h4>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-dim mt-1.5 pl-3.5 min-w-0">
                        <User size={10} className="shrink-0" />
                        <span className="truncate">{movie.director || movie.type}</span>
                        {movie.duration ? <span className="shrink-0 text-dim/80">· {movie.duration}m</span> : null}
                    </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0 ml-2">
                    <button
                        onClick={(e) => { e.stopPropagation(); onEdit(); }}
                        className="btn-ghost !p-2" title="编辑"
                    >
                        <Edit2 size={14} />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onCollect(); }}
                        className="btn-ghost !p-2" title="加入合集"
                    >
                        <Folder size={14} />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(); }}
                        className="btn-ghost !p-2 hover:!text-[#e07a7a]" title="删除"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            </div>
        </article>
    );
}
