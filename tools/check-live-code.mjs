const u = process.env.BASE || "https://dau-truong-trac-nghiem.onrender.com";
const post = (b) => fetch(`${u}/api`, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b),
}).then((r) => r.json());

let bad = 0;
for (const a of ["host.start", "host.end", "host.reset", "host.state"]) {
  const r = await post({ action: a, key: "0001" });
  const ok = r.ok === false && r.code === "BAD_KEY";
  if (!ok) bad += 1;
  console.log(`  ${ok ? "✓" : "✗"} ${a.padEnd(11)} -> ${JSON.stringify(r)}`);
}

const h = await (await fetch(`${u}/health`)).json();
console.log(`  ✓ /health.hostCodeGenerated = ${h.hostCodeGenerated}`);
console.log(`  ✓ /health có trả mã không?   ${/"hostCode"\s*:/.test(JSON.stringify(h)) ? "CÓ (sai)" : "không"}`);

console.log(bad ? `\n${bad} hành động vẫn nhận mã 0001` : "\nKhông hành động host nào nhận mã 0001.");
process.exit(bad ? 1 : 0);
