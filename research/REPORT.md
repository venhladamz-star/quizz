# Nghiên cứu: công cụ làm game 2D cho AI agent (free, đẹp)

Ngày: 13/12/2026 · Phạm vi: engine web 2D, hệ sinh thái agent-skill/MCP, asset miễn phí, rủi ro realtime.
Đơn vị đo: số liệu GitHub/npm **lấy trực tiếp trong phiên này**, không chép từ blog.

---

## 1. Tiêu chí chấm

| # | Tiêu chí | Vì sao |
|---|---|---|
| 1 | **Agent viết đúng code** — tài liệu/API ổn định, có huấn luyện tốt | Agent tự code, không có người sửa từng dòng |
| 2 | **Miễn phí thật** — MIT/BSD/CC0, không tính phí theo phút | Yêu cầu cứng của bạn |
| 3 | **Đẹp** — có tween, hạt, filter, shader, camera | Game phải "đã tay" chứ không phải form HTML |
| 4 | **Chạy điện thoại + laptop, không cài app** | Lớp học dùng máy lẫn lộn |
| 5 | **Nhẹ** — mạng 4G trong lớp | Tải chậm là mất bài |
| 6 | **Có sẵn asset CC0** | Không tự vẽ 130 sprite |

---

## 2. Số liệu engine (đo trong phiên này)

| Engine | Phiên bản | Giấy phép | ★ GitHub | npm/tuần | Loại | Kích thước |
|---|---|---|---|---|---|---|
| **Phaser** | **4.3.0** | **MIT** | 41.035 | **841.440** | Framework đầy đủ | 1,5 MB (dist) |
| **PixiJS** | **8.23.0** | **MIT** | **49.099** | **2.113.267** | Renderer thuần | ~450 KB |
| **Kaplay** | 3001.x | MIT | 1.861 | 14.303 | Micro-framework | ~40 KB |
| **Excalibur** | 0.3x | BSD-2 | 2.397 | 13.041 | Framework TS | ~300 KB |
| **melonJS** | 17.x | MIT | 6.556 | 3.392 | Framework + Tiled | ~200 KB |
| **Cocos Creator** | 3.8.8 | MIT (COCOS 4, 1/2026) | 9.986 | — | Engine + editor | ~1 MB core |
| **Godot** | 4.x | MIT | 122.048 | — | Engine native→WASM | ~30 MB |
| **Defold** | 1.9x | giấy phép riêng (free) | 6.523 | — | Engine Lua | ~1,1 MB |

Đọc bảng này ra 3 điều:

1. **PixiJS thắng tuyệt đối về độ phổ biến** (2,1 triệu lượt tải/tuần) nhưng nó **chỉ vẽ**, không có game loop, physics, scene, audio. Tự viết hết.
2. **Phaser 4 là framework 2D hoàn chỉnh nhất** đang được dùng thật; v4.0 "Caladan" phát hành 10/4/2026, v4.3.0 là bản hiện tại — vẫn MIT (đã mở `LICENSE.md` trong repo, xác nhận).
3. **Kaplay/Excalibur/melonJS** đều tốt nhưng cộng đồng nhỏ hơn 50–150 lần ⇒ agent ít gặp trong dữ liệu huấn luyện ⇒ viết sai API nhiều hơn.

---

## 3. Điểm quyết định: engine nào "agent-friendly" nhất

Đây là phần ít bài review nào nói, nhưng là yếu tố số 1 với bạn.

| Yếu tố | Phaser 4 | PixiJS 8 |
|---|---|---|
| Skill/MCP chính thức cho agent | Có, nhưng **Game Agent MCP tính tiền $0.01/phút build** trên cloud Phaser | **25 skill chính thức, MIT, miễn phí** (`npx skills add pixijs/pixijs-skills`) |
| Tài liệu dạng `llms.txt` | Có | Có (`pixijs.com/llms`, `pixijs.download`) |
| Số skill trong repo chính thức | — | 403★, cập nhật 11/12/2026, có `pixijs`, `pixijs-3d`, `pixijs-sound` |
| Có sẵn physics/audio/scene/tween | **Có** | Không (phải tự viết hoặc thêm `@pixi/sound`, `@pixi/ui`) |
| Agent hay viết sai vì API cũ | Thấp (v3→v4 gần như giữ API) | **Cao** (agent hay viết cú pháp v7; đây chính là lý do họ làm skill) |

