import React, { useMemo } from 'react';

interface YearlyHeatmapProps {
    year: number;
    data: Record<string, number>;
}

/**
 * 年度观影热力图。
 * 用香槟金的四级透明度表达强度，未观看的日子是极淡的玻璃底，
 * 这样整张图读起来像「夜里的光点」而不是一块色板。
 */
export default function YearlyHeatmap({ year, data }: YearlyHeatmapProps) {
    const days = useMemo(() => {
        const d = [];
        const start = new Date(year, 0, 1);
        const end = new Date(year, 11, 31);
        for (let dt = new Date(start); dt <= end; dt.setDate(dt.getDate() + 1)) {
            d.push(new Date(dt));
        }
        return d;
    }, [year]);

    const months = Array.from({ length: 12 }, (_, i) => days.filter(d => d.getMonth() === i));

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {months.map((monthDays, midx) => (
                <div key={midx} className="flex flex-col gap-2">
                    <span className="label-caps text-[10px]">{midx + 1} 月</span>
                    <div className="grid grid-cols-7 gap-1">
                        {Array.from({ length: monthDays[0].getDay() }).map((_, i) => (
                            <div key={`empty-${i}`} />
                        ))}

                        {monthDays.map(day => {
                            const dateStr = day.toISOString().split('T')[0];
                            const count = data[dateStr] || 0;

                            const opacity = count === 0 ? 0 : count === 1 ? 0.3 : count === 2 ? 0.55 : count === 3 ? 0.8 : 1;
                            const bg = count === 0 ? 'var(--glass-soft-fill)' : 'var(--champagne)';

                            return (
                                <div
                                    key={dateStr}
                                    title={`${dateStr} · ${count} 部`}
                                    className="w-full aspect-square rounded-[3px] transition-transform duration-500 ease-glass hover:scale-[1.35]"
                                    style={{
                                        backgroundColor: bg,
                                        opacity: count === 0 ? 1 : opacity,
                                        border: count === 0 ? '1px solid var(--glass-border)' : 'none',
                                    }}
                                />
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
}
