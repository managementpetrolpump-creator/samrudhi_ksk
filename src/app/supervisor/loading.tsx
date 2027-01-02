export default function SupervisorLoading() {
  return (
    <div className="min-h-screen bg-[var(--page)] p-5 md:p-8">
      <div className="mx-auto max-w-[1400px] animate-pulse">
        <div className="h-[190px] rounded-2xl bg-slate-200" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0,1,2,3].map((item)=><div key={item} className="h-28 rounded-xl bg-slate-200" />)}
        </div>
      </div>
    </div>
  );
}