**Kết luận thực dụng:** game của bạn **không cần physics** (không nhảy, không va chạm) — nó là một sân khấu 2D có sprite, tween, hạt, và UI. Nhưng Phaser cho sẵn đúng những thứ đó trong 1 file, còn PixiJS bắt tự dựng. Với một agent làm trong 2–3 ngày, **Phaser 4 tiết kiệm nhiều code hơn** phần lợi mà skill của PixiJS mang lại.

> ⚠️ Cảnh báo giấy phép: bản **Phaser AE** (Agent Edition, runtime của Game Agent cloud) dùng **PolyForm Shield** — *không* miễn phí cho mọi trường hợp. Bản `phaser` trên npm (4.3.0) là **MIT**, dùng bản này.

---

## 4. Hệ sinh thái "skill cho agent" (đã tải về)

| Tài nguyên | Nội dung | Giấy phép | Trạng thái |
|---|---|---|---|
| `github/awesome-copilot` → `skills/game-engine` | Skill 6 file: vòng lặp game, va chạm, sprite, tilemap, input, audio, multiplayer WebRTC + template platformer/maze/breakout | MIT (repo 42.088★) | **Đã tải** vào `research/tools/agent-skill-game-engine/` |
| `pixijs/pixijs-skills` | 25 skill chính thức cho PixiJS v8 | MIT | Đã xác minh, chưa tải (cài bằng `npx skills add`) |
| `gameskill.dev` | Skill + 28 "Live Lab" miễn phí về game feel (hit-stop, i-frame, attack queue), 3 kit web game (Hit Juice, Screen Transition, Game UI) | MIT (kit) | Đã đọc, chưa tải |
| Phaser Game Agent MCP | Agent tự dựng game qua cloud Phaser | **Tính phí theo phút** | Loại — không đáp ứng "free" |
| NotebookLM (MCP) | Dùng để tổng hợp chéo 5 nguồn | — | **Đã dùng**, notebook `a1560ccc…` |

**Điều đáng chú ý:** hệ sinh thái skill cho game đang **rất mới và phân mảnh** — phần lớn repo skill mới tạo giữa 2026, vài repo 0 commit sau ngày đầu. Đừng tin skill mù; đọc `SKILL.md` trước khi cho agent dùng.

---

## 5. Asset miễn phí — đã tải về máy (CC0)

| Bộ | Nội dung | Số file | Dung lượng | Giấy phép |
|---|---|---|---|---|
| **Kenney Tiny Dungeon** | 130 tile 16×16: nhân vật, quái, vũ khí, bình máu, nền, tường | 132 | 23 KB | **CC0** |
| **Kenney Tiny Battle** | 198 tile 16×16: lính 4 màu, thuyền, cờ, **trái tim**, chữ số | 198 | 37 KB | **CC0** |
| **Kenney Monster Builder** | 356 mảnh ghép quái (tay/chân/thân) | 356 | 566 KB | **CC0** |
| **Be Vietnam Pro** (Google Fonts) | Font **có đủ dấu tiếng Việt**, 3 độ đậm, subset `vietnamese` | 6 woff2 | 101 KB | **OFL 1.1** |

Tổng: **686 file asset, 626 KB** — nhẹ hơn một tấm ảnh JPEG. Không có ảnh AI, không cần host ảnh.

### 5.1 Đã soi từng tile để chọn sprite (xem `ASSETS.md`)

Điểm quan trọng: bộ Kenney đánh số `tile_0000.png … tile_0131.png` **không có tên gọi**. Mình đã dựng bảng contact sheet 10× phóng to và nhìn trực tiếp để chọn đúng sprite, thay vì đoán.

---

## 6. Rủi ro kỹ thuật khi làm game realtime trên web

Phần này NotebookLM **không trả lời được** (nguồn không nói về multiplayer). Mình bổ sung từ phân tích riêng:

| Rủi ro | Mức | Cách chặn |
|---|---|---|
| Điện thoại vào wifi lớp yếu → rớt giữa câu | **Cao** | Đồng hồ tính ở server, không ở client; cho resume bằng token |
| 40–60 máy cùng mở 1 lúc | Trung bình | Static file + CDN; không có server game phải chịu tải |
| Trình duyệt cũ không có WebGL2 | Thấp | Phaser có fallback Canvas |
| HS mở F12 sửa điểm | **Cao** nếu chấm ở client | Chấm ở server (Supabase Edge Function) — đã có trong SPEC |
| Tiếng Việt bị lỗi dấu | Trung bình | Dùng font có subset `vietnamese`, không dùng font pixel thiếu dấu |
| Máy chiếu 1024×768 | Trung bình | Thiết kế bảng xếp hạng theo bội số 8, chữ ≥ 40 px |
| Tải trang lần đầu chậm | Trung bình | Phaser 1,5 MB ⇒ dùng bản minified + cache, hoặc Kaplay 40 KB nếu cắt tính năng |

