import React, { useState } from 'react';
import { Folder, Plus, Trash2, Edit2, Film, Calendar, Wand2, Sparkles } from 'lucide-react';
import { Collection } from '../types';
import { useData } from '../context/DataContext';
import SmartCollectionModal from './SmartCollectionModal';
import EditCollectionModal from './EditCollectionModal';

interface CollectionsViewProps {
    onSelectCollection: (collection: Collection) => void;
}

export default function CollectionsView({ onSelectCollection }: CollectionsViewProps) {
    const { collections, setCollections, movies } = useData();
    const [isCreating, setIsCreating] = useState(false);
    const [isSmartModalOpen, setIsSmartModalOpen] = useState(false);
    const [smartMode, setSmartMode] = useState<'AI' | 'Local'>('Local');
    const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
    const [newCollectionName, setNewCollectionName] = useState('');

    const handleCreate = () => {
        if (!newCollectionName.trim()) return;

        const newCollection: Collection = {
            id: Date.now().toString(),
            name: newCollectionName,
            movieIds: [],
            createdAt: new Date().toISOString()
        };

        setCollections(prev => [...prev, newCollection]);
        setNewCollectionName('');
        setIsCreating(false);
    };

    const handleDelete = (id: string, e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (confirm('确定要删除这个收藏夹吗？(不会删除里面的影片)')) {
            setCollections(prev => prev.filter(c => c.id !== id));
            if (editingCollection?.id === id) setEditingCollection(null);
        }
    };

    const handleUpdate = (updated: Collection) => {
        setCollections(prev => prev.map(c => c.id === updated.id ? updated : c));
        setEditingCollection(null);
    };

    const getCollectionStats = (item: Collection) => {
        const count = item.movieIds.length;
        const collectionMovies = movies.filter(m => item.movieIds.includes(m.id));

        let covers: string[] = [];
        if (item.coverUrl) {
            covers = [item.coverUrl];
            const extra = collectionMovies
                .filter(m => m.coverUrl && m.coverUrl !== item.coverUrl)
                .map(m => m.coverUrl)
                .slice(0, 2);
            covers.push(...extra);
        } else {
            covers = collectionMovies.map(m => m.coverUrl).filter(Boolean).slice(0, 3);
        }

        const latestDate = collectionMovies.length > 0
            ? new Date(Math.max(...collectionMovies.map(m => new Date(m.watchDate).getTime()))).toISOString().split('T')[0]
            : item.createdAt.split('T')[0];

        return { count, covers, latestDate };
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* 工具条 */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <h2 className="text-subheading text-ink">我的合集</h2>
                    <span className="chip tabular">{collections.length}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => { setSmartMode('AI'); setIsSmartModalOpen(true); }}
                        className="btn-glass"
                        title="使用 AI 深度分析（可能需要较长时间）"
                    >
                        <Wand2 size={15} style={{ color: 'var(--champagne)' }} /> AI 智能整理
                    </button>
                    <button
                        onClick={() => { setSmartMode('Local'); setIsSmartModalOpen(true); }}
                        className="btn-glass"
                        title="基于规则快速整理"
                    >
                        <Sparkles size={15} className="text-moon-light" /> 本地快速整理
                    </button>
                    <button onClick={() => setIsCreating(true)} className="cta !py-2.5 !px-5 !text-[14px]">
                        <Plus size={16} /> 新建合集
                    </button>
                </div>
            </div>

            {/* 新建输入 */}
            {isCreating && (
                <div
                    className="glass p-4 flex items-center gap-3 animate-in slide-in-from-top-2 fade-in duration-500"
                    style={{ borderColor: 'var(--glass-border-strong)' }}
                >
                    <div className="w-10 h-10 rounded-xl bg-glass-soft flex items-center justify-center text-moon-light shrink-0">
                        <Folder size={18} />
                    </div>
                    <input
                        autoFocus
                        type="text"
                        placeholder="输入合集名称…"
                        className="flex-1 bg-transparent border-none outline-none text-ink text-[15px] font-medium"
                        value={newCollectionName}
                        onChange={e => setNewCollectionName(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleCreate()}
                    />
                    <div className="flex gap-2 shrink-0">
                        <button onClick={() => setIsCreating(false)} className="btn-ghost text-[13px]">取消</button>
                        <button onClick={handleCreate} className="cta !py-2 !px-5 !text-[13px]">创建</button>
                    </div>
                </div>
            )}

            {/* 合集网格 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {collections.map(collection => {
                    const stats = getCollectionStats(collection);

                    return (
                        <article
                            key={collection.id}
                            onClick={() => onSelectCollection(collection)}
                            className="group glass glass-interactive p-4 cursor-pointer"
                        >
                            {/* 封面堆叠 */}
                            <div className="flex -space-x-4 mb-4 items-center justify-center h-48 rounded-2xl overflow-hidden bg-glass-soft relative">
                                {stats.covers.length > 0 ? (
                                    stats.covers.map((url, idx) => (
                                        <div
                                            key={idx}
                                            className="w-24 h-36 rounded-xl overflow-hidden transition-transform duration-500 ease-glass group-hover:scale-105"
                                            style={{
                                                zIndex: idx,
                                                border: '1px solid var(--glass-border)',
                                                boxShadow: '0 16px 40px rgba(3,7,18,0.55)',
                                            }}
                                        >
                                            <img src={url} className="w-full h-full object-cover" alt="" />
                                        </div>
                                    ))
                                ) : (
                                    <Folder size={56} className="text-dim opacity-40" />
                                )}
                            </div>

                            <div className="flex justify-between items-start gap-2">
                                <div className="flex-1 min-w-0">
                                    <h3 className="text-[15px] font-medium text-ink truncate">{collection.name}</h3>
                                    <div className="flex items-center gap-3 text-[11px] text-dim mt-1.5">
                                        <span className="flex items-center gap-1"><Film size={10} /> {stats.count} 部</span>
                                        <span className="flex items-center gap-1"><Calendar size={10} /> {stats.latestDate}</span>
                                    </div>
                                </div>

                                <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-glass">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setEditingCollection(collection); }}
                                        className="btn-ghost !p-1.5"
                                        title="编辑"
                                    >
                                        <Edit2 size={14} />
                                    </button>
                                    <button
                                        onClick={(e) => handleDelete(collection.id, e)}
                                        className="btn-ghost !p-1.5 hover:!text-[#e07a7a]"
                                        title="删除"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        </article>
                    );
                })}

                {/* 空状态 */}
                {collections.length === 0 && !isCreating && (
                    <button
                        onClick={() => setIsCreating(true)}
                        className="flex flex-col items-center justify-center h-64 rounded-card text-dim gap-4 transition-all duration-500 ease-glass hover:text-ink hover:bg-glass"
                        style={{ border: '1px dashed var(--glass-border-strong)' }}
                    >
                        <div className="w-14 h-14 rounded-full bg-glass-soft flex items-center justify-center">
                            <Plus size={24} />
                        </div>
                        <p className="text-[13px] font-medium">创建一个新合集</p>
                    </button>
                )}
            </div>

            {isSmartModalOpen && (
                <SmartCollectionModal
                    mode={smartMode}
                    onClose={() => setIsSmartModalOpen(false)}
                    onConfirm={(groups) => {
                        const newCols = groups.map(g => ({
                            id: Date.now().toString() + Math.random().toString().slice(2, 6),
                            name: g.name,
                            description: g.description,
                            movieIds: g.ids,
                            createdAt: new Date().toISOString()
                        }));
                        setCollections(prev => [...prev, ...newCols]);
                        setIsSmartModalOpen(false);
                    }}
                />
            )}

            {editingCollection && (
                <EditCollectionModal
                    collection={editingCollection}
                    onClose={() => setEditingCollection(null)}
                    onSave={handleUpdate}
                    onDelete={() => handleDelete(editingCollection.id)}
                />
            )}
        </div>
    );
}
