# SPEC — Đấu trường trắc nghiệm (realtime, 60 câu Ch.8)

Trạng thái: **đã triển khai bản chạy được** (xem `README.md`, `app/`, `server/`).
Engine chốt theo phương án A: Phaser 4.3.0 + asset Kenney CC0.
Backend hiện tại: **máy chủ Node nội bộ** (`server/server.mjs`) — chấm điểm ở server,
chạy trong LAN, không cần tài khoản. Hợp đồng API giữ nguyên để sau này thay bằng
Supabase Edge Function nếu wifi trường chặn kết nối máy-tới-máy.

---

## 1. Mục tiêu

Game web 2D, mỗi sinh viên tự đua trên máy của mình (laptop hoặc điện thoại, cùng một link).
Trả lời đúng thì hạ quái và cộng điểm; sai hoặc hết giờ thì bị trừ điểm.
Ai chạm 30 điểm đầu tiên → cả lớp dừng ngay, chốt Top 3.
Một màn hình riêng để chiếu bảng xếp hạng lên máy chiếu, cập nhật realtime.

**Ngoài phạm vi:** phòng nhiều ca, tài khoản/đăng nhập, lưu lịch sử nhiều ván, chat.

---

## 2. Người dùng & màn hình

| Màn | Đường dẫn | Ai dùng |
|---|---|---|
| Vào trận | `/` | Sinh viên: nhập tên → vào |
| Đấu trường | `/play/` | Sinh viên: quái, câu hỏi, đồng hồ |
| Bảng xếp hạng | `/board/` | Máy chiếu, không cần đăng nhập |
| Điều khiển | `/host/` | Giáo viên: bắt đầu / kết thúc / reset |

Một link duy nhất; layout tự co giãn (điện thoại: nút to 1 cột; laptop: 2 cột).

---

## 3. Luật chơi (chính xác)

### 3.1 Trạng thái mỗi người chơi

```
score          int      >= 0
streak_quai_1  int      0..3   số trận Quái 1 thắng liên tiếp
count_quai_2   int      0..3   số lần ĐÃ GẶP Quái 2 (gặp, không phải thắng)
```

### 3.2 Chọn quái kế tiếp

```
if count_quai_2 >= 3      -> BOSS      (cấp 3, +3 điểm)
else if streak_quai_1 >= 3 -> QUÁI 2    (cấp 2, +2 điểm)
else                       -> QUÁI 1    (cấp 1, +1 điểm)
```

Khi **vào trận Quái 2**: `streak_quai_1 = 0`, `count_quai_2 += 1`.
Khi **kết thúc trận Boss** (thắng hay thua): `count_quai_2 = 0`.

### 3.3 Kết quả một trận

| Kết quả | Điểm | Cập nhật |
|---|---|---|
| Thắng (đúng trong 15 s) | `+cấp` (1/2/3) | nếu Quái 1: `streak_quai_1 += 1` |
| Thua (sai **hoặc** quá 15 s) | `-1`, sàn 0 | `streak_quai_1 = 0` |

### 3.4 Một chu kỳ đầy đủ (thắng liên tục)

| Trận | 1–3 | 4 | 5–7 | 8 | 9–11 | 12 | 13 |
|---|---|---|---|---|---|---|---|
| Quái | 1,1,1 | **2** | 1,1,1 | **2** | 1,1,1 | **2** | **BOSS** |
| +điểm | +3 | +2 | +3 | +2 | +3 | +2 | +3 |
| Tổng | 3 | 5 | 8 | 10 | 13 | 15 | **18** |

Chu kỳ 2: 21 → 23 → 26 → 28 → **31** ⇒ chạm 30 ở **trận 24**.
⇒ Người giỏi tuyệt đối: 24 câu × 15 s ≈ **6 phút**; lớp chơi thật: **10–15 phút**.

### 3.5 Kết thúc

- Ngay khi một người có `score >= 30` → `games.status = 'over'`, khoá mọi thao tác trả lời.
- Xếp hạng cuối: `ORDER BY score DESC, score_at ASC` → lấy 3 người đầu.
  - `score_at` = thời điểm **điểm đổi sang giá trị hiện tại** (ms). Ai đạt mức điểm đó sớm hơn thì trên.
