import { chromium } from "playwright";

const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
p.on("pageerror", (e) => console.log("PAGEERROR:", String(e).slice(0, 400)));
p.on("console", (m) => console.log("CONSOLE:", m.type(), m.text().slice(0, 300)));
await p.goto("http://127.0.0.1:8181/", { waitUntil: "networkidle" });

// 1. Gắn listener dò, bấm bằng JS
const r1 = await p.evaluate(() => {
  const el = document.querySelector('[data-device="phone"]');
  window.__hit = 0;
  el.addEventListener("click", () => { window.__hit += 1; });
  el.click();
  return { hit: window.__hit, tag: el.tagName, cls: el.className };
});
console.log("probe listener:", JSON.stringify(r1));

// 2. Gọi thẳng Device.set xem có chạy
const r2 = await p.evaluate(() => {
  try {
    Device.set("phone");
    return { ok: true, ls: localStorage.getItem("dtn.device"), attr: document.documentElement.dataset.device };
  } catch (e) { return { ok: false, err: String(e).slice(0, 200) }; }
});
console.log("Device.set    :", JSON.stringify(r2));

// 3. Bấm thật bằng chuột
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: "networkidle" });
await p.click('[data-device="phone"]', { force: true });
await p.waitForTimeout(300);
console.log("sau click chuot:", await p.evaluate(() => localStorage.getItem("dtn.device")));

await b.close();
