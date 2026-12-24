type SalesPoint = { date: string; MS: number; HSD: number };

export default function SalesChart({ data }: { data: SalesPoint[] }) {
  if (data.length === 0) {
    return <div className="grid h-[250px] place-items-center text-sm text-slate-400">No sales records available for chart</div>;
  }

  const width = 560;
  const height = 250;
  const left = 42;
  const right = 12;
  const top = 14;
  const bottom = 32;
  const maxValue = Math.max(1, ...data.flatMap(point => [point.MS, point.HSD]));
  const scaleMax = Math.ceil(maxValue / 1000) * 1000 || 1000;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (index: number) => left + (data.length === 1 ? plotWidth / 2 : (index * plotWidth) / (data.length - 1));
  const y = (value: number) => top + plotHeight - (value / scaleMax) * plotHeight;
  const msPoints = data.map((point, index) => `${x(index)},${y(point.MS)}`).join(" ");
  const hsdPoints = data.map((point, index) => `${x(index)},${y(point.HSD)}`).join(" ");

  return (
    <div className="w-full">
      <div className="mb-1 flex justify-end gap-4 text-[11px] font-semibold text-slate-600">
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#2f80ed]" /> MS</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#f59e0b]" /> HSD</span>
      </div>
      <svg className="h-[250px] w-full" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily MS and HSD sales trend" preserveAspectRatio="none">
        {[0, 0.25, 0.5, 0.75, 1].map(fraction => {
          const value = scaleMax * fraction;
          const lineY = y(value);
          return <g key={fraction}>
            <line x1={left} x2={width - right} y1={lineY} y2={lineY} stroke="#e9eef0" strokeDasharray={fraction === 0 ? undefined : "3 4"} />
            <text x={left - 7} y={lineY + 4} textAnchor="end" fill="#87919b" fontSize="10">{Math.round(value / 1000)}k</text>
          </g>;
        })}
        <polyline points={msPoints} fill="none" stroke="#2f80ed" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={hsdPoints} fill="none" stroke="#f59e0b" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((point, index) => <g key={`${point.date}-${index}`}>
          <circle cx={x(index)} cy={y(point.MS)} r="3.5" fill="#2f80ed" />
          <circle cx={x(index)} cy={y(point.HSD)} r="3.5" fill="#f59e0b" />
          <text x={x(index)} y={height - 8} textAnchor="middle" fill="#87919b" fontSize="10">{point.date}</text>
        </g>)}
      </svg>
    </div>
  );
}
