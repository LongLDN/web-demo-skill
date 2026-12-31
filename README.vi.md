# Web Demo Studio

[English](README.md) · [Kịch bản JSON](references/scenarios.md) · [Đóng góp](CONTRIBUTING.md) · [MIT](LICENSE)

Tạo video giới thiệu website từ một đường dẫn. Bạn có thể chỉnh chú thích, màu nhấn và thời lượng từng cảnh trước khi xuất MP4. Web Demo chạy trên máy của bạn bằng giao diện đồ họa, dòng lệnh hoặc skill Codex.

![Giao diện Web Demo với bảng điều khiển và danh sách cảnh](docs/studio-vi.png)

## Tạo video đầu tiên

Cài [Node.js](https://nodejs.org/) 20 trở lên kèm npm và Chrome hoặc Edge. Giải nén mã nguồn, mở thư mục `web-demo` và chọn cách khởi động. Lần đầu cần Internet để tải thư viện, gồm FFmpeg và FFprobe.

- **Windows** — Nhấp đúp `Start.cmd`.
- **macOS hoặc Linux có giao diện** — Mở Terminal trong thư mục và chạy `sh Start.command`.
- **Dùng npm** — Chạy `npm ci` một lần rồi `npm run studio`.

1. Studio mở sẵn mẫu Grove Analytics gồm 5 cảnh. Nhấn **Space** để phát hoặc tạm dừng, kéo trên thước thời gian để tua. Nút **EN** chuyển giao diện sang tiếng Anh.
2. Chọn **Dự án mới**. Khởi động website nếu dùng localhost. Dán URL HTTP(S), ghi yêu cầu, chọn số giây rồi nhấn **Chụp website**. Chế độ tự động tìm tiêu đề, cuộn trang và có thể làm nổi bật nút trên trang ngắn. Để bấm nút, điền biểu mẫu hoặc gõ chữ, chọn **Kịch bản JSON** và kiểm tra từng thao tác trước khi chạy.
3. Chọn **Gợi ý**. Thử `So sánh, blog, báo cáo` với mẫu Grove. Dùng dấu phẩy hoặc xuống dòng để sắp ưu tiên. Thêm `-FAQ` hoặc `bỏ liên hệ` để bỏ chủ đề. Kiểm tra danh sách đề xuất, các mục chưa khớp và thời lượng trước khi **Áp dụng vào dòng thời gian**. Chế độ ngoại tuyến dựa trên tiêu đề cảnh. Mở đầu và thẻ kết giữ vị trí ngoài cùng.
4. Kéo cảnh trên danh sách hoặc dòng thời gian để đổi vị trí. Bỏ dấu chọn để ẩn cảnh và giữ ảnh nguồn. **Thêm cảnh** cho phép dùng lại ảnh đã chụp hoặc tạo thẻ kết. Dùng **Ctrl+Z** và **Ctrl+Y** để hoàn tác và làm lại ngoài ô nhập. Lịch sử giữ tối đa 60 lần chỉnh trong phiên, đặt lại khi đổi dự án hay chọn tệp nhạc.
5. Trong **Cảnh**, chỉnh tiêu đề, số giây, chuyển cảnh, mức ưu tiên và thu phóng. Tiêu đề của bố cục toàn màn hình chỉ dùng trong danh sách khi xuất ngang. Cảnh nhiều bước hoặc có camera đặt sẵn giữ đường đi theo JSON. Mỗi cảnh dài từ 1,5 đến 60 giây. Nút đồng hồ chia lại tổng thời gian theo số khung hình và ưu tiên.
6. Trong **Video**, chọn ngang 1920 × 1080, dọc 1080 × 1920 hoặc vuông 1080 × 1080 và 24, 30 hoặc 60 fps. Bản dọc dùng cùng ảnh desktop với một ô cận cảnh chạy theo thao tác. Chọn giao diện nền và màu nhấn. Trong **Âm thanh**, chọn nhạc và chỉnh âm lượng. Video dài hơn ba phút chỉ xem trước hình ảnh khi phát trong trình chỉnh sửa.
7. Bấm **Lưu** rồi dùng biểu tượng thư mục để mở lại. Chấm cam cạnh tên dự án báo có thay đổi chưa lưu. **Xuất MP4** cũng lưu dự án. Chờ FFprobe kiểm tra xong, xem video ngay trong cửa sổ kết quả hoặc **Mở thư mục kết quả**.

Studio dựng chuyển động từ ảnh chụp Playwright. Video đang phát trên trang, hoạt ảnh liên tục và âm thanh của website không được ghi trực tiếp.

### Dự án trên máy

Mỗi lần chụp hoặc lưu mẫu mới tạo một thư mục `web-demo-output`, `web-demo-output-2`… trong thư mục làm việc. Giữ cả `shots/`, `sources.json`, `project.json` và `timeline.json`. Hai tệp đầu lưu nguồn, tệp dự án lưu chỉnh sửa và yêu cầu, tệp dòng thời gian chứa các cảnh được bật. Thư mục mở dự án chỉ liệt kê bản đã lưu bằng Studio.

Các tệp xuất ngang dùng tên mặc định. Bản dọc thêm tiền tố `tall-`, bản vuông thêm `square-`. Xuất lại cùng tỷ lệ trong một dự án sẽ thay video, ảnh và báo cáo của tỷ lệ đó. Nếu muốn giữ hai phiên bản cùng tỷ lệ, hãy sao chép kết quả trước khi xuất lại.

### Dùng AI tùy chọn

Bản ngoại tuyến chạy được ngay sau khi cài thư viện. Để một model sắp lại cảnh và viết tiêu đề, dùng máy chủ hỗ trợ `/chat/completions`. Có thể dùng máy chủ trong máy hoặc nhà cung cấp HTTPS do bạn chọn.

1. Sao chép [cấu hình mẫu](studio/models.example.json) thành `studio.local.json` trong thư mục chạy Studio. Đặt `model` theo dạng `nhà-cung-cấp/model`. Sửa `settings.baseURL` và `models` theo máy chủ. Studio cũng đọc cấu trúc `provider` và `options` kiểu OpenCode. Máy chủ HTTP phải chạy trên localhost hoặc địa chỉ loopback.
2. Nếu cần khóa, dùng `"{env:STUDIO_API_KEY}"` và đặt biến môi trường trước khi mở Studio. Không ghi khóa thật vào JSON. Cũng có thể dán JSON trong cửa sổ Gợi ý và nhập khóa ở ô API key. Chỉ tệp cục bộ do bạn đặt trong thư mục làm việc mới đọc được biến môi trường.
3. Chọn **Gợi ý → Dùng mô hình AI → Đọc danh sách model**. Kiểm tra địa chỉ, tên model và dữ liệu tiêu đề. Chỉ **Gửi cho model** mới gửi yêu cầu và tiêu đề cảnh cùng hướng dẫn định dạng. Ảnh, video và URL nguồn không được đính kèm. Nhà cung cấp có thể tính phí. Đề xuất chỉ thay đổi kịch bản sau khi bạn bấm áp dụng. Nếu model lỗi, dùng **Gợi ý ngoại tuyến**.

## Chỉnh tiếp trong CapCut Desktop

Chọn **Video → Xuất cho CapCut**. Mỗi lần xuất lưu dự án và tạo một thư mục mới bên trong dự án. Chọn **Mở thư mục CapCut**.

1. Tạo dự án CapCut, đưa `video.mp4` lên dòng thời gian từ giây 0. Video đã có chuyển động máy quay, con trỏ và nội dung website. Tiêu đề của Studio được tách ra, cảnh dùng cắt thẳng để tiện dựng lại.
2. Đặt `music.wav` và `effects.wav` trên hai lớp riêng từ giây 0. Studio chỉ tạo các lớp có âm thanh được bật và có nội dung.
3. Chọn **Captions → Add Captions → Import file** và mở `captions.srt`. Mỗi cảnh có một đoạn chữ để chỉnh. Chọn vị trí và kiểu chữ trong CapCut, nhất là ở thẻ kết.
4. Muốn đổi thứ tự, cắt hình và hiệu ứng theo mốc phụ đề rồi di chuyển cùng phần chữ tương ứng. Giữ nhạc nền liền mạch.

Gói này dùng [tệp media](https://www.capcut.com/help/how-to-export-pro-project) và [phụ đề SRT](https://www.capcut.com/help/how-to-import-subtitles). Bạn tự nhập các lớp vào CapCut. Để chỉnh lại đường máy quay, mở dự án gốc trong Studio.

## Dùng dòng lệnh

Mở Terminal trong thư mục mã nguồn. Sau khi chạy `npm ci`, chọn lệnh phù hợp.

```sh
npm run sample
npm start -- "http://localhost:5173" --name "Trang của tôi"
npm start -- story.json --preview --out draft
npm start -- --render draft
```

Lệnh đầu chạy ví dụ ngoại tuyến. Lệnh thứ hai tự cuộn trang. Hai lệnh sau dành cho kịch bản của bạn. Xem thêm các trường trong [hướng dẫn JSON](references/scenarios.md) và [ví dụ mẫu](assets/sample.json).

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

Web Demo Studio mặc định tạo nhạc không lời và hiệu ứng, kể cả khi dựng lại từ ảnh cũ. Phần âm thanh dùng bộ tổng hợp chạy ngay trên máy, miễn phí, không cần tải mô hình, gọi API hay đăng nhập.

1. Chọn **Soft Tech** (90 BPM), **Technology** (90), **Corporate** (108), **Cinematic** (76), **Lo-fi** (82), **Energetic** (128), **Drift** (68) hoặc **Bounce** (116).
2. Bấm **Đổi giai điệu** để đổi bản nhạc và **Nghe thử** để nghe tối đa 12 giây. Mỗi lần chụp website sẽ có mã giai điệu riêng. Bản mẫu dùng mã cố định.
3. Kéo riêng **Nhạc nền** và **Hiệu ứng âm thanh**. Công cụ đặt tiếng nhấp chuột, gõ phím, chuyển cảnh và âm báo theo các thao tác đã chụp. Ảnh cũ có thể thiếu thông tin thao tác.
4. Bật **Cắt theo nhịp** để dịch các điểm cắt phù hợp mà vẫn giữ tổng thời lượng. Tính năng này chỉ áp dụng cho nhạc tự tạo. Chọn **Tắt nhạc** và kéo hiệu ứng về 0% để xuất video im lặng.

Muốn dùng nhạc riêng, chọn **WAV / MP3** rồi chọn tệp bạn có quyền sử dụng. Tệp này thay phần nhạc tự tạo. Hai thanh âm lượng vẫn hoạt động. Khi mở phiên mới, bạn cần chọn lại tệp vì đường dẫn không được lưu.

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

Trình duyệt dùng phiên mới. Dùng trang thử nghiệm nếu cần đăng nhập. Cả chế độ xem trước cũng thực hiện các thao tác trong kịch bản, có thể gửi dữ liệu đến máy chủ thật. Kiểm tra kỹ các nút bấm, URL, tiêu đề, ảnh gốc và chú thích. Tránh ghi mật khẩu hoặc token vào kịch bản. Xem cách dùng `masks` và `mocks` trong [hướng dẫn](references/scenarios.md).

Nếu thiếu trình duyệt, chạy `npm run browser:install` hoặc đặt `WEB_DEMO_BROWSER` thành đường dẫn đến Chromium. Nếu thiếu thư viện, chạy `npm ci` trên chính máy cần dùng. Có thể đặt `WEB_DEMO_FFMPEG` và `WEB_DEMO_FFPROBE` thành đường dẫn tới hai tệp thực thi trên máy. Nếu ảnh chụp quá sớm, thêm `waitFor` hoặc `delay`.

Mã nguồn dùng [MIT](LICENSE). Phông chữ Plus Jakarta Sans giữ [giấy phép SIL OFL](assets/FONT-LICENSE.txt). Các thư viện và chương trình được npm cài đặt giữ giấy phép riêng.
