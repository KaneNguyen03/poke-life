# Ảnh chụp cho anh Kane: ảnh chia sẻ và phần đầu trang (plan PR 21d)

Chụp ngày 24-12-2026 từ trang đã build của nhánh plan PR 21d (`apps/web/dist/index.html`), bằng Playwright Chromium của chính repository. Các dòng chữ được một đoạn script đọc từ phần đầu trang đó, không gõ lại bằng tay. Hai ảnh này không được commit vào repository.

| Tệp | Nội dung | Kích thước | Byte | sha256 |
| --- | --- | --- | --- | --- |
| `cac-dong-chu-cong-khai.png` | Mọi dòng chữ công khai mà phần đầu trang đặt ra: `og:title`, `og:description`, `<meta name="description">`, `og:image:alt` và `<title>`. Mỗi dòng giữ nguyên như trong phần đầu trang, bên cạnh là thẻ của nó và nơi người đọc gặp nó. `<title>` là tiêu đề trên thẻ trình duyệt, và công cụ tìm kiếm thường lấy nó làm tiêu đề của kết quả. Công cụ tìm kiếm có thể hiện `<meta name="description">` dưới tiêu đề đó, hoặc tự viết một dòng khác. | 1400 × 752 | 97,949 | `4605a2057ff095c5ff6fd42db1b3e3b2479ac71f77df095db290d0e5f137c760` |
| `ban-xem-truoc-mo-phong.png` | Bản xem trước khi dán đường link: ảnh `share.png` của trang đã build, với tiêu đề (`og:title`), dòng mô tả (`og:description`) và tên miền (từ `og:url`) bên dưới. Có một bản nền sáng và một bản nền tối. Đây là bản mô phỏng vẽ bằng HTML, có ghi rõ trên ảnh, không phải ứng dụng thật nào. | 1100 × 614 | 90,598 | `0a9e2f690a9379c93860bc6cbaf93a3b5d3856a78b4e7d9317e0c12eb0b4cacc` |

Nhãn và tiêu đề viết bằng tiếng Việt. Các dòng chữ công khai và tên thẻ giữ nguyên như trong phần đầu trang. Chúng là tiếng Anh vì phần đầu trang chỉ có một bản cho mọi người đọc. Dòng mô tả và chữ thay thế cho ảnh (alt) là cách viết của người dựng.
