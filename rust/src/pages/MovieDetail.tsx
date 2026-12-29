import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowLeft, Calendar, Clock, Layers, Film, Quote,
    User, Users, Hash, ImageIcon, PenLine, Save, PlayCircle
} from 'lucide-react';
import WatchControls from '../components/WatchControls';
import RelatedMovies from '../components/RelatedMovies';
import { useData } from '../context/DataContext';
import StarRating from '../components/StarRating';
import { formatDate } from '../utils';
import { MovieRecord } from '../types';
import { getTMDBDetails, getTMDBSeasonDetails } from '../services/tmdb';

import PersonHoverCard from '../components/PersonHoverCard';
import EpisodeHoverCard from '../components/EpisodeHoverCard';
import StillsGallery from '../components/StillsGallery';

const EASE = [0.16, 1, 0.3, 1] as const;

export default function MovieDetail() {
    const { id } = useParams();
    const navigate = useNavigate();

    useLayoutEffect(() => {
        const container = document.getElementById('main-scroll');
        if (container) container.scrollTop = 0;
        window.scrollTo(0, 0);
    }, [id]);

    const { movies, setMovies, appSettings } = useData();
    const movie = movies.find(m => m.id === id);

    const { setGlobalBackground } = useOutletContext<{ setGlobalBackground: (url: string | null) => void }>();
    const [imageLoaded, setImageLoaded] = useState(false);

    const [thought, setThought] = useState('');
    const [isEditingThought, setIsEditingThought] = useState(false);

    useEffect(() => {
        if (movie) {
            setThought(movie.comment || movie.review || '');
        }
    }, [movie]);

    useEffect(() => {
        if (!movie || !movie.tmdbId || !appSettings.tmdbApiKey) return;

        const fetchExtraData = async () => {
            let updates: Partial<MovieRecord> = {};
            let hasUpdates = false;

            if (!movie.images || movie.images.length === 0) {
                const details = await getTMDBDetails(movie.tmdbId!, movie.type === 'Movie' ? 'movie' : 'tv', appSettings.tmdbApiKey);
                if (details?.images && details.images.length > 0) {
                    updates.images = details.images;
                    hasUpdates = true;
                }
            }

            if (movie.type !== 'Movie' && (!movie.seasons || movie.seasons.length === 0)) {
                const targetSeason = movie.season || 1;
                const seasonData = await getTMDBSeasonDetails(movie.tmdbId!, targetSeason, appSettings.tmdbApiKey);
                if (seasonData) {
                    updates.seasons = [seasonData];
                    hasUpdates = true;
                }
            }

            if (hasUpdates) {
                handleUpdateMovie({ ...movie, ...updates });
            }
        };

        fetchExtraData();
    }, [movie?.id, movie?.tmdbId, appSettings.tmdbApiKey]);

    useEffect(() => {
        if (movie?.coverUrl) {
            setGlobalBackground(movie.coverUrl);
        }
        return () => setGlobalBackground(null);
    }, [movie, setGlobalBackground]);

    const handleUpdateMovie = (updatedMovie: MovieRecord) => {
        setMovies(prev => prev.map(m => m.id === updatedMovie.id ? updatedMovie : m));
    };

    const saveThought = () => {
        if (!movie) return;
        const updated = { ...movie, comment: thought, review: thought };
        handleUpdateMovie(updated);
        setIsEditingThought(false);
    };

    if (!movie) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] text-muted">
                <h2 className="text-subheading text-ink mb-4">未找到该影片</h2>
                <button onClick={() => navigate('/library')} className="btn-glass">返回列表</button>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="relative glass rounded-panel p-6 lg:p-10 mb-10"
        >
            <button
                onClick={() => navigate(-1)}
                className="btn-glass !p-2.5 rounded-full absolute top-6 left-6 z-20"
                aria-label="返回"
            >
                <ArrowLeft size={20} />
            </button>

            <div className="relative z-10 flex flex-col lg:flex-row gap-8 xl:gap-12 max-w-[1180px] mx-auto mt-10 lg:mt-4">
                {/* 左栏：海报 + 观影控制 */}
                <motion.div
                    initial={{ y: 16, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.08, duration: 0.5, ease: EASE }}
                    className="w-full lg:w-[300px] shrink-0 flex flex-col gap-5"
                >
                    <div
                        className="relative aspect-[2/3] rounded-card overflow-hidden group"
                        style={{ boxShadow: '0 24px 64px rgba(3,7,18,0.6)' }}
                    >
                        <img
                            src={movie.coverUrl}
                            alt={movie.title}
                            className="w-full h-full object-cover transition duration-700 ease-glass group-hover:scale-[1.03]"
                            onLoad={() => setImageLoaded(true)}
                            onError={(e) => { e.currentTarget.src = ''; }}
                        />
                        {!imageLoaded && !movie.coverUrl && (
                            <div className="absolute inset-0 bg-glass-soft flex items-center justify-center text-dim">
                                <Film size={56} />
                            </div>
                        )}
                        <div
                            className="absolute inset-0 pointer-events-none"
                            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(2,6,16,0.4)' }}
                        />
                    </div>

                    <div className="glass-soft p-5">
                        <WatchControls movie={movie} onUpdate={handleUpdateMovie} />
                    </div>
                </motion.div>

                {/* 右栏：信息 */}
                <motion.div
                    initial={{ y: 16, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.16, duration: 0.5, ease: EASE }}
                    className="flex-1 min-w-0 space-y-8"
                >
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-4">
                            <span className="chip chip-accent">{movie.type}</span>
                            {movie.year > 0 && <span className="chip">{movie.year}</span>}
                            {movie.tags?.slice(0, 3).map(tag => (
                                <span key={tag} className="chip">
                                    <Hash size={9} /> {tag}
                                </span>
                            ))}
                        </div>

                        <h1 className="text-[42px] leading-[1.08] tracking-[-0.02em] font-semibold text-ink mb-2">
                            {movie.title}
                        </h1>
                        {movie.originalTitle && (
                            <h2 className="text-[16px] text-muted font-normal mb-6">{movie.originalTitle}</h2>
                        )}

                        <div className="flex items-center gap-4 mt-6">
                            <span className="text-[44px] leading-none font-semibold text-ink tabular tracking-tight">
                                {movie.rating}
                            </span>
                            <div className="flex flex-col gap-1.5">
                                <span className="label-caps text-[10px]">我的评分 / 10</span>
                                <StarRating rating={movie.rating} size={14} />
                            </div>
                        </div>
                    </div>

                    {/* 元信息 */}
                    <div
                        className="grid grid-cols-2 md:grid-cols-4 gap-6 py-6"
                        style={{ borderTop: '1px solid var(--glass-border)', borderBottom: '1px solid var(--glass-border)' }}
                    >
                        <MetaItem icon={<Calendar size={11} />} label="观看日期">
                            {formatDate(movie.watchDate)}
                        </MetaItem>
                        <MetaItem icon={<Clock size={11} />} label="时长">
                            {movie.duration ? `${movie.duration} 分钟` : '未知'}
                        </MetaItem>
                        <MetaItem icon={<User size={11} />} label="导演">
                            <PersonHoverCard name={movie.director || ''} role="director" currentMovieId={movie.id} />
                        </MetaItem>
                        <MetaItem icon={<Users size={11} />} label="主演">
                            {movie.actors && movie.actors.length > 0 ? (
                                <span className="flex flex-wrap gap-x-3 gap-y-1">
                                    {movie.actors.map((actor) => (
                                        <PersonHoverCard key={actor} name={actor} role="actor" currentMovieId={movie.id} />
                                    ))}
                                </span>
                            ) : '未知'}
                        </MetaItem>
                    </div>

                    {/* 内容简介 */}
                    <section>
                        <h3 className="flex items-center gap-2.5 text-[15px] font-medium text-ink mb-3">
                            <Film size={16} className="text-moon-light" /> 内容简介
                        </h3>
                        <p className="text-ink-soft leading-[1.75] text-[14px]">
                            {movie.overview || '暂无简介…'}
                        </p>
                    </section>

                    {/* 心得 */}
                    <section>
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="flex items-center gap-2.5 text-[15px] font-medium text-ink">
                                <Quote size={16} style={{ color: 'var(--champagne)' }} /> 心得回忆
                            </h3>
                            <button
                                onClick={() => (isEditingThought ? saveThought() : setIsEditingThought(true))}
                                className="btn-ghost text-[12px]"
                            >
                                {isEditingThought ? <><Save size={13} /> 保存</> : <><PenLine size={13} /> 编辑</>}
                            </button>
                        </div>

                        {isEditingThought ? (
                            <textarea
                                value={thought}
                                onChange={(e) => setThought(e.target.value)}
                                className="input h-36 resize-none font-serif text-[15px] leading-relaxed"
                                placeholder="写下你的观影感受…"
                            />
                        ) : (
                            <div className="glass-soft p-6">
                                <p className="text-ink-soft leading-[1.8] whitespace-pre-wrap font-serif text-[15px]">
                                    {movie.comment || movie.review || <span className="italic text-dim">暂无心得…</span>}
                                </p>
                            </div>
                        )}
                    </section>

                    {/* 剧照 */}
                    {movie.images && movie.images.length > 0 && (
                        <section>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="flex items-center gap-2.5 text-[15px] font-medium text-ink">
                                    <ImageIcon size={16} className="text-moon-light" /> 剧照
                                </h3>
                                <span className="label-caps text-[10px]">点击查看原图 · 可下载</span>
                            </div>
                            <StillsGallery images={movie.images} title={movie.title} />
                        </section>
                    )}

                    {/* 分集 */}
                    {movie.type !== 'Movie' && movie.seasons && movie.seasons.length > 0 && (
                        <section>
                            <h3 className="flex items-center gap-2.5 text-[15px] font-medium text-ink mb-4">
                                <Layers size={16} className="text-moon-light" /> 分集剧情
                            </h3>
                            <div className="space-y-5">
                                {movie.seasons.map(season => (
                                    <div key={season.season_number} className="glass-soft p-6">
                                        <h4 className="flex items-center gap-3 text-[14px] font-medium text-ink mb-4">
                                            {season.poster_path && (
                                                <img src={season.poster_path} className="w-7 h-10 object-cover rounded" alt="" />
                                            )}
                                            {season.name}
                                            <span className="chip !text-[10px] !px-2 !py-0.5">{season.episodes.length} 集</span>
                                        </h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {season.episodes.map(ep => (
                                                <EpisodeHoverCard
                                                    key={ep.episode_number}
                                                    episode={ep}
                                                    className="flex gap-3 p-2.5 rounded-xl transition-colors duration-500 ease-glass hover:bg-glass cursor-default"
                                                >
                                                    <div className="shrink-0 w-28 aspect-video bg-glass-soft rounded-lg overflow-hidden relative">
                                                        {ep.still_path ? (
                                                            <img src={ep.still_path} className="w-full h-full object-cover" loading="lazy" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-dim"><Film size={18} /></div>
                                                        )}
                                                        <div
                                                            className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-500 ease-glass"
                                                            style={{ backgroundColor: 'rgba(6,10,19,0.4)' }}
                                                        >
                                                            <PlayCircle className="text-ink" size={22} />
                                                        </div>
                                                    </div>
                                                    <div className="flex-1 min-w-0 py-1">
                                                        <div className="flex justify-between items-start gap-2 mb-1">
                                                            <h5 className="text-[13px] font-medium text-ink truncate" title={ep.name}>
                                                                {ep.episode_number}. {ep.name}
                                                            </h5>
                                                            {ep.runtime && <span className="text-[10px] text-dim shrink-0 tabular">{ep.runtime}m</span>}
                                                        </div>
                                                        <p className="text-[11px] text-muted line-clamp-2 leading-relaxed">
                                                            {ep.overview || '暂无简介'}
                                                        </p>
                                                        <div className="mt-1.5 text-[10px] text-dim">
                                                            {ep.air_date ? formatDate(ep.air_date) : ''}
                                                        </div>
                                                    </div>
                                                </EpisodeHoverCard>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    <div className="pt-6" style={{ borderTop: '1px solid var(--glass-border)' }}>
                        <RelatedMovies currentMovie={movie} allMovies={movies} />
                    </div>
                </motion.div>
            </div>
        </motion.div>
    );
}

function MetaItem({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
    return (
        <div>
            <span className="label-caps flex items-center gap-1.5 mb-2 text-[10px]">
                {icon} {label}
            </span>
            <div className="text-ink-soft text-[13px] font-medium relative">{children}</div>
        </div>
    );
}