- Giáo viên có nút **Kết thúc** để chốt sớm (khi không ai chạm 30).

---

## 4. Nội dung câu hỏi

Nguồn: `điện/60_cau_hoi_trac_nghiem_Chuong8_Thiet_bi_dien_dieu_khien.docx`.

| Cấp quái | Nhóm câu | Số câu | Ghi chú |
|---|---|---|---|
| Quái 1 | 1–40 | 40 | ⚠️ xem mục 4.1 |
| Quái 2 | 41–55 | 15 | trung bình |
| Boss | 56–60 | 5 | khó |

**Bắt buộc xáo đáp án khi nạp:** đáp án gốc lệch nặng `A=20, B=34, C=6, D=0` — bấm B được 57%.
Script nạp sẽ xáo cố định (seed) và lưu `correct` là vị trí 1–4 sau khi xáo.

**Đáp án đúng không bao giờ gửi xuống trình duyệt.** Client chỉ nhận câu hỏi + 4 lựa chọn; server chấm.

### 4.1 Cần bạn xác nhận

Mình đề xuất Quái 1 = **câu 1–40** thay vì 31–40, vì:

- Quái 1 chỉ lấy 31–40 = **10 câu**, nhưng một ván cần **~18 trận Quái 1** → lặp gần 2 vòng, phạm luật "không lặp tới khi hết".
- Lấy 1–40 = 40 câu → cả ván không lặp câu nào. Câu 1–30 là nội dung cốt lõi nên hợp làm "quái thường".

### 4.2 Không lặp

Mỗi người chơi có một bộ bài riêng cho từng cấp: xáo 40 / 15 / 5 câu, phát lần lượt.
Hết bộ của cấp đó thì xáo lại bộ đó (chỉ xảy ra với Boss nếu ván quá dài).

---

## 5. Kiến trúc

```
Trình duyệt (static: HTML/CSS/JS thuần)
   │  POST /api  (action)          Supabase Realtime (chỉ đọc)
   ▼                                      │
Supabase Edge Function  ──────────────────┘
   │  service role
   ▼
Postgres: questions · games · players · encounters
```

- **Mọi ghi điểm đi qua Edge Function.** Trình duyệt không có quyền ghi bảng nào.
- Client chỉ được `SELECT` bảng `players` (cho bảng xếp hạng) — đọc tên + điểm, không ghi được.
- Đồng hồ tính bằng **giờ server**: `started_at` lưu trong `encounters`, hạn = `started_at + 15s`.

### 5.1 Vì sao chống sửa điểm được

| Tấn công | Chặn bởi |
|---|---|
| F12 sửa `score` | Điểm chỉ tồn tại trong Postgres, không có trong localStorage |
| Gửi `score: 30` lên API | API bỏ qua field này, chỉ nhận `choice` 1–4 |
| Xem đáp án trong Network | Response không chứa đáp án đúng |
| Kéo dài thời gian | Hạn chót do server so với `started_at`, sửa đồng hồ máy vô ích |
| Trả lời 2 lần 1 câu | `encounters.status` chỉ chuyển `open → closed` một lần |
| Mở 2 tab | Cùng `token` → cùng `player`; trận đang mở thì tab sau nhận lại đúng trận đó |
| Đoán tên người khác | `token` là UUID ngẫu nhiên, không suy ra từ tên |

---

## 6. Dữ liệu

