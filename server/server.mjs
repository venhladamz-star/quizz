/**
 * Đấu trường trắc nghiệm — máy chủ chấm điểm (server-authoritative).
 *
 * Chạy:  node server/server.mjs
 * Mở:    http://localhost:8080
 *
 * Vì sao có server này: điểm và đồng hồ phải do server quyết định, không để
 * trình duyệt tự tính. Cùng hợp đồng API với Supabase Edge Function
 * (supabase/functions/api/index.ts), nên đổi backend chỉ cần sửa app/js/config.js.
 *
 * Không phụ thuộc thư viện ngoài. Node >= 18.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const APP = path.join(ROOT, "app");

const PORT = Number(process.env.PORT || 8080);

// Mã điều khiển: KHÔNG bao giờ mặc định về 0001 (mã ai cũng đoán được).
//  - Có biến môi trường HOST_CODE  -> dùng mã đó.
//  - Không có                     -> sinh mã ngẫu nhiên cho lần chạy này và in ra log.
// Nhờ vậy bản deploy công khai không bao giờ ở trạng thái "cửa mở".
const RAW_HOST_CODE = String(process.env.HOST_CODE || "").trim();
const HOST_CODE_GENERATED = RAW_HOST_CODE.length === 0;
const HOST_CODE = HOST_CODE_GENERATED
  ? crypto.randomBytes(9).toString("base64url")   // 12 ký tự, ~72 bit
  : RAW_HOST_CODE;
const HOST_HASH = crypto.createHash("sha256").update(HOST_CODE).digest("hex");

const TARGET = Number(process.env.TARGET || 40);
const LIMIT_MS = Number(process.env.LIMIT_MS || 15000);
const LEVEL_NAMES = { 1: "Nhớt", 2: "Quỷ lửa", 3: "Trùm" };

/* ------------------------------------------------------------------ câu hỏi */

// Nằm NGOÀI app/ để không bị phục vụ như file tĩnh (file có đáp án đúng).
const QUESTION_FILE = path.join(ROOT, "data", "questions.json");
const QUESTIONS = JSON.parse(fs.readFileSync(QUESTION_FILE, "utf8"));
const Q_BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

const POOLS = { 1: [], 2: [], 3: [] };
for (const q of QUESTIONS) POOLS[q.level].push(q.id);

// 3 người chơi đặc biệt "HIỆPTB", "vuduchuy", "hoang2f" (không phân biệt hoa/thường,
// có dấu hay không dấu): cùng chung 40 câu đầu cố định đúng C1..C40 theo thứ tự.
// Mọi người chơi khác bốc ngẫu nhiên như cũ.
const FIXED_NAMES_DEFAULT = "hieptb,vuduchuy,hoang2f";
const FIXED_PLAYERS = new Set(
  String(process.env.FIXED_NAME || FIXED_NAMES_DEFAULT)
    .split(",")
    .map((s) => foldName(s))
    .filter(Boolean),
);
const FIXED_COUNT = Math.max(0, Math.min(Number(process.env.FIXED_COUNT || 40), QUESTIONS.length));
const FIXED_IDS = [...QUESTIONS].sort((a, b) => a.id - b.id).slice(0, FIXED_COUNT).map((q) => q.id);
const FIXED_SET = new Set(FIXED_IDS);

if (QUESTIONS.length < 60) {
  console.warn(`[cảnh báo] ngân hàng chỉ có ${QUESTIONS.length} câu — nên có ít nhất 60`);
}

/* ------------------------------------------------------------------- trạng thái */

const S = {
  game: { status: "lobby", target: TARGET, limitMs: LIMIT_MS, startedAt: null, endedAt: null },
  players: new Map(),      // id -> player
  byToken: new Map(),      // token -> id
  byName: new Map(),       // nameKey -> id
  encs: new Map(),         // id -> encounter
  openByPlayer: new Map(), // playerId -> encounterId
};

const now = () => Date.now();
const uuid = () => crypto.randomUUID();

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Chuẩn hoá tên: NFC (để "Lân" gõ bằng bộ gõ khác nhau vẫn là một), bỏ khoảng trắng
 *  đầu/cuối, gộp khoảng trắng giữa, không phân biệt hoa/thường. */
