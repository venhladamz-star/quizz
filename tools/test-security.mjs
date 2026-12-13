/**
 * Soát an toàn: XSS qua tên người chơi, đường dẫn lạ, API rác, thiếu mã host.
 *   node tools/test-security.mjs
 */
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8181";
const KEY = process.env.HOST_CODE || "test-code-4821";
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "shots");

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

const out = { pass: 0, fail: 0, notes: [] };
const check = (name, cond, detail = "") => {
  if (cond) { out.pass += 1; console.log(`  ✓ ${name}`); }
  else { out.fail += 1; console.log(`  ✗ ${name} ${detail}`); }
};

await api("host.reset", { key: KEY });

/* ---------------------------------------------------------------- XSS */
const evil = "<img src=x onerror=a=1>";
const j = await api("join", { name: evil });
check("nhận tên chứa HTML", j.ok, JSON.stringify(j).slice(0, 80));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
await page.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

const xss = await page.evaluate(() => window.a === 1);
check("tên độc KHÔNG chạy được script trong bảng xếp hạng", xss === false);
const injected = await page.locator("#rows img").count();
check("không chèn được thẻ <img> vào DOM", injected === 0, `thấy ${injected}`);
const shown = await page.locator("#rows tr").first().innerText();
check("tên hiện nguyên văn (đã escape)", shown.includes("onerror"), shown.slice(0, 60));

// trang play cũng phải escape
const ctx2 = await browser.newContext();
await ctx2.addInitScript(({ t }) => localStorage.setItem("dtn.token", t), { t: j.token });
const p2 = await ctx2.newPage();
p2.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
await p2.goto(`${BASE}/play.html`, { waitUntil: "domcontentloaded" });
await p2.waitForTimeout(1200);
const hudName = await p2.locator("#who").innerText();
check("tên độc hiện nguyên văn trên HUD", hudName.includes("onerror"), hudName.slice(0, 60));
await page.screenshot({ path: path.join(SHOTS, "16-xss.png") });
await ctx2.close();
await ctx.close();

/* ------------------------------------------------------------ API rác */
async function raw(body, headers = { "content-type": "application/json" }) {
  const res = await fetch(`${BASE}/api`, { method: "POST", headers, body });
  return { status: res.status, json: await res.json().catch(() => null) };
}

const bad = await raw("{khong-phai-json");
check("JSON hỏng -> 400 BAD_JSON", bad.status === 400 && bad.json?.code === "BAD_JSON", JSON.stringify(bad));

const unknown = await raw(JSON.stringify({ action: "lam-gi-do" }));
check("action lạ -> 400 NO_ACTION", unknown.status === 400 && unknown.json?.code === "NO_ACTION");

const getApi = await fetch(`${BASE}/api`);
check("GET /api -> 405", getApi.status === 405, String(getApi.status));

/* ------------------------------------------------------- quyền host */
const noKey = await api("host.end");
check("host.end không mã -> BAD_KEY", noKey.code === "BAD_KEY");
const wrongKey = await api("host.start", { key: "9999" });
check("host.start sai mã -> BAD_KEY", wrongKey.code === "BAD_KEY");

/* --------------------------------------------------- đường dẫn lạ */
const paths = [
  "/data/questions.json",
  "/data/",
  "/server/server.mjs",
  "/source/60-cau-chuong8.docx",
  "/tools/build-questions.py",
  "/research/REPORT.md",
  "/../server/server.mjs",
  "/%2e%2e/server/server.mjs",
  "/..%2fserver%2fserver.mjs",
  "/app/data/questions.json",
];
const badPaths = [];
for (const p of paths) {
  const res = await fetch(`${BASE}${p}`, { redirect: "manual" });
  if (res.status === 200) badPaths.push(`${p} -> 200`);
}
check("không đọc được file nội bộ qua HTTP", badPaths.length === 0, badPaths.join(", "));

/* ------------------------------------- mã điều khiển không được mặc định */
// Mặc định của server KHÔNG còn là 0001 (nếu không đặt biến, máy sinh mã ngẫu nhiên).
// Nếu người vận hành cố tình đặt HOST_CODE=0001 thì đó là lựa chọn của họ —
// test không đánh fail, nhưng in cảnh báo rõ ràng.
const health0 = await (await fetch(`${BASE}/health`)).json();
if (health0.hostCodeWeak === true) {
  console.log("  ⚠  BỎ QUA kiểm tra mã 0001: server đang chạy với mã yếu do người vận hành đặt.");
  console.log("     Ai biết link đều có thể xoá bảng xếp hạng. Đổi HOST_CODE >= 8 ký tự khi chạy thật.");
} else {
  const legacy = [
    ["host.start", { key: "0001" }],
    ["host.end", { key: "0001" }],
    ["host.reset", { key: "0001" }],
    ["host.state", { key: "0001" }],
  ];
  for (const [action, payload] of legacy) {
    const r = await api(action, payload);
    check(`${action} với mã cũ 0001 bị từ chối`, r.ok === false && r.code === "BAD_KEY",
      JSON.stringify(r).slice(0, 80));
  }
}

const health = await (await fetch(`${BASE}/health`)).json();
check("/health khai báo mã là do máy sinh hay do cấu hình",
  typeof health.hostCodeGenerated === "boolean", String(health.hostCodeGenerated));
check("/health KHÔNG trả mã điều khiển",
  !JSON.stringify(health).match(/hostCode"|host_code"|"key"/), JSON.stringify(health).slice(0, 120));

/* ------------------------------------------- tên trùng / quá dài */
const longName = "x".repeat(40);
const tooLong = await api("join", { name: longName });
check("tên > 24 ký tự -> NAME_LONG", tooLong.code === "NAME_LONG", JSON.stringify(tooLong).slice(0, 60));

const dupUpper = await api("join", { name: evil.toUpperCase() });
check("trùng tên khác hoa/thường -> NAME_TAKEN", dupUpper.code === "NAME_TAKEN");

await api("host.reset", { key: KEY });
await browser.close();

console.log(`\n${out.pass} pass, ${out.fail} fail`);
if (errs.length) console.log("lỗi JS:", errs);
if (out.fail || errs.length) process.exitCode = 1;
