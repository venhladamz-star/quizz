import { chromium, devices } from "playwright";

const b = await chromium.launch();
const ctx = await b.newContext({ ...devices["Pixel 7"] });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR:", String(e).slice(0, 300)));
p.on("console", (m) => console.log("CONSOLE:", m.type(), m.text().slice(0, 200)));

await p.goto("http://127.0.0.1:8181/", { waitUntil: "networkidle" });
console.log("typeof Device      :", await p.evaluate(() => typeof Device));
console.log("typeof Store       :", await p.evaluate(() => typeof Store));
console.log("buttons            :", await p.locator(".pick-card").count());
console.log("btn data-device    :", await p.evaluate(() =>
  [...document.querySelectorAll(".pick-card")].map((b) => b.dataset.device)));

const disabled = await p.evaluate(() => {
  const b = document.querySelector('[data-device="phone"]');
  return { disabled: b.disabled, pointerEvents: getComputedStyle(b).pointerEvents };
});
console.log("btn state          :", JSON.stringify(disabled));

await p.evaluate(() => document.querySelector('[data-device="phone"]').click());
await p.waitForTimeout(200);
console.log("sau click JS       :", await p.evaluate(() => localStorage.getItem("dtn.device")));

await b.close();
