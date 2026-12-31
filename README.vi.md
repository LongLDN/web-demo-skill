# Web Demo Skill 2.0

Khi quay dự án, agent đọc cấu trúc dữ liệu trong mã nguồn và tự tạo [dữ liệu giả](references/auto-mock.md). Cả hai luồng quay đều hỗ trợ `autoMock` ngoại tuyến với bản build giao diện tĩnh. Chế độ URL trực tiếp và `mocks` cũ vẫn có thể gọi máy chủ.

Dùng chung một thư mục **web-demo** cho Antigravity, Claude Code và Codex. Đặt vào thư mục skills của công cụ hoặc yêu cầu agent đọc trực tiếp [SKILL.md](SKILL.md) theo đường dẫn tuyệt đối. Cần quyền chạy Node và trình duyệt cục bộ.

> Dùng web-demo làm clip 35 giây bằng tiếng Việt cho dự án này. Chọn một luồng thật với dữ liệu mẫu, quay từ lúc nhập đến khi có kết quả, kiểm tra rồi xuất MP4 và ảnh bìa.

Dùng `node scripts/cli.cjs story.json --product-reel --preview` để áp dụng phong cách video giới thiệu sản phẩm cho kịch bản của dự án. Dùng [Director](references/director/production.md) khi cần bản dọc hoặc SRT.

[English](README.md) · [Hướng dẫn skill](SKILL.md) · [Kịch bản JSON](references/scenarios.md) · [Đóng góp](CONTRIBUTING.md) · [MIT](LICENSE)

Dùng `$web-demo` trong Codex để tạo video MP4 Full HD từ một URL hoặc dự án trên máy. Skill lên kịch bản, chụp từng cảnh, kiểm tra hình và xuất video kèm ảnh bìa. Bạn có thể yêu cầu chú thích, chuyển động con trỏ, phóng to nội dung, nhạc nền và hiệu ứng âm thanh.

> $web-demo Tạo video 20 giây giới thiệu dự án này. Dùng dữ liệu mẫu để tìm một sản phẩm rồi mở trang chi tiết. Thêm chú thích tiếng Việt, nhạc nhẹ và xuất ảnh bìa.

![Năm cảnh trong video mẫu giới thiệu Grove Analytics](docs/preview.jpg)

## Tính năng dựng phim

- Đặt nhiều thao tác trong một cảnh bằng `steps`. Dùng `type` để hiện chữ dần và đồng bộ tiếng gõ.
- Đặt mốc di chuyển camera, phóng riêng thẻ kết quả bằng `spotlight`, giữ nội dung nguồn ở phía sau.
- Dùng cảnh mở toàn màn hình, thẻ kết tự tạo và ba chủ đề màu. Chọn nhạc Soft Tech để mở đầu nhẹ và tăng dần nhịp trống.
- Kiểm tra cảnh báo bố cục trong `quality.json`. Có thể dựng lại từ tệp timeline phiên bản 1.

## Cài đặt

