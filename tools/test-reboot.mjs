/** Kiểm tra nút Reboot trên trang bảng xếp hạng. */
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8080";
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
await api("join", { name: "Reboot A" });
await api("join", { name: "Reboot B" });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));

await page.goto(`${BASE}/board`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
out.rowsBefore = await page.locator("#rows tr").count();
await page.screenshot({ path: path.join(SHOTS, "13-board-reboot.png") });

// mở dialog, nhập sai mã
await page.click("#wipe");
await page.waitForTimeout(300);
await page.fill("#wipeCode", "9999");
await page.click("#wipeGo");
await page.waitForTimeout(600);
out.wrongCode = await page.locator("#wipeError").innerText();
out.rowsAfterWrong = await page.locator("#rows tr").count();
await page.screenshot({ path: path.join(SHOTS, "14-reboot-dialog.png") });

// nhập đúng
await page.fill("#wipeCode", KEY);
await page.click("#wipeGo");
await page.waitForTimeout(1200);
out.rowsAfterReset = await page.locator("#rows tr").count();
out.metaAfter = await page.locator("#meta").innerText();
out.dialogClosed = !(await page.locator("#wipeDialog").isVisible());

const server = await api("board");
out.serverCount = server.count;

out.errs = errs;
await browser.close();
console.log(JSON.stringify(out, null, 1));
if (errs.length) process.exitCode = 1;