```sql
-- Câu hỏi, đáp án đã xáo sẵn lúc nạp
create table questions (
  id        int primary key,
  level     smallint not null check (level between 1 and 3),
  stem      text not null,
  opt1      text not null, opt2 text not null,
  opt3      text not null, opt4 text not null,
  correct   smallint not null check (correct between 1 and 4),
  explain   text
);

create table games (
  id          uuid primary key default gen_random_uuid(),
  status      text not null default 'lobby',   -- lobby | running | over
  target      int  not null default 30,
  started_at  timestamptz,
  ended_at    timestamptz,
  host_key    text not null                    -- sha256, không lưu plaintext
);

create table players (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null references games(id) on delete cascade,
  token       uuid not null unique default gen_random_uuid(),
  name        text not null,
  name_key    text not null,                   -- lower(trim, gộp khoảng trắng)
  score       int  not null default 0 check (score >= 0),
  streak_quai_1 smallint not null default 0,
  count_quai_2  smallint not null default 0,
  deck1 int[] not null default '{}', deck1_pos int not null default 0,
  deck2 int[] not null default '{}', deck2_pos int not null default 0,
  deck3 int[] not null default '{}', deck3_pos int not null default 0,
  score_at    timestamptz not null default now(),   -- điểm đổi lần cuối
  joined_at   timestamptz not null default now(),
  place       smallint                                -- 1..3, chốt khi game over
);
create unique index players_name_uniq on players (game_id, name_key);

create table encounters (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null references games(id) on delete cascade,
  player_id   uuid not null references players(id) on delete cascade,
  level       smallint not null,
  question_id int not null references questions(id),
  started_at  timestamptz not null default now(),
  deadline    timestamptz not null,
  answered_at timestamptz,
  choice      smallint,
  correct     boolean,
  points      smallint,
  status      text not null default 'open'      -- open | closed
);
create index on encounters (player_id, status);
```

`players` được thêm vào publication `supabase_realtime` để bảng xếp hạng nhận thay đổi.

---

## 7. API (một Edge Function, `POST /functions/v1/api`)

| action | body | trả về |
|---|---|---|
| `join` | `{ name, game_id? }` | `{ token, player, game }` — lỗi `NAME_TAKEN` nếu trùng |
| `resume` | `{ token }` | `{ player, game }` |
| `next` | `{ token }` | `{ encounter: { id, level, stem, opts[4], deadline }, player, game }` |
| `answer` | `{ token, encounter_id, choice }` | `{ correct, points, score, level, player, game }` |
| `board` | `{ game_id? }` | `[{ name, score, score_at, place }]` (dự phòng khi Realtime lỗi) |
| `host.start` | `{ key }` | `{ game }` |
| `host.end` | `{ key }` | `{ top3 }` |
| `host.reset` | `{ key }` | `{ game }` — xoá players/encounters, về `lobby` |

**Quy tắc chọn quái khi gọi `next`:**

1. Nếu đang có encounter `open` và chưa quá hạn → trả lại chính encounter đó (chống mở nhiều trận).
2. Nếu encounter `open` đã quá hạn → chấm là **thua**, trừ 1 điểm, đóng, rồi tạo trận mới.
3. Nếu chưa có → chọn cấp theo 3.2, bốc câu kế tiếp trong bộ bài của cấp đó, tạo encounter với `deadline = now() + 15s`.

**Chấm ở `answer`:** sai thời điểm (quá hạn) → tính thua; đúng hạn → so `choice` với `correct`.

Toàn bộ trong một transaction; `games` row bị khoá khi chốt thắng để tránh 2 người cùng chạm 30.

---

## 8. Bảng xếp hạng (màn chiếu)

Mỗi dòng: **hạng · tên · điểm · `HH:mm:ss.SSS`**.

- Cập nhật qua Supabase Realtime, không cần F5, không polling.
- Top 1–3 phóng to, có huy hiệu; hạng 1 có hiệu ứng.
- Cột thời gian lấy `score_at`, format `HH:mm:ss.SSS` theo giờ máy chiếu.
- Khi `game.status = 'over'`: hiện lớp phủ **Top 3** (🥇🥈🥉) + tên, điểm, mốc thời gian.
- Không cần đăng nhập; chỉ đọc.

---

## 9. Giao diện đấu trường (2D)

Vẽ bằng **SVG + CSS**, không dùng file ảnh (không có ảnh AI, không cần host asset).

