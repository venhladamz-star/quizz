# Giấy phép của mọi thứ đã tải về

Nguyên tắc: **mỗi tài nguyên tải về phải có file giấy phép gốc đi kèm** trong `licenses/`.
Không có giấy phép = không dùng.

---

## 1. Engine

| File | Phiên bản | Giấy phép | File giấy phép | Ghi chú |
|---|---|---|---|---|
| `tools/phaser.min.js` | **4.3.0** | **MIT** | `licenses/phaser-MIT.md` | Tải từ `cdn.jsdelivr.net/npm/phaser@4.3.0/dist/phaser.min.js`. Dùng thương mại tự do. |
| `lib/phaser.min.js` (khi build) | 4.3.0 | MIT | | Cùng file, chỉ đặt lại chỗ |

**Không dùng:** Phaser AE (Agent Edition) — PolyForm Shield, hạn chế thương mại.
**Không dùng:** Phaser Game Agent cloud — tính phí theo phút.

---

## 2. Asset hình (CC0 1.0 — phạm vi công cộng)

| Thư mục | Nguồn | Số file | Giấy phép | Ghi công |
|---|---|---|---|---|
| `assets/tiny-dungeon/` | Kenney, "Tiny Dungeon", 5/7/2022 | 132 | **CC0 1.0** | Không bắt buộc |
| `assets/tiny-battle/` | Kenney, "Tiny Battle" | 198 | **CC0 1.0** | Không bắt buộc |
| `assets/monster-builder-pack/` | Kenney, "Monster Builder Pack" | 356 | **CC0 1.0** | Không bắt buộc |

Nguồn tải: mirror GitHub `shorepine/kenney` (bản sao nguyên vẹn bộ asset CC0 của kenney.nl),
vì `kenney.nl` chặn tải bằng script. Giấy phép gốc: `licenses/CC0-1.0.txt`.

Nên vẫn ghi credit trong file `CREDITS.md` của game — không bắt buộc nhưng lịch sự và giúp tra cứu sau này.

---

## 3. Font

| File | Nguồn | Giấy phép | Ghi chú |
|---|---|---|---|
| `tools/fonts/bvp-{400,600,800}-{vi,latin}.woff2` | Be Vietnam Pro, Google Fonts | **OFL 1.1** | `licenses/be-vietnam-pro-OFL.txt` |

OFL cho phép dùng thương mại, nhúng vào web, chỉ cấm bán lại font dưới tên khác.
**Bắt buộc:** nếu sửa font thì phải đổi tên. Không sửa ⇒ giữ nguyên.

Điểm quan trọng: Be Vietnam Pro có **subset `vietnamese`** — đủ dấu cho tiếng Việt.
Font pixel (Press Start 2P, Pixelify Sans) **không có dấu tiếng Việt** ⇒ chỉ dùng cho số/ký hiệu,
không dùng cho câu hỏi.

---

## 4. Skill / tài liệu cho agent

| Thư mục | Nguồn | Giấy phép | Ghi chú |
|---|---|---|---|
| `tools/agent-skill-game-engine/` | `github/awesome-copilot` → `skills/game-engine` | **MIT** | `licenses/awesome-copilot-MIT.txt` |
| (chưa tải) `pixijs/pixijs-skills` | PixiJS chính thức, 25 skill | **MIT** | `licenses/pixijs-skills-MIT.txt` |

Dùng nội dung các skill này để **hướng dẫn agent**, không copy nguyên văn vào sản phẩm.

---

## 5. Tài liệu nghiên cứu trong thư mục này

`REPORT.md`, `SOURCES.md`, `ASSETS.md`, `LICENSES.md`: do mình viết trong phiên này.
Số liệu trích từ API công khai, ghi rõ nguồn ở `SOURCES.md`. Không có nội dung copy nguyên văn
từ trang có bản quyền.

---

## 6. Checklist trước khi phát hành

- [ ] Giữ nguyên `licenses/` trong repo
- [ ] Thêm `CREDITS.md`: Kenney (CC0), Be Vietnam Pro (OFL), Phaser (MIT)
- [ ] Không dùng ảnh AI trong bộ asset (yêu cầu của bạn từ trước)
- [ ] Không dùng Phaser AE / Game Agent cloud (không free)
- [ ] Kiểm tra `phaser.min.js` vẫn là 4.3.0 MIT trước khi build
