/**
 * Chạy toàn bộ kiểm thử trên một server ĐÃ DEPLOY (domain thật), không phải localhost.
 *
 *   node tools/run-remote.mjs https://ten.onrender.com [ma-host]
 *
 * hoặc:  BASE=https://... HOST_CODE=1234 node tools/run-remote.mjs
 *
 * Khác run-all.mjs: không tự bật server, dùng đúng server đang chạy ngoài kia.
 * Mọi suite đọc giới hạn thời gian từ /health nên chạy được với cấu hình nào cũng đúng.
 */

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.argv[2] || process.env.BASE || "").replace(/\/+$/, "");
const KEY = process.argv[3] || process.env.HOST_CODE || "";

if (!BASE) {
  console.error("Dùng: node tools/run-remote.mjs https://ten.onrender.com [ma-host]");
  process.exit(2);
}

function run(file, env) {
  return new Promise((resolve) => {
    const started = Date.now();
    let out = "";
    const proc = spawn(process.execPath, [path.join(HERE, file)], {
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    proc.stdout.on("data", (d) => { out += d.toString(); });
    proc.stderr.on("data", (d) => { out += d.toString(); });
    proc.on("exit", (code) => resolve({ file, code, ms: Date.now() - started, out }));
  });
}

async function main() {
  // Kiểm tra server sống và đúng là app này trước khi chạy 10 bộ test.
  let health;
  try {
    const res = await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(20000) });
    health = await res.json();
  } catch (err) {
    console.error(`\n  Không gọi được ${BASE}/health — ${err.message}`);
    console.error("  (Render free ngủ sau 15 phút: mở trang trong trình duyệt trước rồi chạy lại.)\n");
    process.exit(1);
  }
  if (!health.ok || !health.questions) {
    console.error(`\n  ${BASE}/health trả dữ liệu lạ: ${JSON.stringify(health)}\n`);
    process.exit(1);
  }

  console.log(`\n  server : ${BASE}`);
  console.log(`  cấu hình: ${health.questions} câu · ${health.limitMs} ms/câu · mục tiêu ${health.target} điểm`);
  console.log(`  uptime : ${health.uptime}s\n`);

  const env = { BASE, FAST: BASE, HOST_CODE: KEY, LIMIT_MS: String(health.limitMs) };
  const suites = [
    "test-rules.mjs", "test-ui.mjs", "test-levels.mjs", "test-host.mjs",
    "test-reboot.mjs", "test-finish.mjs", "test-resume.mjs",
    "test-links.mjs", "test-security.mjs", "test-4g.mjs", "test-load.mjs", "test-device.mjs", "test-viewports.mjs", "test-edge.mjs", "test-offline.mjs", "test-lesson.mjs",
  ];

  const results = [];
  for (const file of suites) {
    process.stdout.write(`  chạy ${file.padEnd(20)}`);
    const r = await run(file, env);
    results.push(r);
    console.log(r.code === 0 ? `✓  ${(r.ms / 1000).toFixed(1)}s` : `✗  ${(r.ms / 1000).toFixed(1)}s`);
  }

  console.log("\n  ── TỔNG KẾT ──────────────────────────────");
  let failed = 0;
  for (const r of results) {
    if (r.code !== 0) failed += 1;
    console.log(`  ${r.code === 0 ? "✓" : "✗"} ${r.file}`);
    if (r.code !== 0) console.log(r.out.split("\n").slice(-25).join("\n"));
  }
  const total = (results.reduce((s, r) => s + r.ms, 0) / 1000).toFixed(1);
  console.log(`\n  ${results.length - failed}/${results.length} bộ pass · ${total}s`);
  console.log(`  server: ${BASE}\n`);
  if (failed) process.exit(1);
}

main().catch((err) => { console.error(err); process.exit(1); });
