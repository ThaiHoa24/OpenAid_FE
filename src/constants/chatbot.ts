import type {
  CampaignRecommendation,
  ChatConversation,
  ChatTimeGroup,
  SuggestedPrompt,
} from "@/types/chatbot";

export const CHATBOT_BRAND = {
  name: "OpenAid AI",
  subtitle: "Trợ lý tình nguyện thông minh",
  welcomeTitle: "Xin chào, tôi có thể giúp gì cho bạn?",
  welcomeSubtitle:
    "Cùng OpenAid kết nối yêu thương và tạo nên những thay đổi tích cực.",
  composerPlaceholder:
    "Hỏi OpenAid AI về chiến dịch, quyên góp hoặc tình nguyện...",
  disclaimer:
    "OpenAid AI có thể cung cấp thông tin chưa chính xác. Vui lòng kiểm tra thông tin quan trọng trước khi thực hiện.",
  floatingTooltip: "Trò chuyện với OpenAid AI",
} as const;

export const CHAT_TIME_GROUP_LABELS: Record<ChatTimeGroup, string> = {
  today: "Hôm nay",
  yesterday: "Hôm qua",
  last7Days: "7 ngày trước",
  older: "Trước đây",
};

export const CHAT_TIME_GROUP_ORDER: ChatTimeGroup[] = [
  "today",
  "yesterday",
  "last7Days",
  "older",
];

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    id: "find-campaign",
    title: "Tìm chiến dịch",
    description: "Khám phá những chiến dịch cứu trợ và hoạt động đang diễn ra.",
    prompt: "Có những chiến dịch tình nguyện nào đang diễn ra tại Đà Nẵng?",
    icon: "MapPin",
  },
  {
    id: "donate-items",
    title: "Quyên góp hiện vật",
    description: "Tìm hiểu cách đóng góp và hỗ trợ cộng đồng.",
    prompt: "Tôi có thể quyên góp những loại hiện vật nào?",
    icon: "HeartHandshake",
  },
  {
    id: "join-volunteer",
    title: "Tham gia tình nguyện",
    description: "Tìm kiếm cơ hội tình nguyện phù hợp với bạn.",
    prompt: "Làm thế nào để đăng ký tham gia tình nguyện?",
    icon: "Users",
  },
  {
    id: "track-contribution",
    title: "Theo dõi đóng góp",
    description: "Tìm hiểu hành trình hiện vật và lô hàng cứu trợ.",
    prompt: "Làm thế nào để theo dõi hiện vật tôi đã quyên góp?",
    icon: "PackageCheck",
  },
];

export const SAMPLE_CAMPAIGNS: CampaignRecommendation[] = [
  {
    id: "sample-dn-01",
    title: "Hỗ trợ nhu yếu phẩm vùng ngập lụt Hòa Vang",
    location: "Huyện Hòa Vang, TP. Đà Nẵng",
    dateRange: "20/11/2026 – 10/12/2026",
    status: "Cần hỗ trợ gấp",
    category: "Cứu trợ khẩn cấp",
    summary:
      "Tiếp nhận lương thực khô, nước sạch và áo ấm đóng gói theo lô hàng minh bạch.",
    href: "/events",
    accentVariant: "amber",
    isSampleData: true,
  },
  {
    id: "sample-dn-02",
    title: "Áo ấm & Dụng cụ học tập cho trẻ em Sơn Trà",
    location: "Quận Sơn Trà, TP. Đà Nẵng",
    dateRange: "15/11/2026 – 25/12/2026",
    status: "Đang diễn ra",
    category: "Giáo dục & Trẻ em",
    summary:
      "Kết nối tình nguyện viên phân loại sách vở, balo và đồng phục mùa đông.",
    href: "/events",
    accentVariant: "forest",
    isSampleData: true,
  },
  {
    id: "sample-dn-03",
    title: "Bếp ăn 0 đồng cuối tuần tại Bệnh viện Đà Nẵng",
    location: "Quận Hải Châu, TP. Đà Nẵng",
    dateRange: "01/12/2026 – 31/12/2026",
    status: "Sắp diễn ra",
    category: "An sinh cộng đồng",
    summary:
      "Tuyển 25 tình nguyện viên phụ bếp và trao suất ăn dinh dưỡng mỗi sáng Thứ Bảy.",
    href: "/events",
    accentVariant: "mint",
    isSampleData: true,
  },
];

