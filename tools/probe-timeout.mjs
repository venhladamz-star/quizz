const BASE = process.env.BASE || "https://dau-truong-trac-nghiem.onrender.com";
const KEY = process.env.HOST_CODE || "0001";
const api = (action, payload = {}) => fetch(`${BASE}/api`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ action, ...payload }),
}).then((r) => r.json());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const h = await (await fetch(`${BASE}/health`)).json();
console.log("limitMs =", h.limitMs);

for (let i = 1; i <= 3; i += 1) {
  await api("host.reset", { key: KEY });
  const j = await api("join", { name: `Probe ${i}` });
  await api("host.start", { key: KEY });

  const n = await api("next", { token: j.token });
  const startedAt = Date.now();
  await sleep(h.limitMs + 800);
  const a = await api("answer", { token: j.token, encounterId: n.encounter.id, choice: 0 });
  console.log(`  lan ${i}: cho ${Date.now() - startedAt}ms ->`, JSON.stringify(a.result));
}

await api("host.reset", { key: KEY });
