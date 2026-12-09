export function OrganizerLoadError({
  error, retry, label = "Không thể tải dữ liệu",
}: {
  error?: string;
  retry: () => void;
  label?: string;
}) {
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
      <span><strong>{label}.</strong> {error}</span>
      <button type="button" onClick={retry} className="rounded-lg bg-white px-3 py-1.5 font-semibold">
        Thử lại
      </button>
    </div>
  );
}

export function OrganizerPagination({
  skip, nextSkip, previous, next, isLoading,
}: {
  skip: number;
  nextSkip?: number | null;
  previous: () => void;
  next: () => void;
  isLoading: boolean;
}) {
  if (skip === 0 && nextSkip == null) return null;
  return (
    <nav aria-label="Phân trang" className="flex justify-end gap-2">
      <button type="button" disabled={isLoading || skip === 0} onClick={previous}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40">
        Trang trước
      </button>
      <button type="button" disabled={isLoading || nextSkip == null} onClick={next}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40">
        Trang sau
      </button>
    </nav>
  );
}
