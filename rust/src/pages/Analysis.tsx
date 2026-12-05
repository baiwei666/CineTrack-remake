import React, { useState, useEffect } from 'react';
import {
    BrainCircuit, Sparkles, Quote, Lightbulb, Film, X, History,
    Trash2, Calendar, PieChart, Activity
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { LibraryInsights, StoredReport } from '../types';
import { generateLibraryInsights, BatchProgress } from '../services/aiService';
import DonutChart from '../components/DonutChart';

/** 单色月光阶梯 + 香槟金，替代原来的紫粉渐变 */
const PALETTE = ['var(--moonlight)', 'var(--champagne)', 'var(--moon-steel)', 'var(--ink-soft)'];

export default function Analysis() {
    const { movies, appSettings } = useData();
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [progress, setProgress] = useState<BatchProgress | null>(null);
    const [currentReport, setCurrentReport] = useState<LibraryInsights | null>(null);
    const [reportCount, setReportCount] = useState(0);

    const [history, setHistory] = useState<StoredReport[]>([]);
    const [showHistory, setShowHistory] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem('cinetrack_ai_reports');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                setHistory(parsed);
                if (parsed.length > 0 && !currentReport) {
                    setCurrentReport(parsed[0].insights);
                    setReportCount(parsed[0].movieCount);
                }
            } catch (e) {
                console.error('Failed to load history', e);
            }
        }
    }, []);

    const saveReport = (report: LibraryInsights) => {
        const newEntry: StoredReport = {
            id: Date.now().toString(),
            insights: report,
            movieCount: movies.length,
            generatedAt: new Date().toISOString()
        };
        const newHistory = [newEntry, ...history];
        setHistory(newHistory);
        localStorage.setItem('cinetrack_ai_reports', JSON.stringify(newHistory));
    };

    const deleteReport = (id: string, e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (confirm('确定要删除这份分析报告吗？')) {
            const newHistory = history.filter(h => h.id !== id);
            setHistory(newHistory);
            localStorage.setItem('cinetrack_ai_reports', JSON.stringify(newHistory));
            if (currentReport && history.find(h => h.id === id)?.insights === currentReport) {
                setCurrentReport(newHistory.length > 0 ? newHistory[0].insights : null);
                setReportCount(newHistory.length > 0 ? newHistory[0].movieCount : 0);
            }
        }
    };

    const runAnalysis = async () => {
        if (movies.length === 0) { alert('没有电影数据可供分析'); return; }

        setIsAnalyzing(true);
        setCurrentReport(null);
        setProgress({ current: 0, total: 100, status: '准备开始…' });

        try {
            const report = await generateLibraryInsights(movies, appSettings, (p) => setProgress(p));
            setCurrentReport(report);
            setReportCount(movies.length);
            saveReport(report);
        } catch (e: any) {
            console.error(e);
            alert(`分析失败: ${e.message}`);
        } finally {
            setIsAnalyzing(false);
            setProgress(null);
        }
    };

    const formatDate = (isoString?: string) => {
        if (!isoString) return '未知时间';
        return new Date(isoString).toLocaleString('zh-CN', {
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    };

    const genreData = currentReport?.genreDistribution.map((g, i) => ({
        label: g.genre,
        value: g.count,
        color: PALETTE[i % PALETTE.length]
    })) || [];

    const percent = Math.round(((progress?.current || 0) / (progress?.total || 1)) * 100);

    return (
        <div className="space-y-6 pb-10 animate-in fade-in duration-500">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
                {/* Hero */}
                <section className="glass p-8 md:p-10 relative overflow-hidden">
                    <div
                        aria-hidden
                        className="absolute -top-24 -right-24 w-72 h-72 rounded-full pointer-events-none"
                        style={{ background: 'radial-gradient(circle, rgba(228,184,99,0.18) 0%, transparent 70%)' }}
                    />
                    <div className="relative z-10">
                        <p className="label-caps mb-3">AI Analysis</p>
                        <h1 className="text-heading text-ink flex items-center gap-3">
                            <Sparkles size={26} style={{ color: 'var(--champagne)' }} />
                            观影画像
                        </h1>
                        <p className="text-muted mt-3 max-w-2xl leading-[1.7] text-[15px]">
                            基于库中 {movies.length} 部影片，生成专属的深度观影报告：审美品味、情感偏好与隐藏的观影习惯。
                        </p>

                        <div className="mt-8">
                            {!isAnalyzing ? (
                                <button onClick={runAnalysis} className="cta">
                                    <BrainCircuit size={18} />
                                    {currentReport ? '重新生成报告' : '开始深度分析'}
                                </button>
                            ) : (
                                <div className="max-w-md">
                                    <div className="flex justify-between text-[12px] mb-2">
                                        <span className="text-ink-soft">{progress?.status || '正在初始化…'}</span>
                                        <span className="text-accent tabular">{percent}%</span>
                                    </div>
                                    <div className="h-1.5 w-full track">
                                        <div
                                            className="h-full rounded-full transition-all duration-500 ease-glass"
                                            style={{ width: `${percent}%`, backgroundColor: 'var(--champagne)' }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* 历史报告 */}
                <section className="glass p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="flex items-center gap-2 text-[13px] font-medium text-ink">
                            <History size={14} className="text-moon-light" /> 历史报告
                        </h2>
                        <button onClick={() => setShowHistory(!showHistory)} className="btn-ghost !p-1 lg:hidden">
                            <X size={16} />
                        </button>
                        <span className="chip !text-[10px] !px-2 !py-0.5 tabular">{history.length}</span>
                    </div>

                    <div className={`space-y-2 overflow-y-auto scrollbar-none max-h-[320px] ${showHistory ? '' : 'hidden lg:block'}`}>
                        {history.length === 0 && (
                            <div className="text-dim text-[12px] text-center py-8">暂无历史报告</div>
                        )}
                        {history.map(item => {
                            const active = currentReport === item.insights;
                            return (
                                <div
                                    key={item.id}
                                    onClick={() => {
                                        setCurrentReport(item.insights);
                                        setReportCount(item.movieCount);
                                        setShowHistory(false);
                                    }}
                                    className={`group relative p-3 rounded-2xl cursor-pointer transition-all duration-500 ease-glass ${active ? 'bg-glass-raised' : 'hover:bg-glass'}`}
                                    style={{ border: `1px solid ${active ? 'var(--glass-border-strong)' : 'var(--glass-border)'}` }}
                                >
                                    <div className="flex justify-between items-start mb-1.5">
                                        <span className="text-[13px] text-ink font-medium">
                                            {item.movieCount} 部影片
                                        </span>
                                        <button
                                            onClick={(e) => deleteReport(item.id, e)}
                                            className="opacity-0 group-hover:opacity-100 text-dim hover:text-[#e07a7a] transition-opacity duration-500 ease-glass"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-[11px] text-dim">
                                        <Calendar size={9} /> {formatDate(item.generatedAt)}
                                    </div>
                                    <div className="flex gap-1 mt-2 h-1 opacity-60">
                                        {item.insights.emotionalProfile.slice(0, 3).map((e, i) => (
                                            <div
                                                key={i}
                                                className="h-full rounded-full"
                                                style={{ width: `${e.percentage}%`, backgroundColor: PALETTE[i % PALETTE.length] }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </div>

            {!currentReport && !isAnalyzing && (
                <div className="glass p-16 text-center">
                    <BrainCircuit size={40} className="mx-auto mb-4 text-dim" />
                    <p className="text-muted">尚无分析报告</p>
                    <p className="text-dim text-[12px] mt-1">点击上方按钮，让 AI 读一遍你的观影史</p>
                </div>
            )}

            {currentReport && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
                    {/* 指标 */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <MetricTile icon={<Film size={16} />} value={reportCount} label="分析影片总数" />
                        <MetricTile
                            icon={<Activity size={16} />}
                            value={(movies.reduce((acc, m) => acc + m.rating, 0) / (movies.length || 1)).toFixed(1)}
                            label="平均观影评分"
                        />
                        <div className="glass-soft p-6 flex flex-col justify-between min-h-[132px]">
                            <span className="label-caps">Generated At</span>
                            <span className="text-ink-soft text-[14px] mt-4">{formatDate(currentReport.generatedAt)}</span>
                        </div>
                    </div>

                    {/* 深度解读 + 关键词 */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <section className="lg:col-span-2 glass p-8 relative overflow-hidden">
                            <Quote
                                size={120}
                                className="absolute -top-2 -right-2 opacity-[0.04]"
                                style={{ color: 'var(--ink)' }}
                            />
                            <h3 className="label-caps flex items-center gap-2 mb-5 relative z-10">
                                <BrainCircuit size={13} /> 深度解读
                            </h3>
                            <p className="text-ink-soft leading-[1.85] text-[15px] relative z-10">
                                {currentReport.deepAnalysis}
                            </p>
                        </section>

                        <section className="glass p-8">
                            <h3 className="label-caps flex items-center gap-2 mb-5">
                                <Sparkles size={13} /> 观影关键词
                            </h3>
                            <div className="flex flex-wrap gap-2 content-start">
                                {currentReport.profileKeywords.map((tag, i) => (
                                    <span key={i} className="chip chip-accent !text-[12px] !px-3 !py-1.5">{tag}</span>
                                ))}
                            </div>
                        </section>
                    </div>

                    {/* 图表 */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <section className="glass p-8">
                            <h3 className="label-caps flex items-center gap-2 mb-6">
                                <PieChart size={13} /> 类型偏好分布
                            </h3>
                            <div className="flex items-center justify-center py-2">
                                <DonutChart data={genreData} displayTotal={reportCount} />
                            </div>
                            <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 mt-6">
                                {currentReport.genreDistribution.slice(0, 6).map((g, i) => (
                                    <div key={i} className="flex items-center justify-between text-[12px]">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: genreData[i]?.color }} />
                                            <span className="text-muted truncate">{g.genre}</span>
                                        </div>
                                        <span className="text-ink tabular shrink-0 ml-2">{g.percentage}%</span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <div className="space-y-6">
                            <section className="glass p-8">
                                <h3 className="label-caps flex items-center gap-2 mb-5">
                                    <Activity size={13} /> 情绪能量分布
                                </h3>
                                <div className="space-y-4">
                                    {currentReport.emotionalProfile.map((item, i) => (
                                        <div key={i}>
                                            <div className="flex justify-between text-[12px] mb-1.5">
                                                <span className="text-ink-soft">{item.emotion}</span>
                                                <span className="text-dim tabular">{item.percentage}%</span>
                                            </div>
                                            <div className="h-1.5 w-full track">
                                                <div
                                                    className="h-full rounded-full transition-all duration-500 ease-glass"
                                                    style={{
                                                        width: `${item.percentage}%`,
                                                        backgroundColor: PALETTE[i % PALETTE.length]
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            <section className="glass p-8">
                                <h3 className="label-caps flex items-center gap-2 mb-4">
                                    <Film size={13} /> 最常看导演
                                </h3>
                                <div className="space-y-1">
                                    {currentReport.directorAnalysis.map((d, i) => (
                                        <div key={i} className="flex items-center gap-3 p-2 -mx-1 rounded-xl hover:bg-glass transition-colors duration-500 ease-glass">
                                            <span
                                                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] tabular shrink-0 ${i === 0 ? 'text-accent' : 'text-dim'}`}
                                                style={
                                                    i === 0
                                                        ? { backgroundColor: 'rgba(228,184,99,0.12)', border: '1px solid rgba(228,184,99,0.3)' }
                                                        : { border: '1px solid var(--glass-border)' }
                                                }
                                            >
                                                {i + 1}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-[13px] text-ink truncate">{d.name}</div>
                                                <div className="text-[11px] text-dim truncate">{d.style}</div>
                                            </div>
                                            <span className="text-[11px] text-muted tabular shrink-0">{d.count} 部</span>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        </div>
                    </div>

                    {/* 推荐 */}
                    <section>
                        <h3 className="flex items-center gap-2.5 text-[15px] font-medium text-ink mb-5">
                            <Lightbulb size={16} style={{ color: 'var(--champagne)' }} /> AI 专属推荐
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {currentReport.recommendations.map((rec, i) => (
                                <article key={i} className="glass glass-interactive p-6 cursor-default">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="w-9 h-9 rounded-2xl flex items-center justify-center bg-glass-soft text-moon-light">
                                            <Film size={17} />
                                        </div>
                                        <span className="chip chip-accent !text-[10px] tabular">
                                            契合 {rec.matchScore}%
                                        </span>
                                    </div>
                                    <h4 className="text-[15px] font-medium text-ink mb-2">{rec.title}</h4>
                                    <p className="text-[12px] text-muted leading-relaxed">{rec.reason}</p>
                                </article>
                            ))}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}

function MetricTile({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
    return (
        <div className="glass-soft p-6 flex flex-col justify-between min-h-[132px]">
            <div className="flex items-center justify-between">
                <span className="label-caps">{label}</span>
                <span className="text-moon-light opacity-70">{icon}</span>
            </div>
            <span className="text-ink font-semibold text-[40px] leading-none tabular tracking-tight mt-4">{value}</span>
        </div>
    );
}