---

## 7. Ba phương án để bạn chọn

### Phương án A — Phaser 4 + asset Kenney (khuyến nghị)

| | |
|---|---|
| Công cụ | Phaser 4.3.0 (MIT) + Tiny Dungeon/Tiny Battle (CC0) + Be Vietnam Pro (OFL) |
| Đẹp | Tween, hạt, camera shake, filter — có sẵn |
| Nhẹ | ~1,5 MB framework + 0,6 MB asset, nén còn ~450 KB |
| Thời gian | **2–3 ngày** cho bản chơi được |
| Rủi ro | Thấp; tài liệu nhiều nhất, agent viết đúng nhất |
| Phí | **0 đ** |

### Phương án B — PixiJS 8 + 25 skill chính thức

| | |
|---|---|
| Công cụ | PixiJS 8.23.0 (MIT) + `pixijs-skills` (MIT) |
| Đẹp | Nhanh nhất, filter/shader mạnh nhất |
| Nhẹ | ~450 KB, nhỏ hơn Phaser 3 lần |
| Thời gian | **3–4 ngày** (phải tự viết game loop, scene, audio) |
| Rủi ro | Trung bình; agent dễ viết cú pháp v7 nếu không nạp skill |
| Phí | **0 đ** |

### Phương án C — HTML/CSS thuần + Web Animations

| | |
|---|---|
| Công cụ | Không engine, chỉ DOM/SVG + CSS |
| Đẹp | Đủ đẹp nếu làm kỹ (đổ bóng, pixel font, CSS animation) |
| Nhẹ | **~50 KB**, tải tức thì |
| Thời gian | **1–2 ngày** |
| Rủi ro | Hiệu ứng hạt/rung sẽ phải tự viết; khó lên "game" thật |
| Phí | **0 đ** |

**Bảng chọn nhanh:**

| Nếu bạn muốn | Chọn |
|---|---|
| Game trông như game thật, có hiệu ứng đánh | **A** |
| Nền tảng để sau này làm nhiều game khác, tối ưu render | **B** |
| Chỉ cần đẹp–nhanh–nhẹ, không cần "game engine" | **C** |

---

## 8. Điều mình **không** tìm được (nói thẳng)

| Nguồn | Kết quả |
|---|---|
| Reddit (`reddit.com/r/gamedev/search.json`) | **Bị chặn** — trả HTML thay JSON, không có quyền truy cập ẩn danh |
| Bilibili API | **Bị chặn** — trả trang chặn, cần đăng nhập/cookie |
| X/Twitter | Chỉ đọc được qua kết quả tìm kiếm gián tiếp (1 tweet của PixiJS về skills) |
| Discord / Telegram | Không có kênh công khai nào index được |
| Facebook / Instagram / LinkedIn | Không truy cập được không đăng nhập |

Bù lại, mình dùng được: **GitHub API** (số liệu thật), **Hacker News Algolia API** (thảo luận thật), **npm registry** (lượt tải thật), tài liệu chính thức của Phaser/PixiJS/Kenney, báo kỹ thuật Trung (Baidu Cloud) và Nga (Habr) về chọn engine.

---

## 9. Tài nguyên đã tải về (trong folder phiên này)

```
điện/dau-truong-trac-nghiem/research/
├── REPORT.md                     ← file này
├── SOURCES.md                    ← danh sách nguồn + nguồn nào bị chặn
├── ASSETS.md                     ← bảng chọn sprite (kèm số tile)
├── LICENSES.md                   ← giấy phép từng file đã tải
├── tiny-dungeon-contact.png      ← ảnh soi 132 tile
├── tiny-battle-contact.png       ← ảnh soi 198 tile
├── tiny-dungeon-zoom.png         ← ảnh soi 10× nhân vật/quái
├── tools/
│   ├── phaser.min.js             ← Phaser 4.3.0, 1,5 MB
│   ├── fonts/                    ← Be Vietnam Pro (6 file, có dấu tiếng Việt)
│   └── agent-skill-game-engine/  ← skill game-engine của awesome-copilot (6 file)
├── assets/
│   ├── tiny-dungeon/             ← 132 file CC0
│   ├── tiny-battle/              ← 198 file CC0
│   └── monster-builder-pack/     ← 356 file CC0
└── licenses/                     ← MIT, OFL, CC0 (bản gốc)
```
