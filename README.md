# Đấu trường trắc nghiệm — Chương 8

Game web 2D: mỗi sinh viên tự đua, trả lời trắc nghiệm để hạ quái.
Ai chạm **40 điểm** trước thì cả lớp dừng, chốt Top 3.

Toàn bộ chạy trên máy của bạn. Không CDN, không tài khoản, không dịch vụ trả phí.

---

## 1. Chạy online (khuyến nghị — máy bạn không cần bật)

Deploy một lần, có link cố định, ai dùng 4G cũng vào được.

### Render (miễn phí, dễ nhất)

1. Đưa thư mục này lên GitHub (repo riêng, chỉ chứa `dau-truong-trac-nghiem`).
2. Vào https://render.com → **New** → **Blueprint** → chọn repo đó.
   Render đọc `render.yaml` và tự cấu hình.
3. Trong **Environment**, đặt `HOST_CODE` = mã riêng của bạn (đừng để 0001).
4. Đợi build ~2 phút → nhận link dạng:

```
https://dau-truong-trac-nghiem.onrender.com
```

5. Mở link đó → `/board` để chiếu, `/host` để điều khiển.

**Lưu ý gói free của Render**

| Điều | Ảnh hưởng |
|---|---|
| Ngủ sau ~15 phút không có request | Lần mở đầu tiên chậm ~50 giây. **Mở link trước giờ học 1 phút.** |
| Khởi động lại là mất ván | Chỉ chơi trong 1 buổi, đừng để ván qua nhiều ngày |
| 1 service / tài khoản | Đủ dùng |

Giữ ấm 24/7 (tuỳ chọn): tạo một monitor miễn phí ở https://cron-job.org, gọi
`https://…onrender.com/health` mỗi 10 phút.

### Các host khác

| Host | Cách làm | Ghi chú |
|---|---|---|
| **Railway** | New project → Deploy from repo | có $5 dùng thử, sau đó trả phí |
| **Koyeb** | New → Web service → Buildpack (Node) | free tier, có thể ngủ |
| **VPS bất kỳ** | `git clone` → `PORT=80 node server/server.mjs` (hoặc dùng pm2) | kiểm soát hoàn toàn |

> Bản này **không kèm Dockerfile** vì máy phát triển không có Docker để kiểm chứng.
> Nếu bạn chọn host bắt buộc Docker, nói mình thêm lại kèm test build thật.

### Sau khi có link

- Đổi `HOST_CODE` trong dashboard, không để mặc định.
- Trang `/host` và `/board` **không** cần đăng nhập, chỉ `/host`/Reboot cần mã.
- Kiểm tra nhanh: mở `/health`, phải thấy `{"ok":true,...,"questions":60}`.

---

## 1b. Chạy thử trên máy (khi chưa deploy)

```bash
cd dien/dau-truong-trac-nghiem
node server/server.mjs
```

Mở `http://localhost:8080`. Chỉ máy trong cùng wifi vào được.

Cần test nhanh từ xa mà chưa deploy: `node tools/online.mjs` (tạo link tạm, xem mục 2b).

---

## 2. Cách chạy một tiết

1. Mở `/board` trên máy chiếu, để đó.
2. Mở `/host`, nhập mã, đọc to link cho cả lớp.
3. Sinh viên nhập tên → chờ trong phòng.
4. Khi đủ người, bấm **▶ Bắt đầu**.
5. Hết giờ (có người chạm 40) → bảng xếp hạng tự hiện Top 3.
6. Tiết sau: bấm **↺ Reboot** ngay trên trang bảng xếp hạng (nhập mã) rồi lặp lại.

---

## 2b. Test từ xa qua internet (cả nhóm không ngồi cùng chỗ)

```bash
node tools/online.mjs
```

Script tự tải `cloudflared` vào `tools/bin/` (một lần, ~60 MB, nằm trong thư mục dự án),
bật server rồi mở tunnel, in ra:

