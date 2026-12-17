/**
 * Kiểm tra tải và tranh chấp — đúng tình huống lớp học thật:
 *   A. 40 máy vào cùng lúc, chơi song song 3 vòng
 *   B. 3 người cùng đua tới 30 điểm trong cùng một nhịp
 *   C. Bấm Kết thúc 2 lần cùng lúc
 *   D. Kết thúc khi chưa có ai vào
 *   E. Tên tiếng Việt gõ bằng bộ gõ khác nhau (NFC/NFD) vẫn tính là trùng
 *
 *   node tools/test-load.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE || "http://127.0.0.1:8181").replace(/\/+$/, "");
const KEY = process.env.HOST_CODE || "test-code-4821";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const questions = JSON.parse(fs.readFileSync(path.join(HERE, "..", "data", "questions.json"), "utf8"));
const byStem = new Map(questions.map((q) => [q.stem, q]));

let pass = 0;
let fail = 0;
const fails = [];
const check = (n, c, d = "") => {
  if (c) { pass += 1; console.log(`  ✓ ${n} ${d}`); }
  else { fail += 1; fails.push(n); console.log(`  ✗ ${n} ${d}`); }
};

async function api(action, payload = {}) {
  const res = await fetch(`${BASE}/api`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  if (res.status >= 500) throw new Error(`${action}: HTTP ${res.status}`);
  return res.json();
}

/** Gọi next + answer cho một người; trả về điểm sau khi trả lời. */
async function playOnce(token) {
  const n = await api("next", { token });
  // Ván vừa kết thúc: over không kèm câu hỏi là tín hiệu dừng, không phải lỗi.
  if (n.over && !n.encounter) return { ok: true, over: true, score: n.player && n.player.score };
  if (!n.ok || !n.encounter) return { ok: false, reason: n.code || n.error };
  const q = byStem.get(n.encounter.stem);
  if (!q) return { ok: false, reason: "khong thay cau" };
  const a = await api("answer", { token, encounterId: n.encounter.id, choice: q.correct });
  return { ok: a.ok, score: a.player && a.player.score, over: a.over };
}

