# OpenAid Frontend — Nền Tảng Điều Phối Cứu Trợ Hiện Vật, Tình Nguyện & Trợ Lý AI Minh Bạch

OpenAid là nền tảng quản trị và điều phối chuỗi cung ứng cứu trợ hiện vật kết hợp vận hành đội ngũ tình nguyện viên thực địa và **trợ lý ảo OpenAid AI**. Hệ thống giải quyết bài toán cốt lõi về **tính minh bạch và liên kết khép kín** trong hoạt động từ thiện: từ lúc phát động chiến dịch, nhà hảo tâm cam kết gửi hiện vật, tiếp nhận nhập kho, đóng gói lô hàng, điều phối chuyến xe, phân công đội ngũ tình nguyện viên đến khi bàn giao tận tay đồng bào và tra cứu theo dõi bằng **Mã Vận Đơn (Tracking ID)** độc bản hoặc hỏi trực tiếp trợ lý AI.

Ứng dụng Frontend được xây dựng trên **Next.js 16 (App Router)**, **React 19**, **TypeScript 5** và **Tailwind CSS 4**, tích hợp trực tiếp với **OpenAid Backend API (`OpenAid_BE`)** thông qua `Axios` client + JWT Bearer Authentication.

> **Đề tài:** Đồ án Tốt nghiệp Capstone 1 (CMU-SE 450) – Viện Đào tạo Quốc tế, Đại học Duy Tân
>
> **Nhóm:** C1SE.102 | **GVHD:** ThS. Võ Đình Hiệu

---

## Công Nghệ Sử Dụng

| Thành phần | Công nghệ & Phiên bản | Ghi chú |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router) | Tách biệt route shell `src/app/` và UI `src/view/` |
| **Giao diện & Logic** | React 19, TypeScript 5 | Client Components tương tác cao, kiểm tra kiểu `strict` |
| **Kết nối API & Bảo mật** | Axios (`axiosClient`), JWT Bearer | Tự động đính kèm Access Token, unwrap response envelope (`res.data.data`), hỗ trợ `AbortSignal`, tự xóa token khi gặp `401` |
| **Trợ lý AI Chatbot** | `useChatbot`, `aiService`, `/chatbot` | Giao diện phản hồi tối giản trực tiếp trên nền hội thoại, bộ render Markdown an toàn chống XSS, đồng bộ lịch sử chat theo User (PostgreSQL) & chế độ khách (`sessionStorage`) |
| **Data Fetching & State Hooks** | `useOrganizerQuery`, `useAdminList`, `useResourceQuery` | Hook quản lý phân trang, lọc, trạng thái tải & đồng bộ dữ liệu cho Organizer và Admin workspace |
| **Styling & Hiệu ứng** | Tailwind CSS 4, Lenis | Bảng màu Forest Green (`#1F4D36`) & Amber (`#F28C1B`), cuộn mượt |
| **Hệ thống Icon** | Lucide React (`lucide-react`) | Bộ biểu tượng vector nhất quán |
| **Đa ngôn ngữ (i18n)** | `LanguageProvider` (`vi` / `en`) | Hỗ trợ chuyển đổi Tiếng Việt & Tiếng Anh |
| **Kiểm toán & Cân đối** | `verifyInventoryEquation` (`src/utils/`) | Xác minh phương trình bảo toàn kho vật tư (`NFR05`) trên giao diện |

---

## Kiến Trúc Phân Quyền & Các Vai Trò (RBAC 2 Tầng)

Hệ thống đồng bộ mô hình phân quyền 2 tầng với Backend:

```text
TẦNG HỆ THỐNG (SystemRole)
├── ADMIN : Quản trị viên nền tảng (/admin/*)
└── USER  : Người dùng thông thường
            ├── TẦNG TỔ CHỨC (OrganizationRole)
            │   ├── ORGANIZER : Ban tổ chức cứu trợ (/organizer/*)
            │   └── MEMBER    : Thành viên tổ chức
            └── PERSONA CÁ NHÂN (User)
                ├── Nhà hảo tâm (/donate/*, /my/donations)
                └── Tình nguyện viên (/volunteer/apply/*, /my/activities)
```