export const INITIAL_MOCK_CONVERSATIONS: ChatConversation[] = [
  {
    id: "conv-danang-campaigns",
    title: "Chiến dịch tình nguyện tại Đà Nẵng",
    timeGroup: "today",
    updatedAt: "10:25",
    messages: [
      {
        id: "msg-dn-1",
        role: "user",
        content: "Có những chiến dịch tình nguyện nào đang diễn ra tại Đà Nẵng?",
        createdAt: "10:24",
        status: "sent",
      },
      {
        id: "msg-dn-2",
        role: "assistant",
        content: `### Các chiến dịch nổi bật tại Đà Nẵng

Dưới đây là một số chiến dịch minh họa để bạn tham khảo quy trình tham gia và đóng góp hiện vật trên OpenAid:

- **Cứu trợ khẩn cấp:** Ưu tiên thực phẩm khô, nước uống đóng chai, đèn pin và túi sơ cứu.
- **Giáo dục & Trẻ em:** Tiếp nhận sách giáo khoa, vở trắng và áo khoác mùa đông còn mới.
- **Tình nguyện tại điểm tập kết:** Hỗ trợ phân loại, dán mã lô hàng (Batch) và bốc xếp lên chuyến xe.

Bạn có thể xem danh sách đầy đủ tại trang [Chiến dịch OpenAid](/events) để lọc theo địa điểm và nhu cầu thực tế.`,
        createdAt: "10:25",
        status: "sent",
        feedback: null,
        campaigns: SAMPLE_CAMPAIGNS.slice(0, 2),
      },
    ],
  },
  {
    id: "conv-donate-guide",
    title: "Hướng dẫn quyên góp hiện vật",
    timeGroup: "today",
    updatedAt: "08:40",
    messages: [
      {
        id: "msg-dg-1",
        role: "user",
        content: "Tôi có thể quyên góp những loại hiện vật nào?",
        createdAt: "08:39",
        status: "sent",
      },
      {
        id: "msg-dg-2",
        role: "assistant",
        content: `### Danh mục hiện vật được khuyến nghị

OpenAid tập trung vào **quyên góp hiện vật minh bạch**, giúp từng món quà đến đúng người cần theo từng lô hàng (Batch):

| Nhóm hiện vật | Ví dụ cụ thể | Yêu cầu bảo quản |
| --- | --- | --- |
| Lương thực thiết yếu | Gạo, mì gói, sữa hộp, nước đóng chai | Còn hạn sử dụng tối thiểu 3 tháng |
| Quần áo & Chăn màn | Áo ấm, chăn bông, áo mưa | Đã giặt sạch, phân loại theo độ tuổi |
| Y tế cơ bản | Băng gạc, nước muối sinh lý, dầu gió | Nguyên tem, chưa mở nắp |
| Học tập | Vở trắng, bút, cặp sách | Sạch sẽ, sử dụng tốt |

**Quy trình 3 bước:**
1. Chọn một chiến dịch phù hợp tại [Danh sách chiến dịch](/events).
2. Khai báo số lượng hiện vật dự kiến quyên góp.
3. Gửi hàng tại điểm tập kết và nhận **Mã tra cứu** để theo dõi hành trình.`,
        createdAt: "08:40",
        status: "sent",
        feedback: "like",
      },
    ],
  },
  {
    id: "conv-volunteer-register",
    title: "Đăng ký tham gia tình nguyện",
    timeGroup: "yesterday",
    updatedAt: "Hôm qua",
    messages: [
      {
        id: "msg-vr-1",
        role: "user",
        content: "Làm thế nào để đăng ký tham gia tình nguyện?",
        createdAt: "16:10",
        status: "sent",
      },
      {
        id: "msg-vr-2",
        role: "assistant",
        content: `### Hướng dẫn đăng ký tình nguyện viên

Để trở thành tình nguyện viên trong các chiến dịch trên OpenAid, bạn chỉ cần thực hiện các bước sau:

1. **Đăng nhập tài khoản OpenAid** để hồ sơ tình nguyện của bạn được lưu lại tự động.
2. Truy cập mục [Chiến dịch](/events) và chọn hoạt động phù hợp với lịch trình của bạn.
3. Nhấn **Đăng ký tình nguyện**, điền kỹ năng hỗ trợ (vận chuyển, phân loại kho, y tế, truyền thông...) và khung giờ có thể tham gia.
4. Theo dõi trạng thái duyệt đơn trong mục [Hoạt động của tôi](/my/activities).

*Mẹo nhỏ:* Khi tham gia điều phối kho hoặc đi thực địa, bạn sẽ được Ban Tổ Chức cung cấp hướng dẫn an toàn trước khi xuất phát.`,
        createdAt: "16:11",
        status: "sent",
        feedback: null,
      },
    ],
  },
  {
    id: "conv-track-batch",
    title: "Tra cứu hành trình lô hàng",
    timeGroup: "last7Days",
    updatedAt: "4 ngày trước",
    messages: [
      {
        id: "msg-tb-1",
        role: "user",
        content: "Làm thế nào để theo dõi hiện vật tôi đã quyên góp?",
        createdAt: "14:20",
        status: "sent",
      },
      {
        id: "msg-tb-2",
        role: "assistant",
        content: `### Cách tra cứu hành trình hiện vật minh bạch

Mỗi đóng góp hiện vật trên OpenAid đều được gắn mã theo dõi và liên kết trực tiếp với **Lô hàng (Batch)** cũng như **Chuyến xe phân phối**:

- **Bước 1:** Mở trang [Tra cứu minh bạch](/track).
- **Bước 2:** Nhập mã vận đơn / mã đóng góp được cấp sau khi Ban Tổ Chức xác nhận tiếp nhận.
- **Bước 3:** Xem toàn bộ mốc thời gian: *Tiếp nhận tại kho → Đóng gói Batch → Lên chuyến xe → Đã trao tận tay kèm ảnh đối soát*.

Nếu bạn đã đăng nhập, bạn cũng có thể xem nhanh tất cả đóng góp tại [Quyên góp của tôi](/my/donations).`,
        createdAt: "14:21",
        status: "sent",
        feedback: null,
      },
    ],
  },
  {
    id: "conv-about-openaid",
    title: "Tìm hiểu về OpenAid",
    timeGroup: "older",
    updatedAt: "2 tuần trước",
    messages: [
      {
        id: "msg-ao-1",
        role: "user",
        content: "OpenAid hoạt động như thế nào?",
        createdAt: "09:00",
        status: "sent",
      },
      {
        id: "msg-ao-2",
        role: "assistant",
        content: `### Giới thiệu về nền tảng OpenAid

**OpenAid** là nền tảng số điều phối cứu trợ hiện vật và tình nguyện viên minh bạch, kết nối 3 nhóm cộng đồng chính:

- **Nhà hảo tâm:** Quyên góp đúng nhu yếu phẩm đang thiếu và theo dõi hành trình lô hàng đến tận điểm trao.
- **Tình nguyện viên:** Đăng ký tham gia trực tiếp vào khâu tiếp nhận, phân loại và trao quà.
- **Tổ chức từ thiện (Organizer):** Quản lý chiến dịch, tồn kho, đóng gói Batch và công khai bằng chứng phân phối.

Bạn có thể tìm hiểu chi tiết hơn tại trang [Cách thức hoạt động](/how-it-works) hoặc [Về OpenAid](/about).`,
        createdAt: "09:01",
        status: "sent",
        feedback: null,
      },
    ],
  },
];

