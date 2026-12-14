/**
 * Chạy TOÀN BỘ kiểm thử trong một lệnh.
 *
 *   node tools/run-all.mjs
 *
 * Tự bật 2 server (cổng khác nhau, giới hạn thời gian khác nhau),
 * chạy lần lượt các bộ test, in bảng tổng kết, tắt server.
 * Có bất kỳ bộ nào fail -> exit code 1.
 */

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const KEY = process.env.HOST_CODE || "test-code-4821";

const NORMAL = { port: 8181, limit: "15000" };
const FAST = { port: 8180, limit: "1500" };

const children = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer({ port, limit }) {
  const proc = spawn(process.execPath, [path.join(ROOT, "server", "server.mjs")], {
    env: { ...process.env, PORT: String(port), LIMIT_MS: limit, HOST_CODE: KEY },
    stdio: "ignore",
  });
  children.push(proc);
  return proc;
}

async function waitHealth(port, expectLimit, tries = 60) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`);
      if (r.ok) {
        const j = await r.json();
        // Chỉ chấp nhận server vừa khởi động bởi chính script này
        if (j.uptime > 20) {
          console.error(`  cổng ${port} đang bị một server cũ chiếm (uptime ${j.uptime}s, pid ${j.pid}).`);
          return false;
        }
        if (String(j.limitMs) !== String(expectLimit)) {
          console.error(`  cổng ${port}: limitMs=${j.limitMs}, cần ${expectLimit}.`);
          return false;
        }
        return true;
      }
    } catch { /* chưa lên */ }
    await sleep(250);
  }
  return false;
}

/** Báo lỗi sớm nếu cổng đã có ai nghe — tránh test nói chuyện với server lạ. */
async function portBusy(port) {
  try {
    await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(700) });
    return true;
  } catch {
    return false;
  }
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
    proc.on("exit", (code) => {
      resolve({ file, code, ms: Date.now() - started, out });
    });
  });
}

function stop() {
  for (const c of children) {
    try { c.kill(); } catch { /* ignore */ }
  }
}
process.on("SIGINT", () => { stop(); process.exit(130); });

async function main() {
  // Cổng phải trống, nếu không test sẽ nói chuyện với server cũ.
  for (const p of [NORMAL.port, FAST.port]) {
    if (await portBusy(p)) {
      console.error(`\n  Cổng ${p} đang có server chạy. Tắt nó rồi chạy lại.`);
      console.error(`  Windows:  Get-NetTCPConnection -LocalPort ${p} -State Listen | % { Stop-Process -Id $_.OwningProcess -Force }\n`);
      process.exit(1);
    }
  }

  console.log("\n  chuẩn bị 2 server…");
  startServer(NORMAL);
  startServer({ port: FAST.port, limit: FAST.limit });
  const okNormal = await waitHealth(NORMAL.port, NORMAL.limit);
  const okFast = await waitHealth(FAST.port, FAST.limit);
  if (!okNormal || !okFast) {
    console.error(`  không bật được server (${NORMAL.port}=${okNormal}, ${FAST.port}=${okFast})`);
    stop();
    process.exit(1);
  }

  const envN = { BASE: `http://127.0.0.1:${NORMAL.port}`, HOST_CODE: KEY };
  // Bài kiểm tra hết giờ phải nói chuyện với server giới hạn NGẮN (8180),
  // không phải server 15 giây — nếu nhầm, phép thử "quá hạn" sẽ luôn sai.
  const envF = { BASE: `http://127.0.0.1:${FAST.port}`, HOST_CODE: KEY, LIMIT_MS: FAST.limit };
  const envBoth = { ...envN, FAST: `http://127.0.0.1:${FAST.port}` };

  const suites = [
    ["test-rules.mjs", envF],
    ["test-ui.mjs", envN],
    ["test-levels.mjs", envN],
    ["test-host.mjs", envN],
    ["test-reboot.mjs", envN],
    ["test-finish.mjs", envN],
    ["test-resume.mjs", envBoth],
    ["test-links.mjs", envN],
    ["test-security.mjs", envN],
    ["test-4g.mjs", envN],
    ["test-load.mjs", envN],
    ["test-device.mjs", envN],
    ["test-viewports.mjs", envN],
    ["test-edge.mjs", envN],
    ["test-offline.mjs", envN],
    ["test-lesson.mjs", { ...envN, PLAYERS: "65" }],
    ["test-failclosed.mjs", envN],
  ];

  const results = [];
  for (const [file, env] of suites) {
    process.stdout.write(`  chạy ${file.padEnd(20)}`);
    const r = await run(file, env);
    results.push(r);
    console.log(r.code === 0 ? `✓  ${(r.ms / 1000).toFixed(1)}s` : `✗  ${(r.ms / 1000).toFixed(1)}s`);
  }

  stop();

  console.log("\n  ── TỔNG KẾT ──────────────────────────────");
  let failed = 0;
  for (const r of results) {
    if (r.code !== 0) failed += 1;
    console.log(`  ${r.code === 0 ? "✓" : "✗"} ${r.file}`);
    if (r.code !== 0) console.log(r.out.split("\n").slice(-25).join("\n"));
  }
  const total = ((results.reduce((s, r) => s + r.ms, 0)) / 1000).toFixed(1);
  console.log(`\n  ${results.length - failed}/${results.length} bộ pass · ${total}s\n`);
  if (failed) process.exit(1);
}

main().catch((err) => { console.error(err); stop(); process.exit(1); });