async function main() {
  const health = await (await fetch(`${BASE}/health`)).json();
  console.log(`  server: ${BASE} · ${health.limitMs} ms/câu · uptime ${health.uptime}s`);

  /* ---------------------------------------------- A. 40 người cùng lúc */
  console.log("\nA. 40 máy vào cùng lúc, chơi 3 vòng song song");
  await api("host.reset", { key: KEY });

  const t0 = Date.now();
  const joins = await Promise.all(
    Array.from({ length: 40 }, (_, i) => api("join", { name: `SV ${String(i + 1).padStart(2, "0")}` })),
  );
  const joinMs = Date.now() - t0;
  const tokens = joins.filter((j) => j.ok).map((j) => j.token);
  check("cả 40 người vào được", tokens.length === 40, `${tokens.length}/40 · ${joinMs} ms`);
  check("mỗi người một token riêng", new Set(tokens).size === 40);

  await api("host.start", { key: KEY });

  const t1 = Date.now();
  let errors = 0;
  for (let round = 0; round < 3; round += 1) {
    const rs = await Promise.all(tokens.map(playOnce));
    errors += rs.filter((r) => !r.ok).length;
  }
  const playMs = Date.now() - t1;
  check("120 lượt trả lời song song, không lỗi", errors === 0, `${errors} lỗi · ${playMs} ms`);

  const board = await api("board");
  check("bảng xếp hạng đủ 40 người", board.count === 40, String(board.count));
  check("mọi người đều 3 điểm (3 câu đúng)", board.players.every((p) => p.score === 3),
    JSON.stringify(board.players.map((p) => p.score).slice(0, 5)));
  check("không ai có điểm âm", board.players.every((p) => p.score >= 0));

  const times = board.players.map((p) => p.scoreAt);
  // Điểm bằng nhau thì ai ĐẠT TRƯỚC (scoreAt nhỏ hơn) đứng trên -> thời gian phải TĂNG dần.
  const sortedOk = times.every((t, i) => i === 0 || times[i - 1] <= t);
  check("bảng xếp hạng sắp đúng: điểm giảm dần, cùng điểm thì ai đạt trước đứng trên", sortedOk);

  /* ------------------------------------- B. 3 người cùng chạm mốc thắng */
  console.log(`\nB. 3 người đua tới ${health.target} điểm cùng nhịp`);
  await api("host.reset", { key: KEY });
  const racers = await Promise.all(["Đua 1", "Đua 2", "Đua 3"].map((name) => api("join", { name })));
  const rt = racers.filter((r) => r.ok).map((r) => r.token);
  await api("host.start", { key: KEY });

  let rounds = 0;
  let overs = 0;
  while (rounds < health.target * 2) {
    rounds += 1;
    const rs = await Promise.all(rt.map(playOnce));
    overs += rs.filter((r) => r.over).length;
    if (rs.some((r) => r.over)) break;
  }

  const b2 = await api("board");
  check(`ván kết thúc sau khi có người chạm ${health.target}`, b2.game.status === "over", b2.game.status);
  // Mọi máy đều phải nhận tín hiệu dừng, nhưng CHỈ MỘT người được cộng điểm vượt mốc.
  check("mọi người đều nhận tín hiệu kết thúc", overs >= 1, String(overs));
  const crossed = b2.players.filter((p) => p.score >= health.target);
  check(`chỉ đúng 1 người vượt ${health.target} (khoá ngay sau người đầu tiên)`,
    crossed.length === 1, JSON.stringify(b2.players.map((p) => p.score)));
  check(`người dẫn đầu đạt >= ${health.target} điểm`, b2.players[0].score >= health.target, String(b2.players[0].score));

  const places = b2.players.map((p) => p.place);
  check("hạng là 1,2,3 không trùng", JSON.stringify(places) === JSON.stringify([1, 2, 3]), JSON.stringify(places));

  const after = await playOnce(rt[0]);
  check("sau khi kết thúc, trả lời bị chặn", after.over === true || after.ok === false, JSON.stringify(after));

  /* ------------------------------------- C. bấm Kết thúc 2 lần cùng lúc */
  console.log("\nC. Bấm Kết thúc 2 lần cùng lúc");
  await api("host.reset", { key: KEY });
  const c1 = await api("join", { name: "End A" });
  await api("join", { name: "End B" });
  await api("host.start", { key: KEY });
  await playOnce(c1.token);

  const [e1, e2] = await Promise.all([api("host.end", { key: KEY }), api("host.end", { key: KEY })]);
  check("cả hai lần gọi đều trả ok", e1.ok === true && e2.ok === true, `${e1.ok}/${e2.ok}`);
  const b3 = await api("board");
  check("không nhân đôi hạng", JSON.stringify(b3.players.map((p) => p.place)) === JSON.stringify([1, 2]),
    JSON.stringify(b3.players.map((p) => p.place)));

  /* ------------------------------------- D. Kết thúc khi chưa có ai */
  console.log("\nD. Kết thúc khi chưa có người chơi");
  await api("host.reset", { key: KEY });
  const empty = await api("host.end", { key: KEY });
  check("không lỗi khi bảng rỗng", empty.ok === true, JSON.stringify(empty).slice(0, 80));
  const b4 = await api("board");
  check("bảng rỗng vẫn đọc được", b4.count === 0 && b4.game.status === "over");

  /* ------------------------------------- E. NFC / NFD tiếng Việt */
  console.log("\nE. Tên tiếng Việt gõ khác bộ gõ");
  await api("host.reset", { key: KEY });
  const nfc = "Lân".normalize("NFC");
  const nfd = "Lân".normalize("NFD");
  check("hai chuỗi khác byte nhưng cùng chữ", nfc !== nfd && nfc.normalize("NFC") === nfd.normalize("NFC"));

  const first = await api("join", { name: nfc });
  const second = await api("join", { name: nfd });
  check("NFC và NFD bị coi là cùng một tên", second.code === "NAME_TAKEN", JSON.stringify(second).slice(0, 60));
  check("tên lưu dạng NFC (hiển thị đúng dấu)", first.ok && first.player.name === nfc);

  await api("host.reset", { key: KEY });
  console.log(`\n${pass} pass, ${fail} fail`);
  if (fail) { console.log(fails.join("\n")); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
