import { chromium } from "playwright";

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR:", String(e).slice(0, 300)));
p.on("requestfailed", (r) => console.log("REQFAIL:", r.url(), r.failure()?.errorText));
p.on("response", (r) => { if (r.status() >= 400) console.log("HTTP", r.status(), r.url()); });

await p.goto("http://127.0.0.1:8181/", { waitUntil: "networkidle" });
console.log("heroes children :", await p.locator("#heroes .hero-pick").count());
console.log("deviceName text :", JSON.stringify(await p.locator("#deviceName").innerText().catch(() => "(none)")));
console.log("join hidden?    :", await p.locator("#joinCard").isHidden());
console.log("pick hidden?    :", await p.locator("#pick").isHidden());

const info = await p.evaluate(() => ({
  hasJoinScript: [...document.scripts].map((s) => s.src.split("/").pop()),
  joinFn: typeof window.Store,
}));
console.log("scripts         :", JSON.stringify(info));
await b.close();