export interface MockAIResponsePayload {
  content: string;
  campaigns?: CampaignRecommendation[];
  shouldFail?: boolean;
}

export function buildMockAIResponse(userInput: string): MockAIResponsePayload {
  const normalized = userInput.toLowerCase().trim();

  if (
    normalized.includes("lỗi") ||
    normalized.includes("error") ||
    normalized.includes("thất bại")
  ) {
    return {
      content: "",
      shouldFail: true,
    };
  }

  if (
    normalized.includes("đà nẵng") ||
    normalized.includes("chiến dịch") ||
    normalized.includes("cứu trợ")
  ) {
    return {
      content: `### Gợi ý chiến dịch phù hợp

Dưới đây là một số chiến dịch minh họa đang được quan tâm tại khu vực Đà Nẵng. Bạn có thể tham khảo thông tin tổng quan hoặc chuyển sang trang [Danh sách chiến dịch](/events) để xem dữ liệu mới nhất:

- **Hỗ trợ khẩn cấp:** Tập trung nhu yếu phẩm thiết yếu và áo ấm cho hộ gia đình chịu ảnh hưởng mưa lũ.
- **Hoạt động cộng đồng:** Phù hợp cho tình nguyện viên có thể tham gia cuối tuần.

Bạn muốn mình hỗ trợ thêm về **cách đăng ký tình nguyện** hay **danh mục hiện vật đang cần** không?`,
      campaigns: SAMPLE_CAMPAIGNS,
    };
  }

  if (
    normalized.includes("quyên góp") ||
    normalized.includes("hiện vật") ||
    normalized.includes("đóng góp")
  ) {
    return {
      content: `### Hướng dẫn quyên góp hiện vật trên OpenAid

Bạn có thể đóng góp các nhóm hiện vật thiết thực tùy theo nhu cầu từng chiến dịch:

| Nhóm hiện vật | Gợi ý đóng góp | Lưu ý kiểm tra |
| --- | --- | --- |
| Thực phẩm khô | Gạo, mì ăn liền, lương khô, sữa | Còn hạn sử dụng rõ ràng |
| Quần áo & Sinh hoạt | Áo ấm, chăn mền, đèn pin, áo mưa | Sạch sẽ, gấp gọn theo túi |
| Y tế & Vệ sinh | Băng cá nhân, cồn sát khuẩn, khẩu trang | Còn nguyên bao bì |

**Cách thực hiện nhanh:**
1. Chọn chiến dịch bạn muốn đồng hành tại [Chiến dịch](/events).
2. Kiểm tra danh mục nhu yếu phẩm đang còn thiếu để tránh dư thừa.
3. Gửi đăng ký quyên góp và mang đến điểm tập kết gần nhất.`,
    };
  }

  if (
    normalized.includes("tình nguyện") ||
    normalized.includes("đăng ký") ||
    normalized.includes("tham gia")
  ) {
    return {
      content: `### Cách đăng ký tham gia tình nguyện

OpenAid giúp bạn tham gia tình nguyện minh bạch và chủ động theo lịch cá nhân:

1. **Chọn chiến dịch:** Duyệt các hoạt động đang tuyển tình nguyện viên tại [Chiến dịch](/events).
2. **Điền thông tin đăng ký:** Chọn vai trò phù hợp như *Phân loại kho, Điều phối vận chuyển, Hỗ trợ hiện trường*.
3. **Chờ xác nhận:** Ban Tổ Chức sẽ duyệt đơn và gửi lịch tập trung chi tiết trong mục [Hoạt động của tôi](/my/activities).

Nếu bạn muốn, hãy cho mình biết **khu vực** và **thời gian rảnh** để mình gợi ý hoạt động phù hợp hơn.`,
    };
  }

  if (
    normalized.includes("theo dõi") ||
    normalized.includes("tra cứu") ||
    normalized.includes("lô hàng") ||
    normalized.includes("batch") ||
    normalized.includes("hành trình")
  ) {
    return {
      content: `### Theo dõi hành trình hiện vật & Lô hàng (Batch)

Mọi hiện vật sau khi được Ban Tổ Chức tiếp nhận sẽ đi qua 4 trạng thái minh bạch:

1. **Đã tiếp nhận (Received):** Xác nhận số lượng và tình trạng tại kho tập kết.
2. **Đóng gói Lô hàng (In Batch):** Ghép vào lô hàng cứu trợ có mã định danh riêng.
3. **Đang vận chuyển (In Transit):** Gắn với chuyến xe phân phối và lịch trình di chuyển.
4. **Đã phân phối (Distributed):** Cập nhật hình ảnh bằng chứng bàn giao tại điểm trao.

Bạn có thể nhập mã đóng góp ngay tại trang [Tra cứu minh bạch](/track) hoặc xem lịch sử cá nhân ở [Quyên góp của tôi](/my/donations).`,
    };
  }

  return {
    content: `Cảm ơn bạn đã đặt câu hỏi cho **OpenAid AI**! Hiện tại đây là giao diện mô phỏng hội thoại (mock UI) để trải nghiệm luồng trợ lý tình nguyện thông minh.

Mình có thể hỗ trợ bạn khám phá nhanh các chủ đề sau:
- **Tìm chiến dịch cứu trợ** đang mở tại địa phương ([Xem chiến dịch](/events)).
- **Quyên góp hiện vật** đúng nhu cầu và chuẩn đóng gói.
- **Đăng ký tình nguyện viên** và theo dõi lịch hoạt động ([Hoạt động của tôi](/my/activities)).
- **Tra cứu hành trình lô hàng (Batch)** minh bạch ([Tra cứu ngay](/track)).

Hãy thử hỏi chi tiết hơn về một trong các chủ đề trên nhé!`,
  };
}