* **Quản Trị Viên (`ADMIN`)**: Xem tổng quan sàn (`/admin/dashboard`), duyệt hồ sơ thành lập tổ chức (`APPROVED` / `REJECTED` / `SUSPENDED`), quản lý phân trang & khóa/mở khóa tài khoản user, kiểm duyệt và xuất báo cáo toàn bộ chiến dịch, giám sát audit logs.
* **Ban Tổ Chức (`ORGANIZER`)**: Quản lý hồ sơ tổ chức & thành viên; tạo/phát động/đóng chiến dịch; tiếp nhận hiện vật (`RECEIVED` / `REJECTED`); theo dõi sổ cái kho bãi (`NFR05`); đóng gói lô hàng (`DRAFT` → `READY` → đối soát `reconcile`); lập & điều phối chuyến xe (`SCHEDULED` → `PREPARING` → `IN_TRANSIT` → `COMPLETED`) kèm bàn giao hàng loạt/nguyên tử; duyệt đơn TNV & thẩm định ảnh bằng chứng công khai.
* **Người Dùng (`USER`)**: Khám phá chiến dịch, ứng tuyển TNV, cam kết quyên góp hiện vật kèm ảnh kiện hàng, nhận Tracking ID, hủy cam kết `PENDING`, xem lịch trình chuyến xe được phân công, Check-in thực địa và **đồng bộ lịch sử trò chuyện với OpenAid AI trên nhiều thiết bị**.
* **Khách (Guest)**: Xem chiến dịch công khai, tra cứu mã `Tracking ID` và trò chuyện với OpenAid AI (lưu tạm theo phiên trình duyệt).

---

## Tài khoản demo cho nhóm kiểm thử

Mở `/login` trên bản OpenAid kết nối với cơ sở dữ liệu demo Aiven. Chọn tài khoản theo chức năng cần thử. Sau khi đăng nhập bằng tài khoản Organizer, mở `/organizer/dashboard`.

| Vai trò | Email đăng nhập | Mật khẩu | Tổ chức hoặc chức năng kiểm thử |
| --- | --- | --- | --- |
| Admin | `admin@openaid.demo` | `123456` | Duyệt hồ sơ tại `/admin/organizations` và chiến dịch tại `/admin/events` |
| Organizer | `organizer@openaid.demo` | `123456` | Hội Cứu Trợ & Bác Ái OpenAid Đà Nẵng · Đã duyệt |
| Organizer | `defense.01@openaid.example.invalid` | `123456` | Bếp ấm ven sông · Đã duyệt |
| Organizer | `defense.02@openaid.example.invalid` | `123456` | Cầu nối tri thức · Đã duyệt |
| Organizer | `defense.03@openaid.example.invalid` | `123456` | Nhóm Đồng hành vùng núi · Đã duyệt |
| Organizer | `defense.04@openaid.example.invalid` | `123456` | Mái nhà sau bão · Chờ duyệt |
| User | `user@openaid.demo` | `123456` | Xem lịch sử quyên góp tại `/my/donations` và thử vai trò trưởng đoàn |
| Volunteer B | `volunteer.b@openaid.demo` | `123456` | Xem trạng thái đăng ký tình nguyện tại `/my/activities` |

Bảng ghi trạng thái tổ chức lúc tạo dữ liệu. Nếu nhóm đã duyệt **Mái nhà sau bão**, trạng thái trên hệ thống sẽ thay đổi. Bốn tài khoản `defense.*` đã được cấp mật khẩu trên Aiven sau khi nạp dữ liệu demo. Chạy riêng `prisma/seed.mjs` của backend sẽ không tạo bốn tài khoản này.

> **Chỉ dùng cho môi trường demo.** Bất kỳ ai đọc được README đều biết mật khẩu, kể cả mật khẩu Admin. Hãy đổi mật khẩu hoặc vô hiệu hóa các tài khoản này trước khi mở hệ thống cho người dùng thật.

---

## Bản Đồ Điều Hướng (30 Routes)

Các route trong `src/app/` re-export giao diện từ `src/view/` (riêng `/chatbot` mount trực tiếp `ChatLayout`).

