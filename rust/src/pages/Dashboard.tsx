import React, { useState, useMemo } from 'react';
import {
    Film, Star, Clock, Tag, TrendingUp, BarChart3, Activity,
    History, Hash, User, Users, Calendar, LayoutGrid
} from 'lucide-react';
import YearlyHeatmap from '../components/YearlyHeatmap';
import { useData } from '../context/DataContext';
import { Link } from 'react-router-dom';
import { formatDate } from '../utils';

/** 图表配色：单色月光阶梯 + 唯一强调色香槟金，不使用紫粉渐变 */
const PALETTE = ['var(--moonlight)', 'var(--champagne)', 'var(--moon-steel)', 'var(--ink-soft)'];

export default function Dashboard() {
    const { stats, movies } = useData();
    const [activeTab, setActiveTab] = useState<'overview' | 'year'>('overview');
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

    const availableYears = useMemo(() => {
        const years = new Set(movies.map(m => new Date(m.watchDate).getFullYear()));
        return Array.from(years).sort((a, b) => b - a);
    }, [movies]);

    const yearData = useMemo(
        () => movies.filter(m => new Date(m.watchDate).getFullYear() === selectedYear),
        [movies, selectedYear]
    );

    const yearStats = useMemo(() => {
        const total = yearData.length;
        const totalDuration = yearData.reduce((acc, m) => acc + (m.duration || 0) * (m.episodes || 1), 0);
        const avgRating = total > 0 ? (yearData.reduce((acc, m) => acc + m.rating, 0) / total).toFixed(1) : '0.0';

        const monthlyCounts = Array(12).fill(0);
        yearData.forEach(m => monthlyCounts[new Date(m.watchDate).getMonth()]++);

        const typeCount: Record<string, number> = {};
        yearData.forEach(m => (typeCount[m.type] = (typeCount[m.type] || 0) + 1));
        const typeChartData = [
            { label: '电影', value: typeCount['Movie'] || 0, color: PALETTE[0] },
            { label: '剧集', value: typeCount['Series'] || 0, color: PALETTE[1] },
            { label: '动画', value: typeCount['Anime'] || 0, color: PALETTE[2] },
            { label: '纪录片', value: typeCount['Documentary'] || 0, color: PALETTE[3] },
        ].filter(d => d.value > 0);

        const dayCounts: Record<string, number> = {};
        yearData.forEach(m => (dayCounts[m.watchDate] = (dayCounts[m.watchDate] || 0) + 1));

        return { total, totalDuration, avgRating, monthlyCounts, typeChartData, dayCounts };
    }, [yearData]);

    if (!stats) return <div className="text-muted p-8">加载中…</div>;

    return (
        <div className="space-y-6 pb-10 animate-in fade-in duration-500">
            {/* 页头 */}
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-5 pt-2">
                <div>
                    <p className="label-caps mb-3">Overview</p>
                    <h1 className="text-heading text-ink">数据仪表盘</h1>
                    <p className="text-muted mt-2 text-[15px]">你的观影足迹，全景呈现</p>
                </div>

                <div className="segment self-start md:self-auto">
                    <button
                        onClick={() => setActiveTab('overview')}
                        className={`segment-item ${activeTab === 'overview' ? 'segment-item-active' : ''}`}
                    >
                        <LayoutGrid size={15} /> 总览
                    </button>
                    <button
                        onClick={() => setActiveTab('year')}
                        className={`segment-item ${activeTab === 'year' ? 'segment-item-active' : ''}`}
                    >
                        <Calendar size={15} /> 年度回顾
                    </button>
                </div>
            </header>

            {activeTab === 'overview' && (
                <div className="space-y-6">
                    {/* 关键指标 */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatTile icon={<Film size={16} />} label="总观影" value={stats.total} unit="部" />
                        <StatTile icon={<Star size={16} />} label="平均分" value={stats.avgRating} unit="/ 10" />
                        <StatTile icon={<Clock size={16} />} label="总时长" value={Math.round(stats.totalDuration / 60)} unit="小时" />
                        <StatTile icon={<Tag size={16} />} label="最爱标签" value={stats.topTags?.[0]?.[0] || '—'} unit="Top 1" small />
                    </div>

                    {/* 最近观看 */}
                    <section className="glass p-8">
                        <SectionTitle icon={<History size={16} />} title="最近观看" hint="按观看日期排序" />
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {stats.recentMovies?.map((m: any) => (
                                <Link
                                    key={m.id}
                                    to={`/movie/${m.id}`}
                                    className="group relative block rounded-2xl overflow-hidden aspect-[16/10]"
                                    style={{ border: '1px solid var(--glass-border)' }}
                                >
                                    <img
                                        src={m.coverUrl}
                                        alt={m.title}
                                        className="w-full h-full object-cover transition duration-500 ease-glass group-hover:scale-105 opacity-90"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#03070f] via-[#03070f]/40 to-transparent" />
                                    <div className="absolute inset-x-0 bottom-0 p-4">
                                        <div className="flex items-center justify-between text-[11px] text-moon-light mb-1.5">
                                            <span>{formatDate(m.watchDate)}</span>
                                            <span className="flex items-center gap-1 text-accent tabular">
                                                <Star size={10} fill="currentColor" /> {m.rating}
                                            </span>
                                        </div>
                                        <h4 className="text-ink font-medium truncate text-[15px]">{m.title}</h4>
                                    </div>
                                </Link>
                            ))}
                            {(!stats.recentMovies || stats.recentMovies.length === 0) && (
                                <div className="col-span-4 text-center text-dim py-10">暂无记录</div>
                            )}
                        </div>
                    </section>

                    {/* 演员 / 导演 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <section className="glass p-8">
                            <SectionTitle icon={<Users size={16} />} title="最爱演员" />
                            <RankList data={stats.topActors} />
                        </section>
                        <section className="glass p-8">
                            <SectionTitle icon={<User size={16} />} title="最爱导演" />
                            <RankList data={stats.topDirectors} />
                        </section>
                    </div>

                    {/* 趋势 / 评分分布 */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <section className="lg:col-span-2 glass p-8">
                            <SectionTitle icon={<TrendingUp size={16} />} title="近半年趋势" />
                            <div className="h-52 flex items-end justify-between gap-4 px-1">
                                {stats.trendData.map((val: number, idx: number) => {
                                    const max = Math.max(...stats.trendData, 1);
                                    const height = Math.max((val / max) * 100, 2);
                                    return (
                                        <div key={idx} className="flex-1 h-full flex flex-col items-center justify-end gap-3 group">
                                            <span className="text-[13px] text-moon-light tabular font-medium">
                                                {val > 0 ? val : ''}
                                            </span>
                                            <div className="w-full max-w-[44px] flex items-end" style={{ height: '100%' }}>
                                                <div
                                                    className="w-full rounded-t-xl transition-all duration-500 ease-glass group-hover:opacity-100"
                                                    style={{
                                                        height: `${height}%`,
                                                        background:
                                                            'linear-gradient(180deg, var(--moonlight) 0%, rgba(124,156,196,0.15) 100%)',
                                                        opacity: 0.85,
                                                    }}
                                                />
                                            </div>
                                            <span className="label-caps text-[10px]">
                                                {stats.labels[idx].split('-')[1]}月
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        <section className="glass p-8">
                            <SectionTitle icon={<BarChart3 size={16} />} title="评分分布" />
                            <div className="h-52 flex items-end justify-between gap-1.5">
                                {stats.ratingDist.map((count: number, score: number) => {
                                    if (score === 0) return null;
                                    const max = Math.max(...stats.ratingDist.slice(1), 1);
                                    const height = count > 0 ? Math.max((count / max) * 100, 4) : 0;
                                    const hot = score >= 8;

                                    return (
                                        <div key={score} className="flex-1 h-full flex flex-col items-center justify-end gap-2 group">
                                            <span className={`text-[10px] tabular ${count > 0 ? 'text-moon-light' : 'text-dim'}`}>
                                                {count}
                                            </span>
                                            <div className="w-full flex-1 flex items-end">
                                                <div
                                                    className="w-full rounded-t-md transition-all duration-500 ease-glass"
                                                    style={{
                                                        height: `${height}%`,
                                                        backgroundColor: hot ? 'var(--champagne)' : 'var(--moon-steel)',
                                                        opacity: count > 0 ? 0.9 : 0.25,
                                                    }}
                                                />
                                            </div>
                                            <span className="text-[10px] text-dim tabular">{score}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    </div>
                </div>
            )}

            {activeTab === 'year' && (
                <div className="space-y-6">
                    <div className="glass p-6 flex items-center justify-between">
                        <div>
                            <p className="label-caps mb-1">Yearly Review</p>
                            <h2 className="text-subheading text-ink">{selectedYear} 年度概览</h2>
                        </div>
                        <select
                            value={selectedYear}
                            onChange={e => setSelectedYear(Number(e.target.value))}
                            className="input w-auto min-w-[120px]"
                        >
                            {availableYears.map(y => <option key={y} value={y}>{y} 年</option>)}
                            {!availableYears.includes(new Date().getFullYear()) && (
                                <option value={new Date().getFullYear()}>{new Date().getFullYear()} 年</option>
                            )}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                        <StatTile icon={<Film size={16} />} label="年度观影" value={yearStats.total} unit="部" />
                        <StatTile icon={<Clock size={16} />} label="观看时长" value={Math.round(yearStats.totalDuration / 60)} unit="小时" />
                        <StatTile icon={<Activity size={16} />} label="年度均分" value={yearStats.avgRating} unit="/ 10" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <section className="lg:col-span-2 glass p-8">
                            <SectionTitle icon={<TrendingUp size={16} />} title="月度趋势" />
                            <div className="h-64 flex items-end justify-between gap-2">
                                {yearStats.monthlyCounts.map((count: number, idx: number) => {
                                    const max = Math.max(...yearStats.monthlyCounts, 1);
                                    const height = count > 0 ? Math.max((count / max) * 100, 5) : 0;
                                    return (
                                        <div key={idx} className="flex-1 h-full flex flex-col items-center justify-end gap-2 group">
                                            <span className={`text-[11px] tabular ${count > 0 ? 'text-accent' : 'text-dim'}`}>
                                                {count}
                                            </span>
                                            <div className="w-full max-w-[38px] flex-1 flex items-end">
                                                <div
                                                    className="w-full rounded-t-lg transition-all duration-500 ease-glass"
                                                    style={{
                                                        height: `${height}%`,
                                                        background:
                                                            'linear-gradient(180deg, var(--moonlight) 0%, rgba(124,156,196,0.12) 100%)',
                                                        opacity: count > 0 ? 0.9 : 0.2,
                                                    }}
                                                />
                                            </div>
                                            <span className="label-caps text-[9px]">{idx + 1}月</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        <section className="glass p-8 flex flex-col">
                            <SectionTitle icon={<Hash size={16} />} title="年度类型偏好" />
                            <div className="flex-1 flex flex-col justify-center gap-6">
                                {yearStats.typeChartData.map((item: any) => {
                                    const percentage = yearStats.total > 0 ? Math.round((item.value / yearStats.total) * 100) : 0;
                                    return (
                                        <div key={item.label} className="space-y-2.5">
                                            <div className="flex justify-between items-center text-[13px]">
                                                <div className="flex items-center gap-2 text-ink-soft">
                                                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.color }} />
                                                    {item.label}
                                                </div>
                                                <div className="flex items-center gap-2 tabular">
                                                    <span className="text-ink">{item.value} 部</span>
                                                    <span className="text-dim text-[11px]">{percentage}%</span>
                                                </div>
                                            </div>
                                            <div className="h-1.5 w-full track">
                                                <div
                                                    className="h-full rounded-full transition-all duration-500 ease-glass"
                                                    style={{ width: `${percentage}%`, backgroundColor: item.color }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                                {yearStats.typeChartData.length === 0 && (
                                    <div className="text-center text-dim py-8 text-[13px]">暂无数据</div>
                                )}
                            </div>
                        </section>

                        <section className="glass p-8 lg:col-span-3">
                            <SectionTitle icon={<Tag size={16} />} title="标签偏好分布" />
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-5">
                                {yearData.length > 0 &&
                                    (() => {
                                        const tagCounts: Record<string, number> = {};
                                        yearData.forEach(m => m.tags?.forEach(t => (tagCounts[t] = (tagCounts[t] || 0) + 1)));
                                        const sorted = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 12);

                                        return sorted.map(([tag, count]) => {
                                            const percent = (count / sorted[0][1]) * 100;
                                            return (
                                                <div key={tag} className="space-y-2">
                                                    <div className="flex justify-between text-[12px]">
                                                        <span className="text-ink-soft truncate pr-2">{tag}</span>
                                                        <span className="text-dim tabular">{count}</span>
                                                    </div>
                                                    <div className="h-1 w-full track">
                                                        <div
                                                            className="h-full rounded-full"
                                                            style={{ width: `${percent}%`, backgroundColor: 'var(--moonlight)', opacity: 0.85 }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        });
                                    })()}
                                {yearData.length === 0 && (
                                    <div className="col-span-6 text-center text-dim py-6 text-[13px]">本年度暂无数据</div>
                                )}
                            </div>
                        </section>
                    </div>

                    <section className="glass p-8 overflow-x-auto">
                        <SectionTitle icon={<Calendar size={16} />} title="观影日历" />
                        <div className="min-w-[820px]">
                            <YearlyHeatmap year={selectedYear} data={yearStats.dayCounts} />
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}

/* ---------------- 局部组件 ---------------- */

function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
    return (
        <div className="flex items-center justify-between mb-6">
            <h3 className="flex items-center gap-2.5 text-ink text-[15px] font-medium">
                <span className="text-moon-light">{icon}</span>
                {title}
            </h3>
            {hint && <span className="label-caps text-[10px]">{hint}</span>}
        </div>
    );
}

function StatTile({ icon, label, value, unit, small }: any) {
    return (
        <div className="glass-soft p-6 flex flex-col justify-between min-h-[132px]">
            <div className="flex items-center justify-between">
                <span className="label-caps">{label}</span>
                <span className="text-moon-light opacity-70">{icon}</span>
            </div>
            <div className="flex items-baseline gap-2 mt-4">
                <span className={`text-ink font-semibold tabular tracking-tight ${small ? 'text-[24px]' : 'text-[40px] leading-none'}`}>
                    {value}
                </span>
                <span className="text-dim text-[12px]">{unit}</span>
            </div>
        </div>
    );
}

function RankList({ data }: { data: [string, number][] }) {
    if (!data || data.length === 0) {
        return <div className="text-dim text-[13px] py-6">暂无数据</div>;
    }
    return (
        <div className="space-y-1">
            {data.map(([name, count], idx) => (
                <div
                    key={name}
                    className="flex items-center justify-between py-2.5 px-3 -mx-1 rounded-xl transition-colors duration-500 ease-glass hover:bg-[var(--glass-soft-fill)]"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] tabular ${idx === 0 ? 'text-accent' : 'text-dim'}`}
                            style={
                                idx === 0
                                    ? { backgroundColor: 'rgba(228,184,99,0.12)', border: '1px solid rgba(228,184,99,0.3)' }
                                    : { border: '1px solid var(--glass-border)' }
                            }
                        >
                            {idx + 1}
                        </span>
                        <span className="text-ink-soft text-[14px] truncate">{name}</span>
                    </div>
                    <span className="text-dim text-[12px] tabular shrink-0 ml-3">{count} 部</span>
                </div>
            ))}
        </div>
    );
}
