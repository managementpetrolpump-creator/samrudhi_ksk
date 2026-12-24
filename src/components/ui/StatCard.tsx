export default function StatCard({ title, value, note, tone = "green" }: { title: string; value: string; note?: string; tone?: "green"|"blue"|"orange"|"purple"|"light" }) {
  const tones = {
    green: "bg-[#006b3c]",
    blue: "bg-[#2f80ed]",
    orange: "bg-[#f59e0b]",
    purple: "bg-[#8b5cf6]",
    light: "bg-[#0d9488]",
  };
  return <div className={`${tones[tone]} relative min-h-28 overflow-hidden rounded-xl p-5 text-white shadow-sm`}>
    <p className="text-sm font-semibold opacity-90">{title}</p>
    <p className="mt-2 text-2xl font-bold">{value}</p>
    {note && <p className="mt-1 text-xs text-white/80">{note}</p>}
  </div>;
}
