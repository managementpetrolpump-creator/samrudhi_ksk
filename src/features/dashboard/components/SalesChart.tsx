"use client";

import { useMemo, useState } from "react";

type SalesPoint = { date: string; MS: number; HSD: number };

export default function SalesChart({ data }: { data: SalesPoint[] }) {
  const [period, setPeriod] = useState("31");
  const visibleData = useMemo(() => data.slice(-Number(period)), [data, period]);

  if (data.length === 0) {
    return <div className="grid h-[185px] place-items-center text-sm text-slate-400">No sales records available for chart</div>;
  }

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex gap-4 text-[11px] font-semibold text-slate-600">
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#0da56a]" /> Petrol (MS)</span>
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#2f80ed]" /> Diesel (HSD)</span>
        </div>
        <select value={period} onChange={event => setPeriod(event.target.value)} aria-label="Sales chart period" className="rounded-md border-0 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-600">
          <option value="7">7 Days</option>
          <option value="15">15 Days</option>
          <option value="31">This Month</option>
        </select>
      </div>
      <BarSalesChart data={visibleData} />
    </div>
  );
}

function BarSalesChart({ data }: { data: SalesPoint[] }) {
  const width = 560;
  const height = 185;
  const left = 42;
  const right = 12;
  const top = 14;
  const bottom = 32;
  const maxValue = Math.max(1, ...data.flatMap(point => [point.MS, point.HSD]));
  const scaleMax = Math.max(800, Math.ceil(maxValue / 200) * 200);
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const groupWidth = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(18, groupWidth * 0.34);
  const y = (value: number) => top + plotHeight - (value / scaleMax) * plotHeight;

  return (
    <svg className="h-[185px] w-full" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily petrol and diesel sales chart" preserveAspectRatio="none">
      {[0, 0.25, 0.5, 0.75, 1].map(fraction => {
        const value = scaleMax * fraction;
        const lineY = y(value);
        return <g key={fraction}>
          <line x1={left} x2={width - right} y1={lineY} y2={lineY} stroke="#e9eef0" strokeDasharray={fraction === 0 ? undefined : "3 4"} />
          <text x={left - 7} y={lineY + 4} textAnchor="end" fill="#87919b" fontSize="10">{Math.round(value)}</text>
        </g>;
      })}
      {data.map((point, index) => {
        const center = left + groupWidth * index + groupWidth / 2;
        const showLabel = data.length <= 7 || index === 0 || index === 7 || index === 14 || index === 21 || index === data.length - 1;
        return <g key={`${point.date}-${index}`}>
          <rect x={center - barWidth - 2} y={y(point.MS)} width={barWidth} height={top + plotHeight - y(point.MS)} rx="3" fill="#0da56a" />
          <rect x={center + 2} y={y(point.HSD)} width={barWidth} height={top + plotHeight - y(point.HSD)} rx="3" fill="#2f80ed" />
          {showLabel && <text x={center} y={height - 8} textAnchor="middle" fill="#87919b" fontSize="10">{point.date}</text>}
        </g>;
      })}
    </svg>
  );
}