### 1. Trang Công Khai, AI Chatbot & Xác Thực (12 routes)
| Đường dẫn | Nguồn Giao Diện | Chức năng chính |
| :--- | :--- | :--- |
| `/` | `src/view/page.tsx` | Trang chủ: Hero slideshow, tính năng, chiến dịch nổi bật, quy trình |
| `/about` | `src/view/about/page.tsx` | Giới thiệu sứ mệnh nền tảng OpenAid |
| `/how-it-works` | `src/view/how-it-works/page.tsx` | Quy trình vận hành & minh bạch chuỗi cung ứng cứu trợ |
| `/events` | `src/view/events/page.tsx` | Khám phá, tìm kiếm và lọc chiến dịch cứu trợ (tải khu vực động từ API) |
| `/events/[id]` | `src/view/events/[id]/page.tsx` | Chi tiết chiến dịch: Tiến độ hiện vật, chỉ tiêu TNV, chuyến xe, minh bạch |
| `/track` | `src/view/track/page.tsx` | Cổng tra cứu Mã Vận Đơn tập trung |
| `/track/[trackingId]` | `src/view/track/[trackingId]/page.tsx` | Hành trình chi tiết công khai: Quyên góp, lô hàng, chuyến xe, điểm phát, ảnh thực địa |
| `/chatbot` | `src/app/chatbot/page.tsx` | **Trợ lý AI OpenAid**: hỏi đáp chiến dịch, vị trí TNV, tra cứu `trackingId`, hiển thị Markdown chuẩn & thẻ chiến dịch kèm ảnh thật, quản lý & đồng bộ lịch sử hội thoại theo tài khoản |
| `/login` | `src/view/(auth)/login/page.tsx` | Đăng nhập JWT & đăng nhập demo |
| `/register` | `src/view/(auth)/register/page.tsx` | Đăng ký tài khoản kèm OTP email & đăng ký tổ chức |
| `/forgot-password` | `src/view/(auth)/forgot-password/page.tsx` | Khôi phục mật khẩu qua OTP email (3 bước) |
| `/profile` | `src/view/profile/page.tsx` | Cập nhật hồ sơ cá nhân, tải ảnh đại diện & đăng ký tổ chức mới |

### 2. Khu Vực Người Dùng Cá Nhân (4 routes)
| Đường dẫn | Nguồn Giao Diện | Chức năng chính |
| :--- | :--- | :--- |
| `/donate/[eventId]` | `src/view/donate/[eventId]/page.tsx` | Cam kết quyên góp hiện vật, tải ảnh kiện hàng, nhận Tracking ID |
| `/volunteer/apply/[eventId]` | `src/view/volunteer/apply/[eventId]/page.tsx` | Nộp đơn ứng tuyển TNV chi tiết |
| `/my/activities` | `src/view/my/activities/page.tsx` | Theo dõi đơn TNV, chuyến xe được phân công, Check-in/out |
| `/my/donations` | `src/view/my/donations/page.tsx` | Theo dõi lịch sử quyên góp, sao chép Tracking ID, hủy đơn `PENDING` |

