/**
 * Bản deploy có thật sự là mã mới nhất trong repo? (CDN từng giữ JS cũ 10 phút)
 *
 *   node tools/check-deploy.mjs
 *   BASE=https://... node tools/check-deploy.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE || "https://dau-truong-trac-nghiem.onrender.com").replace(/\/+$/, "");
const HERE = path.dirname(fileURLToPath(import.meta.url));

const FILES = [
  ["/js/play.js", "app/js/play.js"],
  ["/js/board.js", "app/js/board.js"],
  ["/js/join.js", "app/js/join.js"],
  ["/js/device.js", "app/js/device.js"],
  ["/css/app.css", "app/css/app.css"],
  ["/", "app/index.html"],
  ["/board", "app/board.html"],
  ["/host", "app/host.html"],
];

let bad = 0;
for (const [url, local] of FILES) {
  const res = await fetch(`${BASE}${url}`, { headers: { "cache-control": "no-cache" } });
  const live = await res.text();
  const mine = fs.readFileSync(path.join(HERE, "..", local), "utf8");
  // So nội dung đã bỏ khoảng trắng đầu/cuối (server không sửa gì khác)
  const same = live.trim() === mine.trim();
  if (!same) {
    bad += 1;
    console.log(`  ✗ ${url} KHÁC bản trong repo (live ${live.length} ký tự, repo ${mine.length})`);
  } else {
    console.log(`  ✓ ${url}`);
  }
}

const h = await (await fetch(`${BASE}/health`)).json();
console.log(`  health: uptime ${h.uptime}s | ${h.questions} câu | mã yếu: ${h.hostCodeWeak}`);
console.log(bad ? `\n${bad} file trên server KHÔNG khớp repo — deploy chưa xong hoặc CDN còn cache.`
  : "\nBản deploy khớp đúng mã trong repo.");
process.exit(bad ? 1 : 0);
