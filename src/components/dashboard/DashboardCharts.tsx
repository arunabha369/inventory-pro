import React, { useState } from 'react';
import type { ChartDataStatus, ChartDataTrend } from '../../services/dashboardService';

// --- Donut Chart ---
interface DonutChartProps {
  data: ChartDataStatus[];
}

export const DonutChart: React.FC<DonutChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  
  const totalVal = data.reduce((acc, curr) => acc + curr.value, 0);
  const radius = 60;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;
  
  let accumulatedPercent = 0;

  return (
    <div className="flex flex-col items-center justify-center gap-6 h-full min-h-[220px] w-full">
      {/* SVG Donut */}
      <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
          {/* Base Track */}
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="transparent"
            style={{ stroke: "var(--secondary)" }}
            strokeWidth={strokeWidth}
          />
          {/* Segments */}
          {data.map((item, idx) => {
            const pct = item.value / (totalVal || 1);
            const strokeLength = circumference * pct;
            const strokeOffset = circumference - (circumference * accumulatedPercent);
            accumulatedPercent += pct;
            
            const isHovered = hoveredIdx === idx;

            return (
              <circle
                key={item.name}
                cx="80"
                cy="80"
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${strokeLength} ${circumference}`}
                strokeDashoffset={strokeOffset}
                strokeLinecap="round"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {/* Center Label */}
        <div className="absolute flex flex-col items-center justify-center text-center select-none pointer-events-none">
          <span className="text-2xl font-black text-text-primary tracking-tight">
            {hoveredIdx !== null ? data[hoveredIdx].value : totalVal}
          </span>
          <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">
            {hoveredIdx !== null ? data[hoveredIdx].name : 'Total units'}
          </span>
        </div>
      </div>

      {/* Legend Column */}
      <div className="grid w-full max-w-[280px] grid-cols-1 gap-1.5">
        {data.map((item, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={item.name}
              className={`flex items-center justify-between gap-4 px-2.5 py-1.5 rounded-xl transition-all duration-200 ${isHovered ? 'bg-secondary-bg text-text-primary' : 'text-text-secondary'}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-xs font-semibold">{item.name}</span>
              </div>
              <div className="text-right text-xs">
                <span className="font-bold text-text-primary">{item.value}</span>
                <span className="text-[10px] text-text-secondary ml-1">({item.percentage}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};


// --- Spline Line Chart ---
interface LineChartProps {
  data: ChartDataTrend[];
}

export const LineChart: React.FC<LineChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 500;
  const height = 220;
  const paddingX = 40;
  const paddingY = 30;

  const maxVal = Math.max(...data.map(d => d.count), 4); // Min ceiling of 4 for spacing
  
  // Calculate point coordinates
  const points = data.map((item, idx) => {
    const x = paddingX + (idx / (data.length - 1)) * (width - 2 * paddingX);
    const y = height - paddingY - (item.count / maxVal) * (height - 2 * paddingY);
    return { x, y, item, idx };
  });

  // SVG Path generator
  let pathD = '';
  if (points.length > 0) {
    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      // Draw smooth line
      const prev = points[i - 1];
      const curr = points[i];
      const cpX1 = prev.x + (curr.x - prev.x) / 2;
      const cpY1 = prev.y;
      const cpX2 = prev.x + (curr.x - prev.x) / 2;
      const cpY2 = curr.y;
      pathD += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${curr.x} ${curr.y}`;
    }
  }

  // Gradient area path
  const areaD = pathD
    ? `${pathD} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`
    : '';

  return (
    <div className="relative w-full h-[220px]">
      <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="lineAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6c47ff" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#6c47ff" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((ratio, index) => {
          const y = paddingY + ratio * (height - 2 * paddingY);
          const gridVal = Math.round(maxVal * (1 - ratio));
          return (
            <g key={index} className="opacity-40">
              <line
                x1={paddingX}
                y1={y}
                x2={width - paddingX}
                y2={y}
                style={{ stroke: "var(--border)" }}
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={paddingX - 10}
                y={y + 4}
                style={{ fill: "var(--muted-foreground)" }}
                fontSize="10"
                textAnchor="end"
                className="font-bold"
              >
                {gridVal}
              </text>
            </g>
          );
        })}

        {/* Shaded Area Under Line */}
        {areaD && <path d={areaD} fill="url(#lineAreaGrad)" />}

        {/* The Spline Line */}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke="#7c5cff"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="transition-all duration-300"
          />
        )}

        {/* Interactive hover tracking line */}
        {hoveredIdx !== null && (
          <line
            x1={points[hoveredIdx].x}
            y1={paddingY}
            x2={points[hoveredIdx].x}
            y2={height - paddingY}
            style={{ stroke: "var(--border)" }}
            strokeWidth="1.5"
          />
        )}

        {/* Data points */}
        {points.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={isHovered ? 6 : 4}
              fill={isHovered ? '#ec4899' : '#7c5cff'}
              style={{ stroke: "var(--card)" }}
              strokeWidth={isHovered ? 3 : 2}
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          );
        })}

        {/* X Axis Labels */}
        {points.map((pt, idx) => {
          // Show only alternate or strategic labels to prevent crowding
          const shouldShowLabel =
            points.length <= 7 ||
            (points.length <= 15 && idx % 2 === 0) ||
            (points.length > 15 && idx % 5 === 0) ||
            idx === points.length - 1;

          if (!shouldShowLabel) return null;

          return (
            <text
              key={idx}
              x={pt.x}
              y={height - 8}
              style={{ fill: "var(--muted-foreground)" }}
              fontSize="10"
              textAnchor="middle"
              className="font-semibold"
            >
              {pt.item.date}
            </text>
          );
        })}
      </svg>

      {/* Floating HTML Tooltip */}
      {hoveredIdx !== null && (
        <div
          className="absolute bg-card-bg border border-border-custom px-3 py-2 rounded-xl text-left shadow-xl pointer-events-none z-10 animate-fade-in text-xs"
          style={{
            left: `${(points[hoveredIdx].x / width) * 100}%`,
            top: `${(points[hoveredIdx].y / height) * 100 - 25}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="font-bold text-text-primary">{data[hoveredIdx].date}</div>
          <div className="text-[10px] text-text-secondary mt-0.5 font-semibold flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary-accent" />
            Appointments: <span className="text-text-primary font-bold">{data[hoveredIdx].count}</span>
          </div>
        </div>
      )}
    </div>
  );
};


// --- Bar Chart ---
interface BarChartProps {
  data: { month: string; count: number }[];
}

export const BarChart: React.FC<BarChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 500;
  const height = 220;
  const paddingX = 40;
  const paddingY = 30;

  const maxVal = Math.max(...data.map(d => d.count), 5);

  const chartWidth = width - 2 * paddingX;
  const chartHeight = height - 2 * paddingY;
  const barWidth = Math.min(32, (chartWidth / data.length) * 0.5);
  const barSpacing = chartWidth / data.length;

  return (
    <div className="relative w-full h-[220px]">
      <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6c47ff" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#6c47ff" stopOpacity="0.3" />
          </linearGradient>
          <linearGradient id="barGradHover" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="1" />
            <stop offset="100%" stopColor="#6c47ff" stopOpacity="0.5" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((ratio, index) => {
          const y = paddingY + ratio * chartHeight;
          const gridVal = Math.round(maxVal * (1 - ratio));
          return (
            <g key={index} className="opacity-40">
              <line
                x1={paddingX}
                y1={y}
                x2={width - paddingX}
                y2={y}
                style={{ stroke: "var(--border)" }}
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={paddingX - 10}
                y={y + 4}
                style={{ fill: "var(--muted-foreground)" }}
                fontSize="10"
                textAnchor="end"
                className="font-bold"
              >
                {gridVal}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {data.map((item, idx) => {
          const barHeight = (item.count / maxVal) * chartHeight;
          const x = paddingX + idx * barSpacing + (barSpacing - barWidth) / 2;
          const y = height - paddingY - barHeight;
          const isHovered = hoveredIdx === idx;

          return (
            <g key={item.month}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, 2)} // Minimum height of 2px
                rx="6"
                fill={isHovered ? 'url(#barGradHover)' : 'url(#barGrad)'}
                className="cursor-pointer transition-all duration-300"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
              {/* X Axis Labels */}
              <text
                x={x + barWidth / 2}
                y={height - 8}
                style={{ fill: "var(--muted-foreground)" }}
                fontSize="10"
                textAnchor="middle"
                className="font-semibold"
              >
                {item.month}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Floating HTML Tooltip */}
      {hoveredIdx !== null && (
        <div
          className="absolute bg-card-bg border border-border-custom px-3 py-2 rounded-xl text-left shadow-xl pointer-events-none z-10 animate-fade-in text-xs"
          style={{
            left: `${((paddingX + hoveredIdx * barSpacing + barSpacing / 2) / width) * 100}%`,
            top: `${((height - paddingY - (data[hoveredIdx].count / maxVal) * chartHeight) / height) * 100 - 15}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="font-bold text-text-primary">{data[hoveredIdx].month}</div>
          <div className="text-[10px] text-text-secondary mt-0.5 font-semibold flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-400" />
            Enquiries: <span className="text-text-primary font-bold">{data[hoveredIdx].count}</span>
          </div>
        </div>
      )}
    </div>
  );
};