| Thành phần | Mô tả |
|---|---|
| Sân đấu | nền pixel 2 lớp, 3 dải màu theo cấp quái (xanh → tím → đỏ) |
| Người chơi | sprite pixel nhỏ bên trái, có animation chém khi trả lời đúng |
| Quái | 3 dạng: **Nhớt** (cấp 1), **Giáp** (cấp 2), **Trùm** (cấp 3, to gấp đôi, viền đỏ) |
| Thanh máu quái | 1 ô với Quái 1/2, 3 ô với Boss — chỉ để trang trí, kết quả do 1 câu quyết định |
| Đồng hồ | vòng tròn đếm ngược 15 s, đổi màu ở 5 s cuối |
| Câu hỏi | thẻ trắng, chữ 18–20 px; 4 nút A/B/C/D, điện thoại xếp 1 cột |
| HUD | điểm, chuỗi thắng, "Quái 2 gặp: 2/3" |
| Phản hồi | đúng: quái nổ + hạt + rung nhẹ; sai: màn hình đỏ + người chơi ngã |
| Âm thanh | WebAudio tự sinh (không file): chém, trúng, sai, boss, kết thúc; nút tắt tiếng |

---

## 10. Trường hợp biên

| Tình huống | Xử lý |
|---|---|
| Nhập tên trùng (khác hoa/thường, thừa khoảng trắng) | Từ chối, báo "Tên đã có người dùng" |
| F5 / rớt mạng | `token` trong localStorage → `resume`, giữ nguyên điểm và tiến trình |
| Đóng tab giữa trận | Không ai chấm; khi vào lại, encounter quá hạn bị tính thua (chỉ 1 lần) |
| Mở 2 tab | Tab sau nhận lại đúng encounter đang mở, không tạo trận mới |
| Trả lời khi game đã `over` | Từ chối `GAME_OVER` |
| 2 người cùng chạm 30 | Khoá `games` row trong transaction, người ghi trước thắng |
| Không ai chạm 30 | Giáo viên bấm **Kết thúc** |
| Điểm đang 0 mà thua | Vẫn 0 |
| Bảng xếp hạng mất realtime | Tự chuyển sang gọi `board` mỗi 1 s |

---

## 11. Kiểm thử chấp nhận

Sẽ viết test tự động chạy trên DB thật (Supabase local hoặc project test):

1. Nhập 60 câu → đúng 60, không trùng, `correct` phân bố 13–17 mỗi vị trí.
2. `join` 2 lần cùng tên → lần 2 nhận `NAME_TAKEN`.
3. `join` "  Lan  " và "lan" → trùng.
4. 3 trận Quái 1 thắng → trận 4 là Quái 2, `streak=0`, `count=1`.
5. Thua Quái 2 → `count` vẫn tăng (đề ghi "đã gặp").
6. Gặp Quái 2 lần 3 → trận kế là Boss; xong Boss (thắng & thua) → `count=0`, quay lại Quái 1.
7. Trả lời sau `deadline` → tính thua, `-1`.
8. Trả lời 2 lần cùng `encounter_id` → lần 2 bị từ chối.
9. Điểm 0 mà thua → vẫn 0.
10. Chạm 30 → `game.status='over'` trong < 200 ms, board hiện Top 3 đúng thứ tự.
11. Hai người cùng 28 điểm: người đạt 28 sớm hơn xếp trên.
12. `score` gửi từ client bị bỏ qua (chỉ `choice` được đọc).

---

## 12. Kế hoạch thi công

| Bước | Việc | Xong khi |
|---|---|---|
| 1 | Script bóc docx → `questions.sql` (60 câu, xáo đáp án) | test 1 pass |
| 2 | Schema + RLS + Realtime | `supabase db push` chạy sạch |
| 3 | Edge Function `api` (join/resume/next/answer/host) | test 2–12 pass |
| 4 | Frontend: `/` join, `/play/` đấu trường | chơi được 1 ván |
| 5 | `/board/` + `/host/` | 2 người 2 máy thấy điểm nhảy |
| 6 | Deploy + test 2 thiết bị thật | link chạy được ngoài mạng |

---

## 13. Cần bạn cung cấp

1. **Project Supabase** (free): tạo tại supabase.com → gửi mình `Project URL` + `anon key`.
   `service_role key` chỉ đặt trong Edge Function secrets, không nằm trong file frontend.
2. **Mật khẩu host** (để vào `/host/`) — hoặc để mình dùng `0001` như lần trước.
3. Xác nhận mục **4.1** (Quái 1 dùng câu 1–40).
