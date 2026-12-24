import { Fuel } from "lucide-react";

export default function DashboardBanner({ role, name }: { role: "owner" | "supervisor"; name: string }) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  return (
    <section className="relative mb-5 min-h-[190px] overflow-hidden rounded-2xl bg-[#123c56] text-white shadow-[0_8px_24px_rgba(31,55,75,.12)]">
      <div className="absolute inset-0 bg-[url('/images/petrol-pump.jpg')] bg-cover bg-center opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#063f67]/95 via-[#0b5578]/55 to-transparent" />
      <div className="relative flex min-h-[190px] items-center justify-between px-4 py-6 sm:px-7 md:px-10">
        <div className="min-w-0">
          <p className="break-words text-xs font-semibold text-white/75 sm:text-sm">{role === "owner" ? "Owner dashboard" : "Supervisor dashboard"} · {name}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl md:text-[38px]">{greeting}!</h1>
          <p className="mt-2 text-xs text-white/80 sm:text-sm md:text-base">Here&apos;s today&apos;s petrol pump overview</p>
        </div>
        <div className="hidden items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-sm sm:flex">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/20"><Fuel className="h-6 w-6" /></span>
          <div><p className="text-xs text-white/70">Samrudhi KSK</p><p className="font-bold">Operations</p></div>
        </div>
      </div>
    </section>
  );
}
