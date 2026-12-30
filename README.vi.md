# Web Demo

[English](README.md) · [Kịch bản JSON](docs/scenarios.md) · [Đóng góp](CONTRIBUTING.md) · [MIT](LICENSE)

Tạo video giới thiệu website từ một đường dẫn. Bạn có thể chỉnh chú thích, màu nhấn và thời lượng từng cảnh trước khi xuất MP4. Web Demo chạy trên máy của bạn bằng giao diện đồ họa, dòng lệnh hoặc skill Codex.

![Giao diện Web Demo với bảng điều khiển và danh sách cảnh](docs/studio-vi.png)

## Tạo video đầu tiên

Cài [Node.js](https://nodejs.org/) 20 trở lên kèm npm và Chrome hoặc Edge. Giải nén mã nguồn, mở thư mục `web-demo` và chọn cách khởi động. Lần đầu cần Internet để tải thư viện, gồm FFmpeg và FFprobe.

- **Windows** — Nhấp đúp `Start.cmd`.
- **macOS hoặc Linux có giao diện** — Mở Terminal trong thư mục và chạy `sh Start.command`.
- **Dùng npm** — Chạy `npm ci` một lần rồi `npm run studio`.

1. Chọn **Tiếng Việt** ở góc trên. Chọn **Dùng thử ví dụ ngoại tuyến** hoặc dán URL bắt đầu bằng `http://` hay `https://` rồi bấm **Chụp các cảnh**. Nếu dùng localhost, khởi động website trước.
2. Chọn số thứ tự để xem từng cảnh. Chỉnh chú thích, số giây, tên dự án, màu nhấn và tốc độ 24, 30 hoặc 60 khung hình mỗi giây.
3. Bấm **Xuất MP4**. Sau khi kiểm tra video, chọn **Mở thư mục** để lấy tệp.

Công cụ tìm tiêu đề rồi cuộn đến tối đa năm vị trí trên trang. Trang ngắn có thể chỉ tạo một cảnh. Video Full HD được dựng từ ảnh chụp bằng Playwright, Canvas và FFmpeg. Video phát trên trang, hoạt ảnh liên tục và âm thanh gốc của web không được ghi trực tiếp.

## Dùng dòng lệnh

Mở Terminal trong thư mục mã nguồn. Sau khi chạy `npm ci`, chọn lệnh phù hợp.

```sh
npm run sample
npm start -- "http://localhost:5173" --name "Trang của tôi"
npm start -- story.json --preview --out draft
npm start -- --render draft
```

Lệnh đầu chạy ví dụ ngoại tuyến. Lệnh thứ hai tự cuộn trang. Hai lệnh sau dành cho kịch bản của bạn. Xem thêm các trường trong [hướng dẫn JSON](docs/scenarios.md) và [ví dụ mẫu](assets/sample.json).

Ví dụ `story.json` dành cho trang có ô tìm kiếm. Đổi URL và các selector theo website của bạn.

```json
{
  "url": "http://localhost:5173",
  "name": "Cửa hàng",
  "masks": [".email"],
  "scenes": [
    { "caption": "Khám phá sản phẩm", "waitFor": "main", "seconds": 3 },
    { "caption": "Tìm đèn bàn", "fill": "#search", "value": "đèn bàn" },
    { "caption": "Xem kết quả", "press": "#search", "key": "Enter", "waitFor": "#results" },
    { "caption": "Mở chi tiết", "click": "#results a:first-child", "focus": "#product", "zoom": 1.3 }
  ]
}
```

- Mỗi lần chụp tạo thư mục mới như `web-demo-output`, `web-demo-output-2`… Dùng `--out` để đặt tên thư mục mới.
- `demo.mp4` là video, `cover.jpg` là ảnh bìa, `preview.jpg` là bảng các cảnh, `quality.json` lưu thông số sau kiểm tra.
- Giữ `shots/` và `timeline.json` nếu cần dựng lại khi website đã tắt. Sửa chú thích, thời lượng hoặc zoom trong `timeline.json` rồi chạy `npm start -- --render draft`. Lần xuất mới thay các tệp kết quả của thư mục đó.

## Âm thanh ngoại tuyến

Từ phiên bản 1.1, Web Demo mặc định tạo nhạc không lời và hiệu ứng, kể cả khi dựng lại từ ảnh cũ. Phần âm thanh dùng bộ tổng hợp chạy ngay trên máy, miễn phí, không cần tải mô hình, gọi API hay đăng nhập.

1. Chụp các cảnh rồi chọn **Technology** (90 BPM), **Corporate** (108), **Cinematic** (76), **Lo-fi** (82) hoặc **Energetic** (128).
2. Bấm **Giai điệu mới** để đổi bản nhạc và **Nghe thử** để nghe tối đa 12 giây. Mỗi lần chụp website sẽ có mã giai điệu riêng. Bản mẫu dùng mã cố định.
3. Kéo riêng **Âm lượng nhạc** và **Âm lượng hiệu ứng**. Công cụ đặt tiếng nhấp chuột, gõ phím, chuyển cảnh và âm báo theo các thao tác đã chụp. Ảnh cũ có thể thiếu thông tin thao tác.
4. Bật **Chuyển cảnh theo nhịp** để dịch các điểm cắt phù hợp mà vẫn giữ tổng thời lượng. Tính năng này chỉ áp dụng cho nhạc tự tạo. Bật **Tắt mọi âm thanh** để xuất video im lặng.

Muốn dùng nhạc riêng, chọn **Tệp WAV hoặc MP3 của tôi** rồi chọn tệp bạn có quyền sử dụng. Tệp này thay phần nhạc tự tạo. Hai thanh âm lượng vẫn hoạt động. Khi mở phiên mới, bạn cần chọn lại tệp vì đường dẫn không được lưu.

```sh
npm start -- --render draft --music technology --seed 42 --beat-sync
npm start -- --render draft --music lofi --music-volume 45 --sfx-volume 25
npm start -- --render draft --music off --sfx-volume 55
npm start -- --render draft --audio "./nhac.wav" --sfx-volume 25
npm start -- --render draft --silent
```

Khi dùng dòng lệnh, `--audio` mới mặc định giữ 100% âm lượng tệp và tắt hiệu ứng trừ khi bạn chỉ định mức riêng. Các thông số phối, điểm cắt và thời điểm phát hiệu ứng nằm trong `quality.json`.

## Dùng với Codex

Đặt thư mục dự án có `SKILL.md` vào `$CODEX_HOME/skills/web-demo` hoặc `~/.codex/skills/web-demo`. Trên Windows, đường dẫn mặc định là `%USERPROFILE%\.codex\skills\web-demo`. Chạy `npm ci` trong thư mục đó, mở phiên Codex mới ở dự án cần demo rồi thử yêu cầu sau.

> $web-demo Tạo video 20 giây cho web ở http://localhost:5173. Dùng dữ liệu mẫu để tìm một sản phẩm và mở chi tiết. Xuất MP4 có chú thích tiếng Việt và ảnh bìa.

## Dữ liệu và xử lý lỗi

Trình duyệt dùng phiên mới. Dùng trang thử nghiệm nếu cần đăng nhập. Cả chế độ xem trước cũng thực hiện các thao tác trong kịch bản, có thể gửi dữ liệu đến máy chủ thật. Kiểm tra kỹ các nút bấm, URL, tiêu đề, ảnh gốc và chú thích. Tránh ghi mật khẩu hoặc token vào kịch bản. Xem cách dùng `masks` và `mocks` trong [hướng dẫn](docs/scenarios.md).

Nếu thiếu trình duyệt, chạy `npm run browser:install` hoặc đặt `WEB_DEMO_BROWSER` thành đường dẫn đến Chromium. Nếu thiếu thư viện, chạy `npm ci` trên chính máy cần dùng. Có thể đặt `WEB_DEMO_FFMPEG` và `WEB_DEMO_FFPROBE` thành đường dẫn tới hai tệp thực thi trên máy. Nếu ảnh chụp quá sớm, thêm `waitFor` hoặc `delay`.

Mã nguồn dùng [MIT](LICENSE). Phông chữ Plus Jakarta Sans giữ [giấy phép SIL OFL](assets/FONT-LICENSE.txt). Các thư viện và chương trình được npm cài đặt giữ giấy phép riêng.
