/* Lớp gọi API dùng chung cho cả 4 trang.
 * Mọi phản hồi đều kèm `now` của server -> tính offset để đồng hồ không lệch
 * khi máy học sinh chỉnh giờ sai.
 */
const API = (() => {
  let offset = 0;
  let lastError = null;

  async function call(action, payload = {}) {
    const res = await fetch(window.APP_CONFIG.apiBase, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (typeof json.now === "number") offset = json.now - Date.now();
    lastError = json.ok ? null : json.error || "Lỗi không rõ";
    return json;
  }

  return {
    call,
    serverNow: () => Date.now() + offset,
    remainingMs: (deadline) => Math.max(0, deadline - (Date.now() + offset)),
    get error() { return lastError; },
  };
})();

/* Lưu phiên trên máy: token để F5 không mất điểm, tên để điền sẵn. */
const Store = {
  get token() { return localStorage.getItem("dtn.token") || ""; },
  set token(v) { if (v) localStorage.setItem("dtn.token", v); },
  clear() { localStorage.removeItem("dtn.token"); localStorage.removeItem("dtn.name"); },
  get name() { return localStorage.getItem("dtn.name") || ""; },
  set name(v) { localStorage.setItem("dtn.name", v); },
  get hero() { return localStorage.getItem("dtn.hero") || "hero-1"; },
  set hero(v) { localStorage.setItem("dtn.hero", v); },
};
