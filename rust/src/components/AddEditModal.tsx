import React, { useState, useEffect, useRef } from 'react';
import { Edit2, Plus, X, Search, Film, Star, Save } from 'lucide-react';
import { MovieRecord, MovieType, AppSettings } from '../types';
import { generateId } from '../utils';
import { MOCK_DB, TMDB_IMAGE_BASE } from '../constants';
import { searchTMDB, getTMDBDetails, getTMDBSeasonSummary } from '../services/tmdb';
import StarRating from './StarRating';

const AddEditModal = ({
  onClose,
  onSave,
  editingMovie,
  appSettings
}: {
  onClose: () => void;
  onSave: (movie: MovieRecord) => void;
  editingMovie: MovieRecord | null;
  appSettings: AppSettings;
}) => {

  const emptyForm = (): Partial<MovieRecord> => ({
    type: 'Movie',
    rating: 8,
    watchDate: new Date().toISOString().split('T')[0],
    tags: [],
    coverUrl: '',
    actors: [],
    director: '',
    season: undefined,
    episodes: 1,
    createdAt: ''
  });

  const [formData, setFormData] = useState<Partial<MovieRecord>>(editingMovie || emptyForm());

  useEffect(() => {
    setFormData(editingMovie ? editingMovie : emptyForm());
  }, [editingMovie]);

  useEffect(() => {
    if (!appSettings.tmdbApiKey || !formData.tmdbId || !formData.season || formData.type === 'Movie') {
      return;
    }

    const fetchSeasonDetails = async () => {
      try {
        const data = await getTMDBSeasonSummary(formData.tmdbId!, formData.season!, appSettings.tmdbApiKey);
        if (data) {
          setFormData(prev => ({
            ...prev,
            coverUrl: data.poster_path || prev.coverUrl,
            overview: data.overview || prev.overview,
            year: data.year || prev.year
          }));
        }
      } catch (error) {
        console.error('Failed to fetch season details:', error);
      }
    };

    const timer = setTimeout(fetchSeasonDetails, 600);
    return () => clearTimeout(timer);

  }, [formData.season, formData.tmdbId, formData.type, appSettings.tmdbApiKey]);

  const [searchSuggestions, setSearchSuggestions] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const searchTimeoutRef = useRef<any>(null);

  const performSearch = async (query: string) => {
    setIsSearching(true);
    try {
      if (!appSettings.tmdbApiKey) {
        setSearchSuggestions(MOCK_DB.filter(m => m.title?.includes(query)));
      } else {
        setSearchSuggestions(await searchTMDB(query, appSettings.tmdbApiKey));
      }
    } catch (error) {
      console.error('Search Error:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (val.length > 1) {
      searchTimeoutRef.current = setTimeout(() => performSearch(val), 500);
    } else {
      setSearchSuggestions([]);
    }
  };

  const selectMovie = async (item: any) => {
    if (!appSettings.tmdbApiKey && !item.media_type) {
      setFormData(prev => ({ ...prev, ...item, tags: item.tags || [], overview: item.overview || '', comment: item.comment || '' }));
      setSearchSuggestions([]);
      return;
    }

    setIsFetchingDetails(true);
    try {
      const details = await getTMDBDetails(item.id, item.media_type || 'movie', appSettings.tmdbApiKey);
      if (details) {
        setFormData(prev => ({ ...prev, ...details, rating: prev.rating }));
      }
    } catch (err) {
      console.error('Failed to load details', err);
    } finally {
      setIsFetchingDetails(false);
      setSearchSuggestions([]);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-shell max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* 头部 */}
        <div
          className="sticky top-0 z-10 px-8 py-6 flex justify-between items-center"
          style={{
            backgroundColor: 'rgba(11,19,34,0.55)',
            backdropFilter: 'blur(40px)',
            borderBottom: '1px solid var(--glass-border)',
          }}
        >
          <div>
            <p className="label-caps mb-1.5">{editingMovie ? 'Edit' : 'New'}</p>
            <h2 className="text-subheading text-ink flex items-center gap-2.5">
              {editingMovie
                ? <><Edit2 size={18} className="text-moon-light" /> 编辑记录</>
                : <><Plus size={18} style={{ color: 'var(--champagne)' }} /> 添加观影</>}
            </h2>
          </div>
          <button onClick={onClose} className="btn-ghost !p-2" aria-label="关闭">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-7">
          {/* TMDB 搜索 */}
          {!editingMovie && (
            <div className="relative z-20">
              <div className="flex items-center justify-between mb-2">
                <label className="label-caps">
                  搜索影视资料 {appSettings.tmdbApiKey ? '· TMDB' : '· 本地模拟'}
                </label>
                {isSearching && <span className="text-[11px] text-moon-light animate-pulse">搜索中…</span>}
                {isFetchingDetails && <span className="text-[11px] text-accent animate-pulse">获取详情中…</span>}
              </div>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" size={16} />
                <input
                  type="text"
                  placeholder="输入电影 / 剧集名称"
                  className="input !pl-10"
                  onChange={handleSearchInput}
                />
              </div>

              {searchSuggestions.length > 0 && (
                <div
                  className="absolute top-full left-0 right-0 mt-2 rounded-2xl overflow-y-auto max-h-80 z-50"
                  style={{
                    backgroundColor: 'rgba(11,19,34,0.9)',
                    backdropFilter: 'blur(40px) saturate(180%)',
                    border: '1px solid var(--glass-border)',
                    boxShadow: '0 24px 64px rgba(3,7,18,0.7)',
                  }}
                >
                  {searchSuggestions.map((m, idx) => (
                    <div
                      key={idx}
                      onClick={() => selectMovie(m)}
                      className="p-3 flex gap-3 cursor-pointer transition-colors duration-500 ease-glass hover:bg-glass"
                      style={{ borderBottom: idx === searchSuggestions.length - 1 ? 'none' : '1px solid var(--glass-border)' }}
                    >
                      {m.poster_path || m.coverUrl ? (
                        <img src={m.coverUrl || `${TMDB_IMAGE_BASE}${m.poster_path}`} className="w-11 h-16 object-cover rounded-lg shrink-0" alt="" />
                      ) : (
                        <div className="w-11 h-16 rounded-lg bg-glass-soft flex items-center justify-center text-dim shrink-0">
                          <Film size={16} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 py-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] text-ink font-medium truncate">{m.title || m.name}</span>
                          <span className="chip chip-accent !text-[10px] !px-2 !py-0.5 shrink-0 tabular">
                            <Star size={9} fill="currentColor" />
                            {m.vote_average?.toFixed(1) || m.doubanRating || 'N/A'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1.5 text-[11px] text-dim">
                          <span>{new Date(m.release_date || m.first_air_date || m.year).getFullYear() || 'N/A'}</span>
                          <span>·</span>
                          <span>{m.media_type === 'movie' || m.type === 'Movie' ? '电影' : '剧集'}</span>
                        </div>
                        <p className="text-[11px] text-muted line-clamp-1 mt-1.5">{m.overview || '暂无简介…'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {/* 左列 */}
            <div className="space-y-5">
              <Field label="影片标题">
                <input
                  value={formData.title || ''}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="input"
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="年份">
                  <input
                    type="number"
                    value={formData.year || ''}
                    onChange={e => setFormData({ ...formData, year: parseInt(e.target.value) })}
                    className="input"
                  />
                </Field>
                <Field label="类型">
                  <select
                    value={formData.type || 'Movie'}
                    onChange={e => setFormData({ ...formData, type: e.target.value as MovieType })}
                    className="input"
                  >
                    <option value="Movie">电影</option>
                    <option value="Series">剧集</option>
                    <option value="Anime">动画</option>
                    <option value="Documentary">纪录片</option>
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="观看日期">
                  <input
                    type="date"
                    value={formData.watchDate || ''}
                    onChange={e => setFormData({ ...formData, watchDate: e.target.value })}
                    className="input"
                  />
                </Field>

                {formData.type !== 'Movie' && (
                  <Field label="当前季数" hint={formData.tmdbId ? '自动同步封面' : undefined}>
                    <input
                      type="number"
                      min="1"
                      value={formData.season || ''}
                      onChange={e => setFormData({ ...formData, season: e.target.value ? parseInt(e.target.value) : undefined })}
                      className="input"
                      placeholder="选填"
                    />
                  </Field>
                )}

                <Field label={formData.type === 'Movie' ? '时长 (分钟)' : '单集时长 (分钟)'}>
                  <input
                    type="number"
                    value={formData.duration || ''}
                    onChange={e => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                    className="input"
                  />
                </Field>

                {formData.type !== 'Movie' && (
                  <Field label="观看集数">
                    <input
                      type="number"
                      min="1"
                      value={formData.episodes || ''}
                      onChange={e => setFormData({ ...formData, episodes: parseInt(e.target.value) })}
                      className="input"
                      placeholder="1"
                    />
                  </Field>
                )}
              </div>
            </div>

            {/* 右列 */}
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label-caps">我的评分</label>
                  <span className="text-[13px] text-accent tabular font-medium">{formData.rating || 0} / 10</span>
                </div>
                <input
                  type="range" min="0" max="10" step="0.5"
                  value={formData.rating || 0}
                  onChange={e => setFormData({ ...formData, rating: parseFloat(e.target.value) })}
                  className="w-full h-1 rounded-full appearance-none cursor-pointer"
                  style={{ accentColor: 'var(--champagne)' }}
                />
                <div className="mt-3 flex justify-center">
                  <StarRating rating={formData.rating || 0} size={20} />
                </div>
              </div>

              <Field label="封面链接">
                <div className="flex gap-2">
                  <input
                    value={formData.coverUrl || ''}
                    onChange={e => setFormData({ ...formData, coverUrl: e.target.value })}
                    placeholder="https://…"
                    className="input flex-1"
                  />
                  {formData.coverUrl && (
                    <img
                      src={formData.coverUrl}
                      className="w-11 h-11 object-cover rounded-xl shrink-0"
                      style={{ border: '1px solid var(--glass-border)' }}
                      alt="预览"
                    />
                  )}
                </div>
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="导演">
                  <input
                    value={formData.director || ''}
                    onChange={e => setFormData({ ...formData, director: e.target.value })}
                    className="input"
                  />
                </Field>
                <Field label="标签（逗号分隔）">
                  <input
                    value={formData.tags?.join(', ') || ''}
                    onChange={e => setFormData({ ...formData, tags: e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean) })}
                    className="input"
                  />
                </Field>
              </div>

              <Field label="主演（逗号分隔）">
                <input
                  value={formData.actors?.join(', ') || ''}
                  onChange={e => setFormData({ ...formData, actors: e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean) })}
                  className="input"
                />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="剧情简介">
              <textarea
                value={formData.overview || ''}
                onChange={e => setFormData({ ...formData, overview: e.target.value })}
                placeholder="TMDB 自动填入…"
                className="input h-32 resize-none leading-relaxed"
              />
            </Field>
            <Field label="心得体会">
              <textarea
                value={formData.comment || ''}
                onChange={e => setFormData({ ...formData, comment: e.target.value })}
                placeholder="写下你的观影感受…"
                className="input h-32 resize-none leading-relaxed"
              />
            </Field>
          </div>

          <button
            onClick={() => {
              if (!formData.title) return alert('请输入标题');
              onSave({
                ...formData,
                id: formData.id || generateId(),
                createdAt: formData.createdAt || new Date().toISOString()
              } as MovieRecord);
            }}
            className="cta w-full"
          >
            <Save size={18} /> 保存记录
          </button>
        </div>
      </div>
    </div>
  );
};

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="label-caps">{label}</label>
        {hint && <span className="text-[10px] text-accent">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export default AddEditModal;