### 3. Khu Vực Ban Tổ Chức — Organizer (10 routes)
| Đường dẫn | Nguồn Giao Diện | Chức năng chính |
| :--- | :--- | :--- |
| `/organizer/dashboard` | `src/view/organizer/dashboard/page.tsx` | Trung tâm điều hành, Action Center, tiến độ nhu yếu phẩm & xuất báo cáo |
| `/organizer/organization` | `src/view/organizer/organization/page.tsx` | Quản lý hồ sơ tổ chức & danh sách thành viên |
| `/organizer/events` | `src/view/organizer/events/page.tsx` | Tạo mới & quản lý danh sách chiến dịch theo danh mục (`category`) |
| `/organizer/events/[id]` | `src/view/organizer/events/[id]/page.tsx` | Workspace quản lý chi tiết chiến dịch: duyệt TNV, xem quyên góp, chỉnh sửa nhu cầu/điểm phát |
| `/organizer/donations` | `src/view/organizer/donations/page.tsx` | Tiếp nhận hiện vật vào kho (`RECEIVED`) hoặc từ chối (`REJECTED`) |
| `/organizer/inventory` | `src/view/organizer/inventory/page.tsx` | Sổ cái kho bãi & kiểm tra phương trình bảo toàn `NFR05` |
| `/organizer/batches` | `src/view/organizer/batches/page.tsx` | Đóng gói lô hàng (`Batch`), chuyển `READY` và đối soát sau chuyến đi |
| `/organizer/trips` | `src/view/organizer/trips/page.tsx` | Lập chuyến xe, phân công Trưởng đoàn & TNV, bàn giao **Atomic / Bulk** kèm ảnh minh chứng |
| `/organizer/volunteers` | `src/view/organizer/volunteers/page.tsx` | Duyệt/từ chối đơn ứng tuyển TNV & theo dõi điểm danh |
| `/organizer/transparency` | `src/view/organizer/transparency/page.tsx` | Kiểm duyệt ảnh bằng chứng công khai & xem nhật ký minh bạch sự kiện |

### 4. Khu Vực Quản Trị Hệ Thống — Admin (4 routes)
| Đường dẫn | Nguồn Giao Diện | Chức năng chính |
| :--- | :--- | :--- |
| `/admin/dashboard` | `src/view/admin/dashboard/page.tsx` | Thống kê toàn sàn (`/api/admin/summary`), duyệt nhanh tổ chức & Live Audit Trail |
| `/admin/organizations` | `src/view/admin/organizations/page.tsx` | Thẩm định hồ sơ tổ chức (`PENDING` → `APPROVED` / `REJECTED` / `SUSPENDED`) có lọc & phân trang |
| `/admin/users` | `src/view/admin/users/page.tsx` | Quản lý người dùng có phân trang/lọc (`useAdminList`), tổ chức trực thuộc, khóa/mở khóa tài khoản |
| `/admin/events` | `src/view/admin/events/page.tsx` | Giám sát, kiểm duyệt & xuất báo cáo toàn bộ chiến dịch (CSV/Excel/PDF) |

---

## Cài Đặt & Khởi Chạy Ứng Dụng

### 1. Yêu Cầu Môi Trường
* **Node.js**: `20.9.0` trở lên (khuyến nghị Node 22 LTS).
* **Backend Server**: `OpenAid_BE` đang chạy tại `http://localhost:3001` (đã cấu hình `GEMINI_API_KEY` trong `OpenAid_BE/.env` nếu sử dụng Chatbot AI).

### 2. Cấu Hình Biến Môi Trường (`.env.local`)
Tạo file `.env.local` tại thư mục gốc `OpenAid_FE/`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

### 3. Cài Đặt & Chạy

```bash
# Cài đặt dependencies
npm ci

# Chạy chế độ phát triển
npm run dev
```

