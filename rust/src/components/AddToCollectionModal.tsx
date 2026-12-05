import React, { useState } from 'react';
import { X, Folder, Plus, Check } from 'lucide-react';
import { useData } from '../context/DataContext';
import { MovieRecord, Collection } from '../types';

interface AddToCollectionModalProps {
    movie: MovieRecord;
    onClose: () => void;
}

export default function AddToCollectionModal({ movie, onClose }: AddToCollectionModalProps) {
    const { collections, setCollections } = useData();
    const [newCollectionName, setNewCollectionName] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    const toggleCollection = (collectionId: string) => {
        setCollections(prev => prev.map(c => {
            if (c.id === collectionId) {
                const exists = c.movieIds.includes(movie.id);
                return {
                    ...c,
                    movieIds: exists
                        ? c.movieIds.filter(id => id !== movie.id)
                        : [...c.movieIds, movie.id]
                };
            }
            return c;
        }));
    };

    const handleCreate = () => {
        if (!newCollectionName.trim()) return;
        const newCollection: Collection = {
            id: Date.now().toString(),
            name: newCollectionName,
            movieIds: [movie.id],
            createdAt: new Date().toISOString()
        };
        setCollections(prev => [...prev, newCollection]);
        setNewCollectionName('');
        setIsCreating(false);
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div
                className="modal-shell max-w-sm overflow-hidden animate-in zoom-in-95 fade-in duration-300"
                onClick={e => e.stopPropagation()}
            >
                <div
                    className="px-6 py-5 flex justify-between items-center"
                    style={{ borderBottom: '1px solid var(--glass-border)' }}
                >
                    <div>
                        <p className="label-caps mb-1">Collection</p>
                        <h3 className="text-[15px] font-medium text-ink flex items-center gap-2">
                            <Folder size={15} className="text-moon-light" /> 添加到合集
                        </h3>
                    </div>
                    <button onClick={onClose} className="btn-ghost !p-2" aria-label="关闭">
                        <X size={17} />
                    </button>
                </div>

                <div className="p-4 max-h-[320px] overflow-y-auto space-y-2">
                    {collections.map(c => {
                        const isAdded = c.movieIds.includes(movie.id);
                        return (
                            <button
                                key={c.id}
                                onClick={() => toggleCollection(c.id)}
                                className="w-full flex items-center justify-between p-3 rounded-2xl transition-all duration-500 ease-glass text-left"
                                style={{
                                    backgroundColor: isAdded ? 'var(--glass-raised)' : 'transparent',
                                    border: `1px solid ${isAdded ? 'var(--glass-border-strong)' : 'var(--glass-border)'}`,
                                }}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <Folder
                                        size={16}
                                        style={{ color: isAdded ? 'var(--champagne)' : 'var(--dim)' }}
                                        className="shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <div className="text-[13px] text-ink truncate">{c.name}</div>
                                        <div className="text-[11px] text-dim">{c.movieIds.length} 部</div>
                                    </div>
                                </div>
                                {isAdded && (
                                    <span
                                        className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                                        style={{ backgroundColor: 'var(--champagne)', color: 'var(--on-champagne)' }}
                                    >
                                        <Check size={11} strokeWidth={3} />
                                    </span>
                                )}
                            </button>
                        );
                    })}

                    {collections.length === 0 && !isCreating && (
                        <div className="text-center text-dim py-6 text-[12px]">暂无合集</div>
                    )}
                </div>

                <div className="p-4" style={{ borderTop: '1px solid var(--glass-border)' }}>
                    {isCreating ? (
                        <div className="flex gap-2">
                            <input
                                autoFocus
                                type="text"
                                className="input flex-1 !py-2 !text-[13px]"
                                placeholder="合集名称…"
                                value={newCollectionName}
                                onChange={e => setNewCollectionName(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleCreate()}
                            />
                            <button onClick={handleCreate} className="cta !px-5 !py-2 !text-[13px]">创建</button>
                        </div>
                    ) : (
                        <button
                            onClick={() => setIsCreating(true)}
                            className="w-full py-2.5 rounded-2xl text-[13px] font-medium text-muted hover:text-ink transition-colors duration-500 ease-glass flex items-center justify-center gap-2"
                            style={{ border: '1px dashed var(--glass-border-strong)' }}
                        >
                            <Plus size={15} /> 新建合集
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
