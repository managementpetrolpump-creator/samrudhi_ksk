import { Fuel } from "lucide-react";

export default function DashboardBanner({ role, name }: { role: "owner" | "supervisor"; name: string }) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const title = role === "supervisor" ? "Welcome Back, Supervisor!" : `${greeting}!`;

  return (
    <section className={`relative mb-5 overflow-hidden rounded-xl border-b-4 border-[#f36f21] bg-[#003b71] text-white shadow-[0_8px_24px_rgba(0,59,113,.16)] ${role === "supervisor" ? "min-h-[118px]" : "min-h-[190px]"}`}>
      <div className="absolute inset-0 bg-[url('/images/petrol-pump.jpg')] bg-cover bg-center opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#002d55]/95 via-[#175e9a]/55 to-transparent" />
      <div className={`relative flex items-center justify-between px-4 py-5 sm:px-7 md:px-10 ${role === "supervisor" ? "min-h-[118px]" : "min-h-[190px]"}`}>
        <div className="min-w-0">
          <p className="break-words text-xs font-semibold text-white/75 sm:text-sm">{role === "owner" ? "Owner dashboard" : "Supervisor dashboard"} · {name}</p>
          <h1 className={`mt-1 font-bold tracking-tight ${role === "supervisor" ? "text-[30px] sm:text-[34px]" : "text-2xl sm:text-3xl md:text-[38px]"}`}>{title}</h1>
          <p className="mt-2 text-xs text-white/80 sm:text-sm md:text-base">{role === "supervisor" ? "Today's Operations at a Glance" : "Here's today's petrol pump overview"}</p>
        </div>
        <div className="hidden items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-sm sm:flex">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/20"><Fuel className="h-6 w-6" /></span>
          <div><p className="text-xs text-white/70">Samrudhi KSK</p><p className="font-bold">Operations</p></div>
        </div>
      </div>
    </section>
  );
}