function nameKeyOf(name) {
  return String(name || "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Bỏ dấu tiếng Việt để so tên: "HIỆPTB", "hiệptb", "hieptb" đều khớp nhau. */
function foldName(name) {
  return String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Bộ bài ngẫu nhiên của một người. Truyền exclude để loại các câu đã dùng ở phần cố định. */
function makeDecks(exclude = null) {
  const decks = {};
  for (const level of [1, 2, 3]) {
    const pool = exclude ? POOLS[level].filter((id) => !exclude.has(id)) : POOLS[level];
    decks[level] = { ids: shuffle(pool), pos: 0 };
  }
  return decks;
}

function drawQuestion(p, level) {
  const deck = p.decks[level];
  if (deck.pos >= deck.ids.length) {
    deck.ids = shuffle(deck.ids);
    deck.pos = 0;
  }
  const id = deck.ids[deck.pos];
  deck.pos += 1;
  return Q_BY_ID.get(id);
}

function nextEnemy(p) {
  if (p.count2 >= 3) return 3;
  if (p.streak1 >= 3) return 2;
  return 1;
}

/* ------------------------------------------------------------------ người chơi */

function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    score: p.score,
    streak1: p.streak1,
    count2: p.count2,
    scoreAt: p.scoreAt,
    place: p.place,
  };
}

function snapshot(p, extra = {}) {
  return {
    ok: true,
    now: now(),
    game: { ...S.game },
    player: p ? publicPlayer(p) : null,
    ...extra,
  };
}

function joinPlayer(rawName) {
  const name = String(rawName || "").normalize("NFC").trim().replace(/\s+/g, " ");
  if (name.length < 2) return { error: "Tên phải có ít nhất 2 ký tự.", code: "NAME_SHORT" };
  if (name.length > 24) return { error: "Tên tối đa 24 ký tự.", code: "NAME_LONG" };

  const key = nameKeyOf(name);
  if (S.byName.has(key)) {
    return { error: `Tên "${name}" đã có người dùng. Chọn tên khác.`, code: "NAME_TAKEN" };
  }
  if (S.game.status === "over") {
    return { error: "Ván đã kết thúc. Chờ giáo viên mở ván mới.", code: "GAME_OVER" };
  }

  // Riêng 3 người chơi cố định (HIỆPTB, vuduchuy, hoang2f): 40 câu đầu cố định;
  // sau đó bộ random đã loại 40 câu ấy. Người khác random như cũ.
  const isFixedPlayer = FIXED_PLAYERS.has(foldName(key));
  const p = {
    id: uuid(),
    token: uuid(),
    name,
    nameKey: key,
    score: 0,
    streak1: 0,
    count2: 0,
    scoreAt: now(),
    joinedAt: now(),
    place: null,
    fixedCount: isFixedPlayer ? FIXED_IDS.length : 0,
    served: 0,      // số trận đã phát
    decks: makeDecks(isFixedPlayer ? FIXED_SET : null),
  };
  S.players.set(p.id, p);
  S.byToken.set(p.token, p.id);
  S.byName.set(key, p.id);
  return { player: p, token: p.token };
}

function playerFromToken(token) {
  const id = S.byToken.get(String(token || ""));
  return id ? S.players.get(id) : null;
}

/* -------------------------------------------------------------------- trận đấu */

function openEncounter(p, level, q) {
  const enc = {
    id: uuid(),
    playerId: p.id,
    level,
    qid: q.id,
    startedAt: now(),
    deadline: now() + LIMIT_MS,
    status: "open",
    choice: null,
    correct: null,
    points: 0,
  };
  S.encs.set(enc.id, enc);
  S.openByPlayer.set(p.id, enc.id);
  return enc;
}

function createEncounter(p) {
  // Riêng 3 người chơi cố định: 40 câu đầu cố định C1..C40 theo thứ tự (đều là Quái 1).
  // Từ trận 31 mới chạy chu kỳ quái + bốc ngẫu nhiên như bình thường.
  if (p.served < p.fixedCount) {
    const q = Q_BY_ID.get(FIXED_IDS[p.served]);
    p.served += 1;
    return openEncounter(p, q.level, q);
  }
  p.served += 1;
  const level = nextEnemy(p);
  // Quái 2 "đã gặp" được tính ngay khi xuất hiện, không phải khi thắng.
  if (level === 2) {
    p.streak1 = 0;
    p.count2 += 1;
  }
  return openEncounter(p, level, drawQuestion(p, level));
}

function encounterView(enc) {
  const q = Q_BY_ID.get(enc.qid);
  return {
    id: enc.id,
    level: enc.level,
    levelName: LEVEL_NAMES[enc.level],
    stem: q.stem,
    opts: q.opts,          // KHÔNG gửi đáp án đúng
    startedAt: enc.startedAt,
    deadline: enc.deadline,
  };
}

/** Chấm một trận. choice = null/undefined nghĩa là hết giờ hoặc bỏ. */
function resolveEncounter(enc, choice) {
  const p = S.players.get(enc.playerId);
  const q = Q_BY_ID.get(enc.qid);
  const expired = now() > enc.deadline;
  const picked = Number.isInteger(choice) && choice >= 0 && choice <= 3 ? choice : null;
  const correct = !expired && picked !== null && picked === q.correct;

  enc.status = "closed";
  enc.choice = picked;
  enc.correct = correct;
  enc.answeredAt = now();

  if (correct) {
    enc.points = enc.level;
    p.score += enc.points;
    if (enc.level === 1) p.streak1 += 1;
  } else {
    enc.points = -enc.level;                       // sai thì trừ đúng bằng điểm của quái
    p.score = Math.max(0, p.score - enc.level);    // sàn 0
    p.streak1 = 0;
  }
  p.scoreAt = now();
  if (enc.level === 3) p.count2 = 0;      // xong Boss (thắng hay thua) -> về chu kỳ đầu

  S.openByPlayer.delete(p.id);

  if (p.score >= S.game.target && S.game.status === "running") endGame();

  return { correct, expired, points: enc.points, correctIndex: q.correct };   // chỉ lộ đáp án sau khi đã chấm
}

function endGame() {
  S.game.status = "over";
  S.game.endedAt = now();
  const ranked = [...S.players.values()].sort(
    (a, b) => b.score - a.score || a.scoreAt - b.scoreAt,
  );
  ranked.forEach((p, i) => { p.place = i + 1; });
  const top = ranked.slice(0, 3).map((p) => ({
    name: p.name, score: p.score, scoreAt: p.scoreAt, place: p.place,
  }));
  console.log("[kết thúc]", top.map((t) => `${t.place}. ${t.name} ${t.score}`).join(" | "));
  return top;
}

/* ----------------------------------------------------------------- hành động */

const actions = {
  join({ name }) {
    const r = joinPlayer(name);
    if (r.error) return { ok: false, code: r.code, error: r.error };
    return snapshot(r.player, { token: r.token });
  },

  resume({ token }) {
    const p = playerFromToken(token);
    if (!p) return { ok: false, code: "NO_SESSION", error: "Phiên không còn." };
    return snapshot(p);
  },

  state({ token }) {
    const p = playerFromToken(token);
    if (!p) return { ok: false, code: "NO_SESSION", error: "Phiên không còn." };
    const encId = S.openByPlayer.get(p.id);
    const enc = encId ? S.encs.get(encId) : null;
    return snapshot(p, enc && now() <= enc.deadline ? { encounter: encounterView(enc) } : {});
  },

  next({ token }) {
    const p = playerFromToken(token);
    if (!p) return { ok: false, code: "NO_SESSION", error: "Phiên không còn." };
    if (S.game.status === "over") return snapshot(p, { over: true });
    if (S.game.status === "lobby") {
      return snapshot(p, { waiting: true, error: "Chờ giáo viên bắt đầu." });
    }

    const openId = S.openByPlayer.get(p.id);
    if (openId) {
      const enc = S.encs.get(openId);
      if (now() <= enc.deadline) {
        return snapshot(p, { encounter: encounterView(enc) });   // trả lại trận đang mở
      }
      const res = resolveEncounter(enc, null);                   // quá hạn -> thua
      if (S.game.status === "over") return snapshot(p, { over: true, result: res });
    }

    const enc = createEncounter(p);
    return snapshot(p, { encounter: encounterView(enc) });
  },

  answer({ token, encounterId, choice }) {
    const p = playerFromToken(token);
    if (!p) return { ok: false, code: "NO_SESSION", error: "Phiên không còn." };
    if (S.game.status !== "running") {
      return snapshot(p, { over: S.game.status === "over", error: "Ván chưa chạy hoặc đã kết thúc." });
    }

    const enc = S.encs.get(String(encounterId || ""));
    if (!enc || enc.playerId !== p.id) {
      return { ok: false, code: "NO_ENCOUNTER", error: "Không tìm thấy trận." };
    }
    if (enc.status !== "open") {
      return { ok: false, code: "ALREADY_ANSWERED", error: "Câu này đã trả lời." };
    }

    const res = resolveEncounter(enc, choice);
    return snapshot(p, { result: { ...res, level: enc.level }, over: S.game.status === "over" });
  },

  board() {
    const players = [...S.players.values()]
      .sort((a, b) => b.score - a.score || a.scoreAt - b.scoreAt)
      .map((p) => ({ name: p.name, score: p.score, scoreAt: p.scoreAt, place: p.place }));
    return {
      ok: true,
      now: now(),
      game: { status: S.game.status, target: S.game.target, endedAt: S.game.endedAt },
      count: players.length,
      players,
    };
  },

  "host.state"({ key }) {
    if (!hostOk(key)) return { ok: false, code: "BAD_KEY", error: "Sai mã." };
    return {
      ok: true,
      now: now(),
      game: { ...S.game },
      count: S.players.size,
      players: [...S.players.values()]
        .sort((a, b) => b.score - a.score || a.scoreAt - b.scoreAt)
        .map((p) => ({ name: p.name, score: p.score, place: p.place })),
    };
  },

  "host.start"({ key }) {
    if (!hostOk(key)) return { ok: false, code: "BAD_KEY", error: "Sai mã." };
    if (S.game.status === "running") return { ok: false, error: "Ván đang chạy." };
    if (S.game.status === "over") {
      return { ok: false, error: "Ván trước đã kết thúc — bấm Reboot trước khi bắt đầu ván mới." };
    }
    if (S.players.size === 0) return { ok: false, error: "Chưa có người chơi nào." };
    S.game.status = "running";
    S.game.startedAt = now();
    S.game.endedAt = null;
    console.log("[bắt đầu]", S.players.size, "người chơi");
    return { ok: true, game: { ...S.game } };
  },

  "host.end"({ key }) {
    if (!hostOk(key)) return { ok: false, code: "BAD_KEY", error: "Sai mã." };
    if (S.game.status === "over") return { ok: true, game: { ...S.game } };
    S.game.status = "running";           // để endGame() chạy nhánh chốt
    const top = endGame();
    return { ok: true, game: { ...S.game }, top };
  },

  "host.reset"({ key }) {
    if (!hostOk(key)) return { ok: false, code: "BAD_KEY", error: "Sai mã." };
    S.players.clear();
    S.byToken.clear();
    S.byName.clear();
    S.encs.clear();
    S.openByPlayer.clear();
    S.game = { status: "lobby", target: TARGET, limitMs: LIMIT_MS, startedAt: null, endedAt: null };
    console.log("[reset] xoá toàn bộ người chơi");
    return { ok: true, game: { ...S.game } };
  },
};

function hostOk(key) {
  if (!key) return false;
  const h = crypto.createHash("sha256").update(String(key)).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(HOST_HASH));
}

