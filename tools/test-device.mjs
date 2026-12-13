/**
 * Kiểm tra màn hình chọn thiết bị và bố cục theo từng loại máy.
 *   node tools/test-device.mjs
 */
import { chromium, devices } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE || "http://127.0.0.1:8181").replace(/\/+$/, "");
const KEY = process.env.HOST_CODE || "test-code-4821";
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "shots");

let pass = 0;
let fail = 0;
const check = (n, c, d = "") => {
  if (c) { pass += 1; console.log(`  ✓ ${n} ${d}`); }
  else { fail += 1; console.log(`  ✗ ${n} ${d}`); }
};

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

async function canvasSize(page) {
  await page.waitForSelector("#shell canvas", { timeout: 15000 });
  return page.evaluate(() => {
    const c = document.querySelector("#shell canvas");
    return { w: c.width, h: c.height, css: c.getBoundingClientRect().width };
  });
}

const browser = await chromium.launch();
await api("host.reset", { key: KEY });

/* ---------------------------------------------- A. màn hình chọn thiết bị */
console.log("\nA. Lần đầu vào: hai lựa chọn");
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 140)));
await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
await page.waitForTimeout(400);

check("thấy màn hình chọn thiết bị", await page.locator("#pick").isVisible());
check("có đúng 2 lựa chọn", (await page.locator(".pick-card").count()) === 2);
check("form nhập tên còn ẩn", !(await page.locator("#joinCard").isVisible()));
await page.screenshot({ path: path.join(SHOTS, "20-pick-device.png") });

/* ------------------------------------------------------- B. chọn laptop */
console.log("\nB. Chọn Laptop");
await page.click('.pick-card[data-pick="laptop"]');
await page.waitForTimeout(300);
check("form nhập tên hiện ra", await page.locator("#joinCard").isVisible());
check("màn hình chọn ẩn đi", !(await page.locator("#pick").isVisible()));
check("html gắn data-device=laptop",
  (await page.evaluate(() => document.documentElement.dataset.device)) === "laptop");

await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(300);
check("nhớ lựa chọn sau khi F5", await page.locator("#joinCard").isVisible());

const j = await api("join", { name: "Device Laptop" });
await api("host.start", { key: KEY });
await page.evaluate((t) => {
  localStorage.setItem("dtn.token", t);
  localStorage.setItem("dtn.name", "Device Laptop");
}, j.token);
await page.goto(`${BASE}/play.html`, { waitUntil: "networkidle" });
const lap = await canvasSize(page);
check("sân đấu laptop là 960×340", lap.w === 960 && lap.h === 340, JSON.stringify(lap));
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(SHOTS, "21-play-laptop.png") });
check("không lỗi JS (laptop)", errs.length === 0, errs.join(" | "));
await ctx.close();

/* ------------------------------------------------- C. chọn điện thoại */
console.log("\nC. Chọn Điện thoại (khổ máy thật)");
const ctxP = await browser.newContext({ ...devices["Pixel 7"] });
const pp = await ctxP.newPage();
const errsP = [];
pp.on("pageerror", (e) => errsP.push(String(e).slice(0, 140)));
await api("host.reset", { key: KEY });
const j2 = await api("join", { name: "Device Phone" });
await api("host.start", { key: KEY });

await pp.goto(`${BASE}/`, { waitUntil: "networkidle" });
await pp.waitForTimeout(300);
await pp.screenshot({ path: path.join(SHOTS, "20b-pick-phone.png") });
await pp.click('.pick-card[data-pick="phone"]');
await pp.waitForTimeout(300);
check("lưu lựa chọn điện thoại",
  (await pp.evaluate(() => localStorage.getItem("dtn.device"))) === "phone");
check("html gắn data-device=phone",
  (await pp.evaluate(() => document.documentElement.dataset.device)) === "phone");

await pp.evaluate((t) => {
  localStorage.setItem("dtn.token", t);
  localStorage.setItem("dtn.name", "Device Phone");
}, j2.token);
await pp.goto(`${BASE}/play.html`, { waitUntil: "networkidle" });
const ph = await canvasSize(pp);
check("sân đấu điện thoại là 480×400", ph.w === 480 && ph.h === 400, JSON.stringify(ph));
check("khung sân không tràn bề ngang màn hình", ph.css <= 412, `${ph.css.toFixed(0)}px`);

const cols = await pp.evaluate(() =>
  getComputedStyle(document.getElementById("answers")).gridTemplateColumns.split(" ").length);
check("đáp án xếp 1 cột trên điện thoại", cols === 1, `${cols} cột`);

const tap = await pp.evaluate(() => {
  const b = document.querySelector(".ans");
  return b ? b.getBoundingClientRect().height : 0;
});
check("nút đáp án cao >= 48px (dễ chạm)", tap >= 48, `${tap.toFixed(0)}px`);

await pp.waitForTimeout(900);
await pp.screenshot({ path: path.join(SHOTS, "22-play-phone.png") });
check("không lỗi JS (điện thoại)", errsP.length === 0, errsP.join(" | "));

/* ------------------------------------------------ D. đổi thiết bị */
console.log("\nD. Đổi thiết bị");
await pp.goto(`${BASE}/`, { waitUntil: "networkidle" });
await pp.waitForTimeout(300);
await pp.click("#changeDevice");
await pp.waitForTimeout(200);
check("bấm 'đổi thiết bị' quay lại màn hình chọn", await pp.locator("#pick").isVisible());
check("đã xoá lựa chọn cũ",
  (await pp.evaluate(() => localStorage.getItem("dtn.device"))) === null);
await ctxP.close();

await api("host.reset", { key: KEY });
await browser.close();
console.log(`\n${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