Mở trình duyệt tại **[http://localhost:3000](http://localhost:3000)** (hoặc vào thẳng **[http://localhost:3000/chatbot](http://localhost:3000/chatbot)** để dùng Trợ lý AI).

### 4. Build & Kiểm Tra

```bash
# Kiểm tra TypeScript
npx tsc --noEmit

# Kiểm tra lint
npm run lint

# Build bản Production
npm run build

# Chạy bản Production
npm run start
```

---

## Cấu Trúc Thư Mục

```text
OpenAid_FE/
├── public/                        # Static assets & SVG icons
├── src/
│   ├── app/                       # Next.js 16 App Router (30 routes, gồm /chatbot)
│   ├── view/                      # Giao diện, state & logic của các trang nghiệp vụ
│   │   ├── (auth)/                # /login, /register, /forgot-password
│   │   ├── about/                 # /about
│   │   ├── admin/                 # /admin/*
│   │   ├── donate/[eventId]/      # /donate/[eventId]
│   │   ├── events/                # /events, /events/[id]
│   │   ├── how-it-works/          # /how-it-works
│   │   ├── my/                    # /my/activities, /my/donations
│   │   ├── organizer/             # /organizer/*
│   │   ├── profile/               # /profile
│   │   ├── track/                 # /track, /track/[trackingId]
│   │   └── volunteer/apply/[eventId]/ # /volunteer/apply/[eventId]
│   ├── components/
│   │   ├── animation/             # SmoothScroll (Lenis)
│   │   ├── auth/                  # RoleGuard
│   │   ├── chatbot/               # ChatLayout, ChatSidebar, ChatHeader, ChatWelcome, ChatMessageList,
│   │   │                          # ChatMessage (safe Markdown), CampaignRecommendationCard, ChatComposer,
│   │   │                          # ChatTypingIndicator, FloatingChatButton, SuggestedPromptCard, OpenAidAIIcon
│   │   ├── layout/                # AppShell (gắn FloatingChatButton toàn trang)
│   │   ├── sections/              # Header, Footer, Hero, FeaturedEvents, StatsBar...
│   │   └── ui/                    # Badge, Button, ConfirmModal, ProgressBar, StatusBadge, ToastProvider
│   ├── constants/                 # Hằng số giao diện, style badges & gợi ý prompt chatbot
│   ├── hooks/                     # useAuth, useChatbot, useFloatingChatButton, useOrganizerQuery,
│   │                              # useAdminList, useResourceQuery, useTranslation
│   ├── i18n/                      # Từ điển đa ngôn ngữ (vi.ts, types.ts)
│   ├── lib/
│   │   ├── api/                   # axiosClient, tokenStorage
│   │   └── constants/             # Hằng số khu vực, bộ lọc, support categories
│   ├── providers/                 # LanguageProvider
│   ├── services/                  # Tầng gọi REST API (admin, ai, auth, batch, dashboard, donation,
│   │                              # event, inventory, organization, transparency, trip, upload, volunteer)
│   ├── styles/                    # globals.css & CSS Modules
│   ├── types/                     # TypeScript Models & Interfaces (index.ts, chatbot.ts)
│   └── utils/                     # Formatters, calculatePercentage, verifyInventoryEquation
├── next.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## Các Cập Nhật Gần Đây

### v2.3 — Tái Thiết Kế Giao Diện Phản Hồi AI, Admin & Organizer Workspace
| Phân loại | Thay đổi |
| --- | --- |
| **AI Response UI Redesign** | Gỡ khung trắng nặng bọc toàn bộ câu trả lời AI — hiển thị chữ trực tiếp trên nền hội thoại (`#F8FBF8`, bề rộng tối đa `820px`), tỷ lệ typography thoáng (`15–15.5px`, `leading-[1.7]`, heading `18–19px` semibold), tinh gọn `CampaignRecommendationCard` với thumbnail `112px`. |
| **Safe Markdown Renderer** | Hỗ trợ đầy đủ Headings (`#`–`####`), Bold/Italic, Ordered/Unordered & Nested lists (đánh số tăng dần chuẩn), Tables responsive cuộn ngang, Inline code, Code blocks (kèm nút Sao chép), Horizontal dividers (`---`) và lọc URL chống XSS (không `dangerouslySetInnerHTML`). |
| **Admin & Organizer Query Hooks** | Bổ sung `useAdminList`, `useOrganizerQuery`, `useResourceQuery` kết nối các API phân trang và workspace tối ưu của Backend cho `/admin/*` và `/organizer/*`. |

### v2.2 — Tích Hợp Trợ Lý AI OpenAid (`/chatbot`)
| Phân loại | Thay đổi |
| --- | --- |
| **Giao diện Chatbot & Đồng bộ lịch sử** | Trang `/chatbot` hoàn chỉnh + nút `FloatingChatButton` kéo thả toàn trang; `useChatbot` đồng bộ lịch sử theo tài khoản User (PostgreSQL) và lưu tạm `sessionStorage` cho khách; hỗ trợ Stop (`AbortSignal`), Regenerate, Like/Dislike, đổi tên & xóa hội thoại. |
| **Thẻ chiến dịch kèm ảnh thật** | Hiển thị `CampaignRecommendationCard` kèm ảnh thật từ API, số slot TNV còn trống và link Đăng ký / Quyên góp / Chi tiết trực tiếp. |