/* --------------------------------------------------------------------- HTTP */

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

// Nén sẵn những loại này (Phaser 1,5 MB -> ~350 KB, quan trọng với 4G)
const COMPRESSIBLE = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".txt"]);
const gzipCache = new Map();   // file -> { mtimeMs, buf }

const PAGES = {
  "/": "index.html",
  "/play": "play.html",
  "/board": "board.html",
  "/host": "host.html",
};

// Đường dẫn không bao giờ được phục vụ (có đáp án đúng, docx gốc, mã nguồn nội bộ)
const BLOCKED = /^\/(data|source|server|tools|research)(\/|$)/i;

function serveStatic(req, res) {
  const url = new URL(req.url, "http://x");
  let rel = decodeURIComponent(url.pathname);
  if (PAGES[rel]) rel = "/" + PAGES[rel];

  // Chặn đọc thẳng những đường dẫn không bao giờ được phục vụ.
  if (BLOCKED.test(rel)) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("404");
    return;
  }

  const file = path.normalize(path.join(APP, rel));
  if (!file.startsWith(APP)) {           // chặn ../..
    res.writeHead(403).end("forbidden");
    return;
  }

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("404");
      return;
    }

    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || "application/octet-stream";
    const etag = `W/"${st.size}-${Math.floor(st.mtimeMs)}"`;
    // Mã nguồn phải được kiểm tra lại mỗi lần tải (ETag -> 304, rất nhẹ), nếu không
    // CDN/Cloudflare có thể trả JS cũ 10 phút sau khi deploy -> trộn mã cũ/mới.
    // Ảnh và font thì cache dài được.
    const cache = rel.endsWith(".html")
      ? "no-store"
      : (COMPRESSIBLE.has(ext) ? "no-cache" : "public, max-age=86400");
    const headers = { "content-type": type, "cache-control": cache, etag, vary: "Accept-Encoding" };

    // Trình duyệt đã có bản này -> 304, không gửi lại thân
    if (req.headers["if-none-match"] === etag) {
      res.writeHead(304, headers).end();
      return;
    }

    // HEAD: chỉ trả header (một số dịch vụ ping dùng HEAD)
    if (req.method === "HEAD") {
      res.writeHead(200, { ...headers, "content-length": st.size }).end();
      return;
    }

    const wantsGzip = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
    if (!wantsGzip || !COMPRESSIBLE.has(ext)) {
      res.writeHead(200, { ...headers, "content-length": st.size });
      fs.createReadStream(file).pipe(res);
      return;
    }

    const hit = gzipCache.get(file);
    if (hit && hit.mtimeMs === st.mtimeMs) {
      res.writeHead(200, { ...headers, "content-encoding": "gzip", "content-length": hit.buf.length });
      res.end(hit.buf);
      return;
    }

    fs.readFile(file, (readErr, buf) => {
      if (readErr) {
        res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end("500");
        return;
      }
      const gz = zlib.gzipSync(buf, { level: 9 });
      gzipCache.set(file, { mtimeMs: st.mtimeMs, buf: gz });
      res.writeHead(200, { ...headers, "content-encoding": "gzip", "content-length": gz.length });
      res.end(gz);
    });
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => {
      raw += c;
      if (raw.length > 64 * 1024) { reject(new Error("body too large")); req.destroy(); }
    });
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/health") {
      const json = JSON.stringify({
        ok: true,
        now: now(),
        game: S.game.status,
        players: S.players.size,
        questions: QUESTIONS.length,
        fixedCount: FIXED_IDS.length,
        fixedPlayers: [...FIXED_PLAYERS],
        limitMs: LIMIT_MS,
        target: TARGET,
        uptime: Math.round(process.uptime()),
        pid: process.pid,
        // Cho biết mã điều khiển là do cấu hình hay do máy tự sinh.
        // KHÔNG bao giờ trả chính mã ra.
        hostCodeGenerated: HOST_CODE_GENERATED,
        // Mã yếu (0001 hoặc quá ngắn) — người vận hành đã cố tình đặt.
        hostCodeWeak: HOST_CODE === "0001" || HOST_CODE.length < 6,
      });
      res.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      }).end(json);
      return;
    }

    if (req.url.startsWith("/api")) {
      if (req.method !== "POST") {
        res.writeHead(405, { "content-type": "application/json" }).end('{"ok":false,"error":"POST only"}');
        return;
      }
      const body = await readBody(req).catch(() => null);
      if (!body || typeof body !== "object") {
        res.writeHead(400, { "content-type": "application/json; charset=utf-8" })
          .end(JSON.stringify({ ok: false, code: "BAD_JSON", error: "Body phải là JSON." }));
        return;
      }
      const fn = actions[body.action];
      if (!fn) {
        res.writeHead(400, { "content-type": "application/json" })
          .end(JSON.stringify({ ok: false, code: "NO_ACTION", error: "action lạ" }));
        return;
      }
      let out;
      try {
        out = fn(body);
      } catch (err) {
        console.error("[api]", body.action, err);
        out = { ok: false, code: "SERVER_ERROR", error: "Lỗi máy chủ." };
      }
      const json = JSON.stringify(out);
      res.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "content-length": Buffer.byteLength(json),
      }).end(json);
      return;
    }
    serveStatic(req, res);
  } catch (err) {
    console.error(err);
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end("500");
  }
});

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) out.push(net.address);
    }
  }
  return out;
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  Đấu trường trắc nghiệm — ${QUESTIONS.length} câu, mục tiêu ${TARGET} điểm, ${LIMIT_MS / 1000}s/câu, ${FIXED_IDS.length} câu đầu cố định cho ${[...FIXED_PLAYERS].join(", ")}`);
  console.log(`  Máy này:      http://localhost:${PORT}`);
  for (const ip of lanAddresses()) console.log(`  Điện thoại:   http://${ip}:${PORT}`);
  console.log(`  Bảng xếp hạng: http://localhost:${PORT}/board`);

  if (HOST_CODE_GENERATED) {
    console.log("");
    console.log("  ⚠  CHƯA ĐẶT HOST_CODE — đã sinh mã ngẫu nhiên cho lần chạy này:");
    console.log(`     MÃ ĐIỀU KHIỂN: ${HOST_CODE}`);
    console.log("     Mã này đổi mỗi lần khởi động. Đặt biến môi trường HOST_CODE");
    console.log("     để có mã cố định (và không phải đọc log mỗi lần deploy).");
    console.log("");
  } else {
    const weak = HOST_CODE === "0001" || HOST_CODE.length < 6;
    console.log(`  Điều khiển:    http://localhost:${PORT}/host  (mã: ${weak ? HOST_CODE : "***"})`);
    if (weak) {
      console.log("");
      console.log(`  ⚠  HOST_CODE đang quá yếu ("${HOST_CODE}"). Hãy đổi sang mã >= 8 ký tự:`);
      console.log("     ai đoán được mã này có thể xoá bảng xếp hạng giữa giờ.");
    }
  }
  console.log("");
});
