import { chromium, devices } from "playwright";

const BASE = "http://127.0.0.1:8181";
const b = await chromium.launch();
const ctxP = await b.newContext({ ...devices["Pixel 7"] });
const pp = await ctxP.newPage();
pp.on("pageerror", (e) => console.log("PAGEERROR:", String(e).slice(0, 300)));

await pp.goto(`${BASE}/`, { waitUntil: "networkidle" });
await pp.waitForTimeout(300);
console.log("pick visible  :", await pp.locator("#pick").isVisible());
console.log("cards         :", await pp.locator(".pick-card").count());

const box = await pp.locator('[data-device="phone"]').boundingBox();
console.log("bounding box  :", JSON.stringify(box));

await pp.click('[data-device="phone"]');
await pp.waitForTimeout(300);
console.log("ls sau click  :", await pp.evaluate(() => localStorage.getItem("dtn.device")));
console.log("join visible  :", await pp.locator("#joinCard").isVisible());
console.log("change visible:", await pp.locator("#changeDevice").isVisible());

await b.close();
