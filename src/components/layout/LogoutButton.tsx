"use client";
import { useRouter } from "next/navigation";

export default function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }
  return <button onClick={logout} title={compact ? "Logout" : undefined} className={`flex items-center justify-center rounded-lg py-2.5 text-sm font-medium text-white/85 hover:bg-white/10 ${compact ? "w-full" : "w-full gap-2"}`}>
    <span aria-hidden>↪</span>{!compact && <span>Logout</span>}
  </button>;
}
