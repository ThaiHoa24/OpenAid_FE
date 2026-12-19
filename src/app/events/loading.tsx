export default function LoadingCampaigns() {
  return (
    <div role="status" className="mx-auto w-full max-w-7xl px-6 py-16">
      <span className="sr-only">Đang tải chiến dịch…</span>
      <div className="mb-8 h-9 w-64 animate-pulse rounded-xl bg-slate-200" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div key={key} className="aspect-[3/4] animate-pulse rounded-3xl bg-slate-200" />
        ))}
      </div>
    </div>
  );
}
