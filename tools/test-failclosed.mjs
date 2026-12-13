/**
 * Chứng minh chế độ fail-closed hoạt động: khởi động server KHÔNG đặt HOST_CODE,
 * đọc mã ngẫu nhiên từ log, rồi dùng chính mã đó để điều khiển.
 *
 *   node tools/test-failclosed.mjs
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const PORT = Number(process.env.FC_PORT || 8282);
const BASE = `http://127.0.0.1:${PORT}`;

let pass = 0;
let fail = 0;
const check = (n, c, d = "") => {
  if (c) { pass += 1; console.log(`  ✓ ${n} ${d}`); }
  else { fail += 1; console.log(`  ✗ ${n} ${d}`); }
};

const env = { ...process.env, PORT: String(PORT) };
delete env.HOST_CODE;

const proc = spawn(process.execPath, [path.join(ROOT, "server", "server.mjs")], {
  env, stdio: ["ignore", "pipe", "pipe"],
});

let log = "";
const codeFromLog = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("không thấy mã trong log sau 15s")), 15000);
  proc.stdout.on("data", (d) => {
    log += d.toString();
    const m = log.match(/MÃ ĐIỀU KHIỂN:\s*(\S+)/);
    if (m) { clearTimeout(timer); resolve(m[1]); }
  });
  proc.stderr.on("data", (d) => { log += d.toString(); });
});

async function waitHealth() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return r.json();
    } catch { /* chưa lên */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}

const api = (action, payload = {}) => fetch(`${BASE}/api`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ action, ...payload }),
}).then((r) => r.json());

async function main() {
  const health = await waitHealth();
  check("server khởi động được khi KHÔNG đặt HOST_CODE", !!health);
  check("/health báo mã là do máy sinh", health && health.hostCodeGenerated === true,
    String(health && health.hostCodeGenerated));

  const code = await codeFromLog;
  check("có in mã ra log", !!code, code);
  check("mã không phải 0001", code !== "0001");
  check("mã đủ dài (>= 10 ký tự)", code.length >= 10, String(code.length));

  const legacy = await api("host.reset", { key: "0001" });
  check("mã cũ 0001 bị từ chối", legacy.code === "BAD_KEY", JSON.stringify(legacy));

  const real = await api("host.reset", { key: code });
  check("mã sinh ra dùng được", real.ok === true, JSON.stringify(real).slice(0, 80));

  // chơi thử một ván bằng mã đó
  const j = await api("join", { name: "FailClosed" });
  const started = await api("host.start", { key: code });
  const next = await api("next", { token: j.token });
  check("bắt đầu ván và nhận câu hỏi bình thường",
    started.ok === true && next.ok === true && next.encounter?.opts?.length === 4,
    `status ${started.ok}, câu ${next.ok}`);

  await api("host.reset", { key: code });
  console.log(`\n${pass} pass, ${fail} fail`);
}

try {
  await main();
} catch (err) {
  console.error("  lỗi:", err.message);
  console.error(log.split("\n").slice(-12).join("\n"));
  fail += 1;
} finally {
  try { proc.kill(); } catch { /* ignore */ }
}

if (fail) process.exit(1);
