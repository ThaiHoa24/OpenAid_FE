import { Suspense } from "react";
import OrganizerTripsPage from "@/view/organizer/trips/page";

export default function TripsPage() {
  return (
    <Suspense fallback={<p role="status" className="py-16 text-center text-sm text-slate-500">Đang tải dữ liệu...</p>}>
      <OrganizerTripsPage />
    </Suspense>
  );
}
