export default function StatCard({ title, value, note, tone = "navy" }: { title: string; value: string; note?: string; tone?: "navy"|"blue"|"orange"|"light" }) {
  const tones = {
    navy: "bg-[#003b71]",
    blue: "bg-[#175e9a]",
    orange: "bg-[#f36f21]",
    light: "bg-[#126a93]",
  };
  return <div className={`${tones[tone]} relative min-h-28 overflow-hidden rounded-xl p-5 text-white shadow-sm`}>
    <p className="text-sm font-semibold opacity-90">{title}</p>
    <p className="mt-2 text-2xl font-bold">{value}</p>
    {note && <p className="mt-1 text-xs text-white/80">{note}</p>}
  </div>;
}
