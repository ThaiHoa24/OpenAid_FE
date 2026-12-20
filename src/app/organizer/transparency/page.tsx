import { Suspense } from "react";
import OrganizerTransparencyPage from "@/view/organizer/transparency/page";

export default function TransparencyPage() {
  return (
    <Suspense fallback={<p role="status" className="py-16 text-center text-sm">Đang tải minh chứng…</p>}>
      <OrganizerTransparencyPage />
    </Suspense>
  );
}
