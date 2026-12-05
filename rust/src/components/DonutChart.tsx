import React from 'react';

/**
 * 环形占比图。
 * 环底用一层极淡的玻璃轨道，各分段之间留 2px 间隙，
 * 端点用圆角——比直角切分更像「光在环上流动」。
 */
const DonutChart = ({
  data,
  displayTotal,
}: {
  data: { label: string; value: number; color: string }[];
  displayTotal?: number;
}) => {
  const total = data.reduce((acc, curr) => acc + curr.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;

  if (total === 0) {
    return <div className="text-dim text-[13px] flex justify-center items-center h-56">暂无数据</div>;
  }

  return (
    <div className="relative w-56 h-56 md:w-60 md:h-60 mx-auto">
      <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full">
        {/* 轨道 */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="transparent"
          stroke="var(--glass-border)"
          strokeWidth="11"
        />
        {data.map((item, index) => {
          const percentage = item.value / total;
          const dash = Math.max(percentage * circumference - 2, 0.5);
          const strokeDasharray = `${dash} ${circumference - dash}`;
          const strokeDashoffset = -currentOffset;

          currentOffset += percentage * circumference;

          return (
            <circle
              key={index}
              cx="50"
              cy="50"
              r={radius}
              fill="transparent"
              stroke={item.color}
              strokeWidth="11"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-opacity duration-500 ease-glass hover:opacity-75 cursor-pointer"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-[40px] leading-none font-semibold text-ink tabular tracking-tight">
          {displayTotal ?? total}
        </span>
        <span className="label-caps text-[9px] mt-2">看过的影片</span>
      </div>
    </div>
  );
};

export default DonutChart;