```
LINK CHO CẢ NHÓM
https://abc-def-ghi.trycloudflare.com

Vào trận:       https://…/
Bảng xếp hạng:  https://…/board     ← chiếu máy chiếu / reboot ở đây
Điều khiển:     https://…/host      (mã: 0001)
```

Ai có link đều vào được từ bất kỳ mạng nào. Máy bạn phải **mở cửa sổ đó** trong suốt buổi test.

**Trước khi chạy, đổi mã host** (vì link là công khai):

```powershell
$env:HOST_CODE="4821"; node tools/online.mjs      # PowerShell
HOST_CODE=4821 node tools/online.mjs              # bash
```

Link đổi mỗi lần chạy. Link cũ chết khi tắt cửa sổ.

| Muốn | Làm |
|---|---|
| Dừng tunnel | `Ctrl+C` |
| Chạy lại link mới | chạy lại lệnh |
| Xem link cũ | `tools/bin/public-url.txt` |

Nếu mạng công ty/trường chặn Cloudflare, script tự chuyển sang:

1. `cloudflared` → link `https://xxx.trycloudflare.com`
2. SSH tới `localhost.run` → link `https://xxx.lhr.life` (không cần cài gì)
3. `npx localtunnel` → link `https://xxx.loca.lt` (lần đầu mở sẽ hỏi "Tunnel Password", mật khẩu là IP công khai của bạn: `curl ifconfig.me`)

Cloudflare thỉnh thoảng trả **429** (giới hạn tạm thời) — chạy lại lệnh là được, hoặc để script tự rơi xuống phương án 2.

`node tools/test-ui.mjs` chạy được với `BASE` là link công khai, nên có thể kiểm tra end-to-end từ xa trước buổi chính thức.

---

## 2c. Chọn thiết bị (điện thoại / laptop)

Lần đầu mở link, app hỏi **Laptop hay Điện thoại** rồi nhớ lựa chọn. Đổi lại được bằng
liên kết *"đang chơi trên … · đổi thiết bị"* ở trang nhập tên.

| | Điện thoại | Laptop |
|---|---|---|
| Nhận diện (khi chưa chọn) | con trỏ cảm ứng hoặc cạnh ngắn < 600px (Material 3 *compact*) | còn lại |
| Khung sân đấu | 480 × 400 (tỉ lệ 1,2) | 960 × 340 (tỉ lệ 2,82) |
| Đáp án | 1 cột, nút ≥ 52px | 2 cột, nút ≥ 62px |
| Chiều cao sân tối đa | 28svh | 40svh |

Dùng `svh` chứ không phải `vh`: trên điện thoại `100vh` tính cả phần bị thanh địa chỉ che,
nên nút cuối dễ bị khuất; `svh` là chiều cao lúc thanh địa chỉ đang hiện, luôn vừa màn hình.

Mọi trang đọc `document.documentElement.dataset.device`; mở thẳng `/play` mà chưa chọn
thì app tự đoán.

## 3. Luật chơi

| Trạng thái mỗi người | Ý nghĩa |
|---|---|
| `score` | điểm, không xuống dưới 0 |
| `streak1` | số trận Quái 1 thắng liên tiếp (0–3) |
| `count2` | số lần **đã gặp** Quái 2 (0–3) |

**Chọn quái kế tiếp**

```
count2 >= 3  -> TRÙM     (+3 điểm)
streak1 >= 3 -> QUÁI 2   (+2 điểm)
còn lại      -> QUÁI 1   (+1 điểm)
```

- Vào trận Quái 2: `streak1 = 0`, `count2 += 1`.
- Xong trận Trùm (thắng hay thua): `count2 = 0`.
- Sai **hoặc** quá 15 giây: `score = max(0, score − bậc quái)` (Quái 1: −1, Quái 2: −2, Trùm: −3), `streak1 = 0`.

**Một chu kỳ** (thắng liên tục): 3×Q1 → Q2 → 3×Q1 → Q2 → 3×Q1 → Q2 → Trùm = **13 trận, 18 điểm**.
Người chơi thường: chạm 40 ở trận thứ **30**. Riêng **HIỆPTB**, **vuduchuy**, **hoang2f** (40 câu đầu cố định, xem §4): đúng hết 40 câu cố định thì chạm 40 ngay ở trận **40**; nếu sai sót thì chơi tiếp phần random.

