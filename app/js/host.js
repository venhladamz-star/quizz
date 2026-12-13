/* Bảng điều khiển của giáo viên: mở khoá, bắt đầu, kết thúc, xoá. */
(() => {
  const $ = (id) => document.getElementById(id);
  const gate = $("gate");
  const panel = $("panel");
  const keyEl = $("key");
  const errEl = $("err");
  const msgEl = $("msg");
  const statusEl = $("status");
  const countEl = $("count");
  const listEl = $("list");
  const joinUrlEl = $("joinUrl");

  joinUrlEl.textContent = new URL(".", location.href).href;

  let key = sessionStorage.getItem("dtn.hostKey") || "";
  let timer = 0;

  const LABEL = { lobby: "Phòng chờ", running: "Đang chạy", over: "Đã kết thúc" };

  async function call(action, extra = {}) {
    return API.call(action, { key, ...extra });
  }

  async function refresh() {
    clearTimeout(timer);
    if (!key) return;
    try {
      const r = await call("host.state");
      if (!r.ok) {
        if (r.code === "BAD_KEY") return logout("Sai mã điều khiển.");
        return;
      }
      statusEl.textContent = LABEL[r.game.status] || r.game.status;
      countEl.textContent = String(r.count);
      listEl.innerHTML = (r.players || []).map((p) => `
        <div class="li"><span>${esc(p.name)}</span><b>${p.score}</b></div>`).join("")
        || '<p class="hint">Chưa có ai.</p>';
    } catch { /* bỏ qua, thử lại */ }
    timer = setTimeout(refresh, 1200);
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function logout(message) {
    key = "";
    sessionStorage.removeItem("dtn.hostKey");
    panel.hidden = true;
    gate.hidden = false;
    errEl.textContent = message || "";
    clearTimeout(timer);
  }

  function enter() {
    const v = keyEl.value.trim();
    if (!v) { errEl.textContent = "Nhập mã."; return; }
    key = v;
    errEl.textContent = "";
    call("host.state").then((r) => {
      if (!r.ok) { logout(r.error || "Sai mã."); return; }
      sessionStorage.setItem("dtn.hostKey", v);
      gate.hidden = true;
      panel.hidden = false;
      statusEl.textContent = LABEL[r.game.status] || r.game.status;
      countEl.textContent = String(r.count);
      refresh();
    }).catch(() => { errEl.textContent = "Không kết nối được máy chủ."; });
  }

  async function act(action, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    msgEl.textContent = "";
    const r = await call(action);
    if (!r.ok) { msgEl.textContent = r.error || "Lỗi."; return; }
    msgEl.textContent = "Xong.";
    refresh();
  }

  $("enter").addEventListener("click", enter);
  keyEl.addEventListener("keydown", (e) => { if (e.key === "Enter") enter(); });
  $("start").addEventListener("click", () => act("host.start"));
  $("end").addEventListener("click", () => act("host.end", "Kết thúc ván và chốt Top 3?"));
  $("reset").addEventListener("click", () =>
    act("host.reset", "Xoá toàn bộ người chơi và điểm? Không hoàn tác được."));

  if (key) {
    keyEl.value = key;
    call("host.state").then((r) => {
      if (r.ok) { gate.hidden = true; panel.hidden = false; refresh(); }
    }).catch(() => {});
  }
})();
