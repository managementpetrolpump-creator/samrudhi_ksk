"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Fuel, KeyRound, Phone } from "lucide-react";

export default function LoginForm({ role }: { role: "owner" | "supervisor" }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [otpHint, setOtpHint] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(step === "otp"
          ? { step: "otp", phone, otp, role }
          : { step: "credentials", phone, role }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Login failed");
        return;
      }
      if (data.otpRequired) {
        setStep("otp");
        setOtpHint(data.otpHint || "");
        setOtp("");
        setError("");
        return;
      }
      router.replace(data.redirectUrl);
      router.refresh();
    } catch {
      setError("Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,#f7fbf8_0%,#e8f1ec_75%)] px-4 py-4 sm:px-6 lg:py-6">
      <section className="w-full max-w-[390px] overflow-hidden rounded-xl border border-[#dce6e0] bg-white shadow-[0_18px_50px_rgba(12,65,41,.16)] min-[900px]:grid min-[900px]:min-h-[500px] min-[900px]:max-w-[960px] min-[900px]:grid-cols-2 min-[900px]:rounded-3xl">
        <div className="relative hidden overflow-hidden bg-[#07552f] min-[900px]:block">
          <Image
            src="/images/petrol-pump.jpg"
            alt="Samrudhi KSK petrol pump"
            fill
            priority
            sizes="(min-width: 900px) 480px, 0px"
            className="object-cover object-left"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#004c31]/55 via-[#07552f]/20 to-[#082f43]/50" />
          <div className="absolute inset-0 flex flex-col justify-between p-10 text-white xl:p-12">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-[#006b3c]"><Fuel className="h-7 w-7"/></span>
              <div><p className="text-xl font-extrabold">Samrudhi KSK</p><p className="text-xs text-white/80">Petrol Pump Management</p></div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.22em] text-[#b8f1ce]">Every litre, accounted for</p>
              <h2 className="mt-4 text-4xl font-extrabold leading-tight xl:text-[42px]">Fueling progress<br/>together.</h2>
              <p className="mt-4 max-w-sm text-sm leading-6 text-white/85">Manage daily operations, sales, deposits and reports in one place.</p>
            </div>
            <p className="text-xs text-white/70">Reliable service. Every day.</p>
          </div>
        </div>

        <div className="flex flex-col justify-center px-6 pb-4 pt-5 sm:px-8 min-[900px]:px-12 min-[900px]:py-6 xl:px-16">
          <div className="mx-auto w-full max-w-[390px]">
          <div className="flex flex-col items-center text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[#e9f6ed] text-[#07864a] min-[900px]:h-14 min-[900px]:w-14">
              <Fuel className="h-8 w-8" strokeWidth={2.2} />
            </span>
            <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-[#064c2d] min-[900px]:text-[26px]">Samrudhi KSK</h1>
            <p className="text-[11px] font-semibold text-slate-600">Petrol Pump Management</p>
            <h2 className="mt-4 text-base font-bold text-slate-900 min-[900px]:mt-6 min-[900px]:text-xl">Welcome Back!</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">Sign in to continue</p>
          </div>

          <form onSubmit={submit} className="mt-3 space-y-2 min-[900px]:mt-5 min-[900px]:space-y-3">
            {step === "credentials" ? (
              <label className="relative block">
                <span className="sr-only">Mobile number</span>
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#356951]" />
                <input
                  required
                  inputMode="numeric"
                  autoComplete="tel"
                  pattern="(\+91)?[0-9]{10,12}"
                  maxLength={13}
                  value={phone}
                  onChange={event => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="w-full rounded-md border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 shadow-sm placeholder:text-slate-500 focus:border-[#07864a] focus:outline-none focus:ring-2 focus:ring-[#07864a]/15 min-[900px]:rounded-lg min-[900px]:py-3 min-[900px]:text-sm"
                  placeholder="Mobile number"
                />
              </label>
            ) : (
              <>
                <div className="rounded-md border border-[#b8dcc6] bg-[#eff9f2] px-3 py-2 text-xs text-[#07552f]">
                  <p>OTP sent to <strong>{phone}</strong></p>
                  {otpHint && <p className="mt-0.5 font-semibold">Demo OTP: {otpHint}</p>}
                </div>
                <label className="relative block">
                  <span className="sr-only">6-digit OTP</span>
                  <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#356951]" />
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={otp}
                    onChange={event => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="w-full rounded-md border border-slate-200 bg-white py-2 pl-9 pr-3 text-center text-sm tracking-[0.35em] text-slate-800 shadow-sm placeholder:text-slate-500 focus:border-[#07864a] focus:outline-none focus:ring-2 focus:ring-[#07864a]/15 min-[900px]:rounded-lg min-[900px]:py-3"
                    placeholder="------"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => { setStep("credentials"); setOtp(""); setOtpHint(""); setError(""); }}
                  className="w-full text-center text-[11px] font-semibold text-[#07552f] underline-offset-2 hover:underline"
                >
                  Change mobile number
                </button>
              </>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              {(["owner", "supervisor"] as const).map(item => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={role === item}
                  onClick={() => {
                    setStep("credentials");
                    setOtp("");
                    setOtpHint("");
                    setError("");
                    router.push(`/${item}/login`);
                  }}
                  className={`rounded-md border px-2 py-1.5 text-[11px] font-bold transition-colors min-[900px]:rounded-lg min-[900px]:py-2 min-[900px]:text-xs ${
                    role === item
                      ? "border-[#006b3c] bg-[#006b3c] text-white shadow-sm"
                      : "border-[#73bb91] bg-white text-[#07552f] hover:bg-[#eff9f2]"
                  }`}
                >
                  {item === "owner" ? "Owner Login" : "Supervisor Login"}
                </button>
              ))}
            </div>

            {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            <button disabled={loading} className="w-full rounded-md bg-gradient-to-b from-[#087b44] to-[#00552e] py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 min-[900px]:rounded-lg min-[900px]:py-3 min-[900px]:text-sm">
              {loading ? "Please wait..." : step === "otp" ? "Verify OTP" : "Get OTP"}
            </button>
          </form>
          </div>
        </div>

        <div className="relative h-[104px] overflow-hidden bg-[#07552f] sm:h-[112px] min-[900px]:hidden">
          <Image
            src="/images/petrol-pump.jpg"
            alt="Petrol pump station"
            fill
            priority
            sizes="(max-width: 640px) 100vw, 390px"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#064b2c]/85 via-[#064b2c]/15 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between px-4 pb-3 text-white">
            <div><p className="text-xs font-bold">Reliable service. Every day.</p><p className="text-[10px] text-white/80">Samrudhi KSK · Petrol Pump Management</p></div>
            <Fuel className="h-7 w-7 drop-shadow" />
          </div>
        </div>
      </section>
    </main>
  );
}