1. Cài [Node.js](https://nodejs.org/) 20 trở lên kèm npm và Chrome hoặc Edge.
2. Giải nén hoặc sao chép mã nguồn vào `$CODEX_HOME/skills/web-demo`. Nếu chưa đặt `CODEX_HOME`, dùng `~/.codex/skills/web-demo` trên macOS và Linux hoặc `%USERPROFILE%\.codex\skills\web-demo` trên Windows. Tệp `SKILL.md` phải nằm ngay trong thư mục `web-demo`.
3. Mở Terminal **trong thư mục skill** rồi chạy `npm ci`. Lần cài đầu cần Internet để tải thư viện, bao gồm FFmpeg và FFprobe cho hệ điều hành đang dùng.
4. Mở phiên Codex mới **trong dự án cần quay**. Gõ `$web-demo` kèm nội dung cần giới thiệu, thời lượng và ngôn ngữ mong muốn.

Sau khi cài, bạn có thể chạy ví dụ mẫu, tạo nhạc và dựng lại từ ảnh đã lưu ngay trên máy, kể cả khi ngoại tuyến. Bộ dựng không cần API key. Phiên Codex và website từ xa có thể cần mạng.

## Thử trong Codex

| Trường hợp | Yêu cầu gợi ý |
| --- | --- |
| URL công khai | `$web-demo Giới thiệu các phần chính ở https://example.org với chú thích tiếng Việt.` |
| Dự án trên máy | `$web-demo Khởi động dự án, tạo danh sách mẫu rồi đánh dấu hoàn thành một việc. Dựng video 25 giây.` |
| Đã có ảnh chụp | `$web-demo Dùng lại ảnh trong draft. Giữ cảnh kết quả 5 giây và đổi sang nhạc lo-fi.` |
| Ví dụ đi kèm | `$web-demo Dựng video từ ví dụ mẫu có sẵn rồi gửi MP4 và ảnh bìa.` |

Chế độ tự cuộn theo URL chọn tối đa năm vị trí trong một trang và không nhấp nút. Khi cần giới thiệu một quy trình, hãy mô tả các bước chính để Codex xem trang hoặc mã nguồn và viết [kịch bản JSON](references/scenarios.md). Trình duyệt mở một phiên mới. Với trang cần đăng nhập, hãy chuẩn bị môi trường thử nghiệm hoặc dữ liệu mẫu.

Playwright chụp ảnh từng trạng thái. Canvas tạo chuyển động và FFmpeg xuất video H.264 ở độ phân giải 1920 × 1080. Skill không thu trực tiếp hoạt ảnh liên tục, video nhúng hay âm thanh của website.

## Chạy thử từ dòng lệnh

Chạy trong thư mục skill. Lệnh đầu dùng ví dụ có sẵn. Các lệnh sau dùng website đang chạy hoặc kịch bản của bạn.

```sh
npm run sample
npm start -- "http://localhost:5173" --name "Trang của tôi" --fps 30
npm start -- story.local.json --out draft --preview
npm start -- --render draft
```

Từ thư mục dự án khác, chạy `node "<đường-dẫn-skill>/scripts/cli.cjs" --sample` với đường dẫn tuyệt đối tới skill. Kết quả nằm trong thư mục đang làm việc. Chạy `npm start -- --help` trong thư mục skill để xem các lựa chọn.

### Âm thanh

Skill tự tạo nhạc và hiệu ứng. Có thể chọn `soft-tech` (90 BPM), `technology` (90 BPM), `corporate` (108), `cinematic` (76), `lofi` (82) hoặc `energetic` (128). Đặt `--seed` để lặp lại một biến thể. Dùng `--beat-sync` để căn cảnh theo nhịp nhạc tự tạo mà vẫn giữ nguyên thời lượng. Hiệu ứng nhấp chuột và gõ phím dựa trên thao tác đã chụp.

```sh
npm start -- --render draft --music soft-tech --seed 17 --beat-sync
npm start -- --render draft --music lofi --music-volume 45 --sfx-volume 25
npm start -- --render draft --music off --sfx-volume 55
npm start -- --render draft --audio "./loi-doc.wav" --sfx-volume 15
npm start -- --render draft --silent
```

Bạn có thể dùng tệp WAV hoặc MP3 có quyền sử dụng thay nhạc tự tạo. Khi chuyển sang `--audio`, mức mặc định là 100% âm lượng tệp và tắt hiệu ứng. Chỉ định lại tệp khi dựng lần sau. Xem thêm [cấu hình âm thanh](references/scenarios.md#offline-sound).

### Tệp kết quả

Mỗi lần chụp tạo thư mục mới như `web-demo-output`, `web-demo-output-2`. Dùng `--out` để đặt tên khác. Dựng lại sẽ thay các tệp đã xuất trong thư mục đó.

| Tệp | Nội dung |
| --- | --- |
| `demo.mp4` | Video hoàn chỉnh |
| `cover.jpg`, `preview.jpg` | Ảnh bìa và bảng xem trước các cảnh |
| `quality.json` | Thời lượng, định dạng, số khung hình và thông số âm thanh đã kiểm tra |
| `timeline.json`, `shots/` | Chú thích, thời lượng, góc máy và ảnh chụp để chỉnh sửa |

## Dữ liệu và xử lý lỗi

Chế độ xem trước vẫn thao tác trên website. Hãy kiểm tra kịch bản, dùng dữ liệu mẫu, tránh mật khẩu hay token trong URL, chú thích và tệp JSON. Kiểm tra cả ảnh trước khi bấm nút. Dùng [masks và mocks](references/scenarios.md) khi cần. Những yêu cầu chưa có phản hồi giả lập vẫn có thể đến máy chủ thật. Các tệp kết quả được lưu trên máy.

Nếu thiếu trình duyệt, chạy `npm run browser:install` hoặc đặt `WEB_DEMO_BROWSER` thành đường dẫn tới Chromium. Nếu thiếu thư viện, chạy lại `npm ci` trong thư mục skill. Có thể đặt `WEB_DEMO_FFMPEG` và `WEB_DEMO_FFPROBE` thành đường dẫn tới hai tệp thực thi. Nếu ảnh chụp quá sớm, thêm `waitFor` hoặc `delay`.

Mã nguồn dùng [MIT](LICENSE). Phông chữ Plus Jakarta Sans giữ [giấy phép SIL OFL](assets/FONT-LICENSE.txt). Các thư viện và chương trình được npm cài đặt giữ giấy phép riêng.
