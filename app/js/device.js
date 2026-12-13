/* Chọn thiết bị — quyết định bố cục của cả app.
 *
 * Người dùng chọn ở màn hình đầu tiên (Laptop / Điện thoại). Lựa chọn được nhớ
 * trong localStorage; các trang sau chỉ việc đọc `document.documentElement.dataset.device`.
 *
 * Nếu chưa chọn, tự đoán: con trỏ thô (cảm ứng) hoặc bề ngang nhỏ -> điện thoại.
 * Ngưỡng 600px lấy theo Material 3 "compact" (điện thoại dọc).
 */
const Device = (() => {
  const KEY = "dtn.device";

  function auto() {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 600;
    return coarse || narrow ? "phone" : "laptop";
  }

  function get() {
    const v = localStorage.getItem(KEY);
    return v === "phone" || v === "laptop" ? v : "";
  }

  function apply(v) {
    const d = v || get() || auto();
    document.documentElement.dataset.device = d;
    return d;
  }

  function set(v) {
    localStorage.setItem(KEY, v);
    apply(v);
  }

  function clear() {
    localStorage.removeItem(KEY);
  }

  apply();

  return { get, set, clear, auto, apply, get current() { return document.documentElement.dataset.device; } };
})();
