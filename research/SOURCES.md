# Nguồn đã dùng (và nguồn bị chặn)

Ghi ngày truy cập: **13/12/2026**. Mọi con số trong `REPORT.md` đo trực tiếp từ các API dưới đây.

---

## A. Nguồn đo được bằng API (số liệu thật)

| Nguồn | Endpoint | Lấy được gì |
|---|---|---|
| GitHub REST | `api.github.com/repos/{owner}/{repo}` | ★, giấy phép, ngôn ngữ, thời điểm push cuối |
| GitHub Tree | `api.github.com/repos/…/git/trees/main?recursive=1` | danh sách file (dùng để tìm skill, tile) |
| GitHub Search | `api.github.com/search/repositories` | tìm mirror asset CC0 |
| npm registry | `registry.npmjs.org/{pkg}/latest` | phiên bản + `license` thực tế |
| npm downloads | `api.npmjs.org/downloads/point/last-week/{pkg}` | lượt tải/tuần |
| Hacker News | `hn.algolia.com/api/v1/search` | thảo luận thật về Phaser/PixiJS/engine |

**Kết quả HN đáng chú ý:**

| Điểm | Bình luận | Tiêu đề |
|---|---|---|
| 425 | 67 | Show HN: personal website as Pokémon-style minigame using Phaser 3 |
| 349 | 59 | Phaser 3.0: HTML5 game framework |
| 232 | 55 | Phaser – free open-source HTML5 game framework |
| 193 | 102 | Show HN: Canvas engines performance comparison – PixiJS, Two.js, Paper.js |
| 18 | 1 | PixiJS V8 launches |

Không có thảo luận HN nào đáng kể về "AI agent làm game" (các bài đều 1–10 điểm) ⇒ **lĩnh vực này còn quá mới để có đồng thuận cộng đồng**. Đừng dựa vào "trending" ở đây.

---

## B. Tài liệu chính thức (đọc trực tiếp)

| # | URL | Nội dung dùng |
|---|---|---|
| 1 | https://raw.githubusercontent.com/phaserjs/phaser/master/LICENSE.md | Xác nhận **MIT**, "Copyright (c) 2026 Richard Davey, Phaser Studio Inc." |
| 2 | https://phaser.io/news/2026/07/phaser-game-agent-mcp-setup | Game Agent MCP: cài free, **build tính $0.01/phút** |
| 3 | https://pixijs.com/llms | 25 skill chính thức + `llms.txt` + cài bằng `npx skills add` |
| 4 | https://pixijs.com/blog/june-2026 | Skill ship kèm npm từ v8.19.0 (`node_modules/pixi.js/skills/`) |
| 5 | https://github.com/pixijs/pixijs-skills | 403★, MIT, cập nhật 11/12/2026 |
| 6 | https://kenney.nl/assets/tiny-dungeon | 130 asset 16×16, **CC0**, phát hành 5/7/2022 |
| 7 | https://github.com/github/awesome-copilot (skills/game-engine) | Skill game-engine, 42.088★, MIT |
| 8 | https://gameskill.dev | Skill + Live Lab game feel, kit MIT |
| 9 | https://safeexambrowser.org/download_en.html | (từ phiên trước) SEB chỉ có Windows/macOS/iOS |

---

## C. Bài phân tích kỹ thuật (đọc để đối chiếu, không chép số)

| URL | Ngôn ngữ | Điểm rút ra |
|---|---|---|
| https://www.playfox.org/news/html5-engine-2026 | EN | Phaser 4.0 "Caladan" 10/4/2026; PixiJS 8 khuyến nghị WebGL cho production; Kaplay cho jam |
| https://app.cinevva.com/guides/web-game-engines-comparison | EN | Bảng kích thước: Phaser ~500 KB, PixiJS ~200 KB, Defold ~1,14 MB |
| https://www.pistack.xyz/posts/2026-08-18-phaser-vs-pixijs-vs-kaboom-javascript-game-engine-comparison | EN | Phaser 345 KB gzip; Kaboom v3000 **không còn maintain** |
| https://cloud.baidu.com/article/9877622 | **中文** | Chọn engine: H5 casual 1–2 người → **Phaser**; đa nền tảng/3D → **Cocos Creator**; chỉ cần render → **PixiJS** |
| https://bayes-second-brain.vercel.app/game-stack-blog | **中文** | "Phaser = framework nhẹ, Cocos = engine đầy đủ, PixiJS = công cụ render" — đừng so sánh khác tầng |
| https://habr.com/ru/articles/741086 | **RU** | Tác giả chọn PixiJS vì "thư viện 2D phổ biến nhất, được duy trì"; giải thích Canvas 2D vs WebGL |
| https://combos.converge.ai/blog/cocos-game-engine | EN | Cocos Creator 3.8.8; **COCOS 4 tách riêng, MIT, 1/2026**; cộng đồng phần lớn tiếng Trung |

---

## D. Nguồn bị chặn (không truy cập được)

| Nền tảng | Lý do | Ảnh hưởng |
|---|---|---|
| Reddit (`/search.json`) | Trả HTML thay JSON, chặn ẩn danh | Không lấy được ý kiến r/gamedev |
| Bilibili (`api.bilibili.com/x/web-interface/search`) | Trả trang chặn, cần cookie/đăng nhập | Không đếm được video tiếng Trung |
| X / Twitter | Không có API công khai miễn phí | Chỉ 1 tweet của @PixiJS qua kết quả tìm kiếm |
| Discord / Telegram | Không index công khai | — |
| Facebook / Instagram / LinkedIn | Cần đăng nhập | — |
| kenney.nl (curl trực tiếp) | Trả 7 byte (chặn bot) | Phải lấy asset qua mirror GitHub CC0 |
| Phaser, PixiJS (curl trang chủ) | Trả về nội dung rỗng | Dùng `git`/raw.githubusercontent thay thế |

Ghi chú: không dùng cách vượt kiểm soát truy cập. Nguồn nào chặn thì bỏ, ghi lại ở đây.

---

## E. NotebookLM (MCP)

- Notebook: **"Game 2D cho agent — nghiên cứu 2026"**
- ID: `a1560ccc-a7eb-4d10-8207-59ba2bf9677c`
- URL: https://notebook.google.com/notebook/a1560ccc-a7eb-4d10-8207-59ba2bf9677c
- Nguồn đã nạp: playfox (engine 2026), Phaser Game Agent MCP, gameskill.dev, Kenney Tiny Dungeon, PixiJS
- Giá trị thực tế: **phát hiện cảnh báo giấy phép Phaser AE (PolyForm Shield)** và việc PixiJS có 25 skill chính thức — hai điểm mình đã kiểm chứng lại bằng nguồn gốc.
- Hạn chế: NotebookLM **không có nguồn nào về multiplayer realtime**, nên phần rủi ro mạng trong `REPORT.md` là phân tích riêng, không phải trích dẫn.