**Xếp hạng khi kết thúc:** điểm giảm dần, bằng điểm thì ai đạt mốc đó **sớm hơn** đứng trên.

---

## 4. Câu hỏi

Ngân hàng: **199 câu** bóc từ `source/200-cau-chuong8-v3.docx` (200 câu gốc).

| Cấp | Mức độ trong tài liệu | Số câu |
|---|---|---|
| Quái 1 | Cơ bản + Dễ | 124 |
| Quái 2 | Khá, Khá (trung bình) | 57 |
| Trùm | Khó | 18 |

- Đã **loại câu 187** (đáp án sai vật lý — xem `tools/build-questions.py`, hằng `SKIP`).
- Đáp án **đã xáo** lúc build (đề gốc: 160/200 câu đáp án là A).
- **Riêng 3 người chơi tên `HIỆPTB`, `vuduchuy`, `hoang2f`** (không phân biệt hoa/thường, có dấu hay không dấu):
  **40 câu đầu cố định** đúng C1..C40 theo thứ tự — giống hệt nhau cho cả 3 (đều là Quái 1, +1/−1 điểm). Từ câu 41 trở đi
  mới bốc ngẫu nhiên từ phần còn lại (không lặp lại 40 câu cố định).
  **Mọi người chơi khác bốc ngẫu nhiên như cũ.** Đổi danh sách: `FIXED_NAME=hieptb,vuduchuy,hoang2f`; đổi số câu: `FIXED_COUNT` (0 = tắt).
- Mỗi người có bộ bài riêng, **không lặp câu** cho tới khi hết bộ của cấp đó.
- **Đáp án đúng không bao giờ gửi xuống trình duyệt** — server chấm.

Sinh lại dữ liệu:

```bash
python -X utf8 -B tools/build-questions.py     # đổi SEED để ra bộ khác
```

---

## 5. Vì sao điểm không sửa được bằng F12

| Tấn công | Chặn bởi |
|---|---|
| Sửa `score` trong localStorage | Điểm chỉ nằm ở server, không lưu ở máy |
| Gửi `score: 40` lên API | API chỉ đọc `choice` 1–4 |
| Xem đáp án trong Network | Response không chứa đáp án |
| Sửa đồng hồ máy | Hạn chót tính bằng giờ server |
| Trả lời 2 lần | `encounter` đóng sau lần đầu |
| Mở 2 tab | Cùng token → nhận lại đúng trận đang mở |

---

## 6. Cấu hình

Biến môi trường (không cần, chỉ khi muốn đổi):

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `8080` | cổng |
| `HOST_CODE` | **không có mặc định** | mã vào `/host` |
| `TARGET` | `40` | điểm kết thúc |
| `FIXED_NAME` | `hieptb,vuduchuy,hoang2f` | danh sách người chơi được cố định câu đầu — cách nhau bằng dấu phẩy (so không dấu, không phân biệt hoa/thường) |
| `FIXED_COUNT` | `40` | số câu đầu cố định cho người chơi đó (0 = tắt) |
| `LIMIT_MS` | `15000` | thời gian mỗi câu |

**`HOST_CODE` fail-closed:** nếu không đặt, server **sinh mã ngẫu nhiên 12 ký tự** cho
lần chạy đó và in ra log. Không bao giờ rơi về `0001`.

```
⚠  CHƯA ĐẶT HOST_CODE — đã sinh mã ngẫu nhiên cho lần chạy này:
   MÃ ĐIỀU KHIỂN: _O-ECCMFSkhn
```

Trên Render: **Environment → HOST_CODE**. Nếu để trống, mã nằm trong **Logs** (dòng
"MÃ ĐIỀU KHIỂN") và đổi sau mỗi lần deploy — nên đặt hẳn một mã ≥ 8 ký tự.

Mã quá yếu (`0001` hoặc < 6 ký tự) vẫn chạy nhưng in cảnh báo đỏ.

