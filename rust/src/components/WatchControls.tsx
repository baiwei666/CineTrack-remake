import React, { useState, useEffect } from 'react';
import { Play, Square, CheckCircle, Clock, Plus } from 'lucide-react';
import { MovieRecord, WatchStatus } from '../types';

interface WatchControlsProps {
    movie: MovieRecord;
    onUpdate: (updatedMovie: MovieRecord) => void;
}

const STATUS_META: Record<WatchStatus, { label: string; icon: React.ReactNode }> = {
    plan: { label: '想看', icon: <Clock size={17} /> },
    watching: { label: '在看', icon: <Play size={17} /> },
    completed: { label: '看过', icon: <CheckCircle size={17} /> },
    dropped: { label: '弃坑', icon: <Square size={17} /> },
};

export default function WatchControls({ movie, onUpdate }: WatchControlsProps) {
    const [status, setStatus] = useState<WatchStatus>(movie.status || 'plan');
    const [progress, setProgress] = useState<number>(movie.progress || 0);

    useEffect(() => {
        if (movie.status) setStatus(movie.status);
        if (movie.progress) setProgress(movie.progress);
    }, [movie]);

    const handleStatusChange = (newStatus: WatchStatus) => {
        setStatus(newStatus);
        const updated = { ...movie, status: newStatus };

        if (newStatus === 'completed' && !movie.watchDate) {
            updated.watchDate = new Date().toISOString().split('T')[0];
            updated.progress = movie.type === 'Movie' ? (movie.duration || 0) : (movie.episodes || 1);
        }

        onUpdate(updated);
    };

    const handleEpisodeIncrement = () => {
        const current = progress || 0;
        const total = movie.episodes || 1;
        if (current < total) {
            const newProgress = current + 1;
            setProgress(newProgress);
            const isFinished = newProgress >= total;

            const updated = {
                ...movie,
                progress: newProgress,
                status: isFinished ? 'completed' : 'watching'
            } as MovieRecord;

            if (isFinished && !movie.watchDate) {
                updated.watchDate = new Date().toISOString().split('T')[0];
            }

            onUpdate(updated);
        }
    };

    const total = movie.episodes || 0;
    const percent = total > 0 ? Math.min(100, Math.round((progress / total) * 100)) : 0;

    return (
        <div className="space-y-4">
            <span className="label-caps text-[10px]">观看状态</span>

            <div className="grid grid-cols-4 gap-2">
                {(['plan', 'watching', 'completed', 'dropped'] as WatchStatus[]).map((s) => {
                    const isActive = status === s;
                    const meta = STATUS_META[s];

                    return (
                        <button
                            key={s}
                            onClick={() => handleStatusChange(s)}
                            aria-pressed={isActive}
                            className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-2xl border transition-all duration-500 ease-glass ${isActive
                                ? 'bg-glass-raised text-ink'
                                : 'bg-transparent text-muted hover:text-ink hover:bg-glass'
                                }`}
                            style={{
                                borderColor: isActive ? 'var(--glass-border-strong)' : 'var(--glass-border)',
                                boxShadow: isActive ? 'inset 0 1px 0 rgba(255,255,255,0.18)' : 'none',
                            }}
                        >
                            <span style={{ color: isActive ? 'var(--champagne)' : 'inherit' }}>{meta.icon}</span>
                            <span className="text-[11px] font-medium">{meta.label}</span>
                        </button>
                    );
                })}
            </div>

            {movie.type !== 'Movie' && status === 'watching' && (
                <div className="pt-3" style={{ borderTop: '1px solid var(--glass-border)' }}>
                    <div className="flex items-center justify-between mb-2.5">
                        <span className="label-caps text-[10px]">当前进度</span>
                        <span className="text-[12px] text-ink-soft tabular">
                            第 {progress} <span className="text-dim">/ {movie.episodes || '?'} 集</span>
                        </span>
                    </div>

                    <div className="h-1 w-full track mb-3">
                        <div
                            className="h-full rounded-full transition-all duration-500 ease-glass"
                            style={{ width: `${percent}%`, backgroundColor: 'var(--champagne)' }}
                        />
                    </div>

                    <button
                        onClick={handleEpisodeIncrement}
                        disabled={progress >= (movie.episodes || 999)}
                        className="btn-glass w-full !py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        <Plus size={15} /> 看完一集
                    </button>
                </div>
            )}
        </div>
    );
}
