/** Kiểm tra trang điều khiển: mở khoá, bắt đầu, kết thúc, xoá. */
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

const out = {};
await api("host.reset", { key: KEY });
await api("join", { name: "Host Test A" });
await api("join", { name: "Host Test B" });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 1000 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));

await page.goto(`${BASE}/host`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(400);
out.panelHiddenBeforeKey = !(await page.locator("#panel").isVisible());
await page.screenshot({ path: path.join(SHOTS, "11-host-gate.png") });

await page.fill("#key", KEY);
await page.click("#enter");
await page.waitForTimeout(800);
out.panelVisibleAfterKey = await page.locator("#panel").isVisible();
out.count = await page.locator("#count").innerText();
await page.screenshot({ path: path.join(SHOTS, "12-host-panel.png") });

await page.click("#start");
await page.waitForTimeout(800);
out.statusAfterStart = await page.locator("#status").innerText();

page.on("dialog", (d) => d.accept());
await page.click("#end");
await page.waitForTimeout(800);
out.statusAfterEnd = await page.locator("#status").innerText();

await page.click("#reset");
await page.waitForTimeout(800);
out.statusAfterReset = await page.locator("#status").innerText();
out.countAfterReset = await page.locator("#count").innerText();

out.errs = errs;
await browser.close();
console.log(JSON.stringify(out, null, 1));
