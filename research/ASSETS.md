# Bảng chọn sprite — Kenney Tiny Dungeon / Tiny Battle (CC0)

Không đoán theo tên file (file chỉ có `tile_0000.png`). Mình dựng contact sheet 10× rồi
**nhìn trực tiếp** để xác định từng ô:

- `research/tiny-dungeon-contact.png` — toàn bộ 132 tile
- `research/tiny-battle-contact.png` — toàn bộ 198 tile
- `research/tiny-dungeon-zoom.png` — phóng 10× vùng 84–131 (nhân vật, quái, vũ khí)

---

## 1. Nhân vật người chơi

| Tile | Mô tả | Dùng cho |
|---|---|---|
| `tile_0098.png` | Bé trai tóc nâu, áo xanh nhạt | **Nhân vật chính (mặc định)** |
| `tile_0099.png` | Bé gái tóc dài, áo tím | Biến thể chọn giới tính |
| `tile_0112.png` | Cung thủ tóc xanh, áo xanh lá | Biến thể "class cung thủ" |
| `tile_0088.png` | Bé gái tóc ngắn | Biến thể |

Tất cả **16×16**, hướng nhìn chính diện (3/4 xuống), không có frame animation đi bộ —
chỉ 1 khung. Hoạt ảnh phải tạo bằng **tween** (nhún, nghiêng, lắc) chứ không phải sprite sheet.

## 2. Quái theo cấp

| Cấp | Tile | Mô tả | Cách hiển thị |
|---|---|---|---|
| **Quái 1 — Nhớt** | `tile_0108.png` | Slime xanh lá, có 2 mắt | 4× (64×64), nhún lên xuống |
| **Quái 2 — Quỷ lửa** | `tile_0120.png` | Sinh vật cam có sừng + cánh | 5× (80×80), lơ lửng |
| **Boss — Nhện khổng lồ** | `tile_0122.png` | Nhện 8 chân, thân nâu | **7× (112×112)**, viền đỏ, rung |

Phương án thay thế nếu bạn thích hướng khác:

| Vai | Tile khác | Ghi chú |
|---|---|---|
| Quái 2 | `tile_0110.png` | Cua đỏ / quỷ cua — dữ hơn nhưng giống tông Boss |
| Quái 2 | `tile_0121.png` | Ma trắng — hợp theme "sự cố điện" |
| Boss | `tile_0123.png` | Cua cát lớn — to nhưng hiền |
| Boss | `tile_0084.png` | Pháp sư tím — không hợp làm quái |

## 3. Vật phẩm & UI

| Tile | Nội dung | Dùng cho |
|---|---|---|
| `tiny-battle/tile_0196.png` | **Trái tim đỏ** | Thanh máu / mạng |
| `tiny-battle/tile_0191..0200.png` | Chữ số 0–9 | Điểm số kiểu pixel |
| `tile_0114..0117.png` | Bình thuốc xanh/đỏ/xanh dương | Hiệu ứng hồi máu khi thắng |
| `tile_0103..0107.png` | Dao, kiếm | Hiệu ứng chém |
| `tile_0117..0119.png` | Búa, rìu | Hiệu ứng đòn nặng của Boss |

## 4. Nền sân đấu

| Tile | Nội dung |
|---|---|
| `tile_0048..0053.png` | Sàn cát (6 biến thể) — dùng làm nền arena, lặp 8×5 |
| `tile_0014.png` | Tường đá xám — viền trên |
| `tile_0026.png` | Tường gạch nâu — viền dưới |

Gợi ý: arena 640×360 px, mỗi ô 16 px ⇒ 40×22 ô. Chỉ cần 2–3 tile lặp là đủ, không cần tilemap engine.

## 5. Điều cần biết trước khi dùng

1. **Không có animation frame** — chỉ sprite tĩnh. Mọi chuyển động phải làm bằng tween/scale/rotation.
2. **Không có sprite quái "to"** — Boss phải phóng to 7×, sẽ hơi vỡ nét; bật `imageSmoothingEnabled = false` để giữ pixel sắc.
3. **Bộ Tiny Dungeon không có trái tim** — lấy từ Tiny Battle `tile_0196`.
4. **Bảng màu gốc**: nâu đỏ `#5a3a2e`, cát `#e8b06a`, xanh slime `#4cd6a0`, đỏ `#e04a3a`.
   Dùng đúng 4 màu này cho UI để không lệch tông.
5. Toàn bộ là **CC0** — dùng thương mại, không cần ghi công (nhưng giữ file `licenses/CC0-1.0.txt`).
