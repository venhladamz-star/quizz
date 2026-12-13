import { chromium, devices } from "playwright";

const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"] });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
p.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 200)); });

await p.goto("http://127.0.0.1:8181/", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(400);
console.log("pick visible      :", await p.locator("#pick").isVisible());
console.log("join hidden       :", !(await p.locator("#joinCard").isVisible()));

await p.click('[data-device="phone"]');
await p.waitForTimeout(300);
console.log("ls device         :", await p.evaluate(() => localStorage.getItem("dtn.device")));
console.log("data-device       :", await p.evaluate(() => document.documentElement.dataset.device));
console.log("join visible      :", await p.locator("#joinCard").isVisible());
console.log("change btn visible:", await p.locator("#changeDevice").isVisible());

await b.close();