Ví dụ: `HOST_CODE=lop-k66-2026 TARGET=20 node server/server.mjs`

Kiểm tra nhanh bản deploy không còn nhận mã cũ:

```bash
node tools/check-live-code.mjs                    # mặc định trỏ domain Render
BASE=https://... node tools/check-live-code.mjs
```

---

## 7. Kiểm thử

```bash
# server 1: luật chơi, giới hạn 1.5s để test được hết giờ
PORT=8180 LIMIT_MS=1500 node server/server.mjs

# server 2: giao diện
PORT=8181 node server/server.mjs

node tools/test-rules.mjs     # 27 assert về luật + chấm điểm
node tools/test-ui.mjs        # trình duyệt thật: vào phòng, chơi, chấm bài, chụp ảnh
node tools/test-levels.mjs    # chụp 3 cấp quái
node tools/test-host.mjs      # trang điều khiển
node tools/test-reboot.mjs    # nút Reboot trên bảng xếp hạng
node tools/test-finish.mjs    # kết thúc khi đang chơi + reboot khi đang chờ
node tools/test-resume.mjs    # F5 giữ điểm, 2 tab, hết giờ tự nộp
node tools/test-links.mjs     # không có request 404 / lỗi JS, font nạp đúng
node tools/test-security.mjs  # XSS qua tên, đường dẫn nội bộ, API rác, mã 0001 bị chặn
node tools/test-4g.mjs        # Pixel 7 + mạng 4G bị bóp: đo dung lượng và độ trễ
node tools/test-load.mjs      # 40 người vào cùng lúc, tranh chấp mốc 40 điểm
node tools/test-device.mjs    # màn hình chọn thiết bị, 2 bố cục
node tools/test-viewports.mjs # 10 khổ màn hình + toàn vẹn chữ tiếng Việt
node tools/test-failclosed.mjs# không đặt HOST_CODE -> sinh mã ngẫu nhiên, 0001 bị chặn
```

Chạy tất cả:

```bash
node tools/run-all.mjs
```

Ảnh chụp nằm trong `shots/`.

---

## 8. Cấu trúc

```
app/                      ← thư mục được phục vụ ra web
  index.html  play.html  board.html  host.html
  css/app.css            giao diện + font Be Vietnam Pro
  js/  config.js api.js sfx.js play.js join.js board.js host.js
  lib/phaser.min.js      Phaser 4.3.0 (MIT)
  assets/sprites/        24 sprite Kenney (CC0)
data/questions.json      60 câu đã xáo đáp án — NGOÀI app/, không tải được qua web
server/server.mjs        chấm điểm + phục vụ file tĩnh
source/                  docx gốc
tools/                   build dữ liệu, kiểm thử
research/                nghiên cứu engine + asset gốc + giấy phép
shots/                   ảnh chụp kiểm thử
```

---

## 9. Giới hạn đã biết

- **Chưa có mã QR** trong trang host — sinh viên phải gõ link. (Muốn thêm thì cần một thư viện QR nội bộ.)
- Chạy **HTTP trong LAN**, không phải HTTPS. Không sao vì game không dùng camera/micro.
- Nếu wifi trường bật **AP isolation** (máy không nói chuyện được với nhau), điện thoại sẽ không vào được → lúc đó mới cần Supabase.
- Server giữ dữ liệu **trong RAM**: tắt server là mất ván.
- **Đừng deploy sát giờ chơi.** Trong ~1 phút sau khi Render deploy, hai instance cũ/mới
  cùng phục vụ; mỗi cái giữ trạng thái riêng nên bảng xếp hạng có thể nhảy lung tung.
  Deploy xong chờ khoảng 1 phút rồi mới mở `/host`.

---

## 10. Giấy phép

| Thành phần | Giấy phép |
|---|---|
| Phaser 4.3.0 | MIT |
| Kenney Tiny Dungeon / Tiny Battle | CC0 |
| Be Vietnam Pro | OFL 1.1 |

Bản gốc trong `research/licenses/`.
