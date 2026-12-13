/**
 * Chạy game và mở một địa chỉ công khai để cả nhóm test từ xa.
 *
 *   node tools/online.mjs
 *
 * Thứ tự thử:
 *   1. cloudflared  (tải sẵn vào tools/bin, link https://xxx.trycloudflare.com)
 *   2. SSH tới localhost.run (không cần cài gì, link https://xxx.lhr.life)
 *   3. localtunnel qua npx   (link https://xxx.loca.lt — có trang chặn phải nhập IP)
 *
 * Ctrl+C là tắt server và tunnel.
 */

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const BIN_DIR = path.join(HERE, "bin");
const PORT = process.env.PORT || "8080";
const IS_WIN = process.platform === "win32";
const EXE = path.join(BIN_DIR, IS_WIN ? "cloudflared.exe" : "cloudflared");

const DOWNLOAD = {
  win32: "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe",
  linux: "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64",
  darwin: "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-amd64.tgz",
};

const log = (...a) => console.log(...a);
const children = [];

function shutdown(code = 0) {
  for (const c of children) {
    try { c.kill(); } catch { /* ignore */ }
  }
  process.exit(code);
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

/* ------------------------------------------------------------------ tải về */

async function download(url, dest) {
  log(`  đang tải cloudflared (${IS_WIN ? "Windows" : process.platform})…`);
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length") || 0);
  let got = 0;
  let mark = 0;
  const w = fs.createWriteStream(dest);
  for await (const chunk of res.body) {
    w.write(chunk);
    got += chunk.length;
    if (got - mark > 5 * 1024 * 1024) {
      mark = got;
      log(`    ${(got / 1048576).toFixed(0)} MB${total ? ` (${Math.round((got / total) * 100)}%)` : ""}`);
    }
  }
  await new Promise((r) => w.end(r));
  log(`  xong: ${(got / 1048576).toFixed(1)} MB`);
}

async function ensureCloudflared() {
  fs.mkdirSync(BIN_DIR, { recursive: true });
  if (fs.existsSync(EXE) && fs.statSync(EXE).size > 1024 * 1024) return true;
  const url = DOWNLOAD[process.platform];
  if (!url) return false;
  try {
    await download(url, EXE);
    if (!IS_WIN) fs.chmodSync(EXE, 0o755);
    return true;
  } catch (err) {
    log(`  không tải được cloudflared: ${err.message}`);
    return false;
  }
}

/* --------------------------------------------------------------- tunnel */

const URL_RE = /https:\/\/[a-z0-9][a-z0-9-]*\.(?:trycloudflare\.com|lhr\.life|localhost\.run|loca\.lt)/i;

/** Chạy một tiến trình tunnel, chờ tới khi nó in ra URL. */
function waitForUrl(name, cmd, args, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    children.push(child);

    const done = (err, url) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        try { child.kill(); } catch { /* ignore */ }
        const i = children.indexOf(child);
        if (i >= 0) children.splice(i, 1);
        reject(err);
      } else {
        resolve(url);
      }
    };

    const timer = setTimeout(() => done(new Error(`${name} không trả link sau ${timeoutMs / 1000}s`)), timeoutMs);

    const inspect = (chunk) => {
      const text = chunk.toString();
      const m = text.match(URL_RE);
      if (m) return done(null, m[0]);
      if (/status 429|Tunnelstore request failed|rate limit/i.test(text)) {
        return done(new Error(`${name}: Cloudflare đang giới hạn (429)`));
      }
      if (/permission denied|command not found|not recognized/i.test(text)) {
        return done(new Error(`${name}: không chạy được`));
      }
      if (/ERR|error|failed/i.test(text)) process.stderr.write(`  [${name}] ${text.trim().split("\n").pop()}\n`);
    };

    child.stdout.on("data", inspect);
    child.stderr.on("data", inspect);
    child.on("exit", (c) => done(new Error(`${name} thoát sớm (${c})`)));
    child.on("error", (e) => done(new Error(`${name}: ${e.message}`)));
  });
}

async function viaCloudflare() {
  if (!(await ensureCloudflared())) throw new Error("chưa có cloudflared");
  log("  thử cloudflared…");
  return waitForUrl("cloudflared", EXE, ["tunnel", "--url", `http://localhost:${PORT}`, "--no-autoupdate"], 35000);
}

async function viaSsh() {
  const probe = spawnSync("ssh", ["-V"], { encoding: "utf8" });
  if (probe.error) throw new Error("máy không có ssh");
  log("  thử localhost.run (ssh)…");
  return waitForUrl("localhost.run", "ssh", [
    "-o", "StrictHostKeyChecking=accept-new",
    "-o", "ServerAliveInterval=30",
    "-o", "ExitOnForwardFailure=yes",
    "-R", `80:localhost:${PORT}`,
    "nokey@localhost.run",
  ], 35000);
}

async function viaLocalTunnel() {
  log("  thử localtunnel (npx)…");
  const npx = IS_WIN ? "npx.cmd" : "npx";
  return waitForUrl("localtunnel", npx, ["--yes", "localtunnel", "--port", PORT], 60000);
}

/* ------------------------------------------------------------------ main */

async function main() {
  log("\n  bật server…");
  const server = spawn(process.execPath, [path.join(ROOT, "server", "server.mjs")], {
    env: { ...process.env, PORT },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(server);
  server.stdout.on("data", (d) => process.stdout.write(d));
  server.stderr.on("data", (d) => process.stderr.write(d));
  server.on("exit", (c) => { log(`\n  server dừng (${c})`); shutdown(c || 0); });

  await new Promise((r) => setTimeout(r, 1200));

  let url = null;
  for (const attempt of [viaCloudflare, viaSsh, viaLocalTunnel]) {
    try {
      url = await attempt();
      if (url) break;
    } catch (err) {
      log(`  ✗ ${err.message}`);
    }
  }

  if (!url) {
    log("\n  Không mở được tunnel nào. Kiểm tra mạng rồi chạy lại.\n");
    shutdown(1);
  }

  const host = new URL(url).host;
  log(`\n  ╔══════════════════════════════════════════════════════════╗`);
  log(`  ║  LINK CHO CẢ NHÓM                                        ║`);
  log(`  ║  ${url.padEnd(54)}║`);
  log(`  ╚══════════════════════════════════════════════════════════╝`);
  log(`\n  Vào trận:       ${url}/`);
  log(`  Bảng xếp hạng:  ${url}/board     ← chiếu máy chiếu, có nút Reboot`);
  log(`  Điều khiển:     ${url}/host      (mã: ${process.env.HOST_CODE || "0001"})`);
  if (/loca\.lt/.test(host)) {
    log(`\n  Lưu ý localtunnel: lần đầu mở link, trang sẽ hỏi "Tunnel Password".`);
    log(`  Mật khẩu chính là IP công khai của máy bạn — lấy bằng: curl ifconfig.me`);
  }
  log(`\n  Link sống chừng nào cửa sổ này còn mở. Ctrl+C để tắt.`);
  log(`  Đây là địa chỉ công khai — nhớ đổi HOST_CODE khi chạy thật.\n`);

  try {
    fs.mkdirSync(BIN_DIR, { recursive: true });
    fs.writeFileSync(path.join(BIN_DIR, "public-url.txt"), `${url}\n`, "utf8");
  } catch { /* ignore */ }
}

main().catch((err) => {
  console.error("\n  Lỗi:", err.message, "\n");
  shutdown(1);
});
