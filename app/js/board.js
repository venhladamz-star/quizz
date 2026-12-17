/* Bảng xếp hạng cho máy chiếu.
 * Hỏi server mỗi 400ms — với 60 người chơi đây là vài KB, nhẹ hơn ảnh nền.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const rowsEl = $("rows");
  const emptyEl = $("empty");
  const metaEl = $("meta");
  const liveEl = $("live");
  const liveText = $("liveText");
  const winnersEl = $("winners");
  const podiumEl = $("podium");
  const joinUrlEl = $("joinUrl");
  const restEl = $("rest");

  const POLL = 400;
  // Số dòng lớn hiện vừa màn hình chiếu; phần còn lại hiện thành dải tên thu gọn
  // để lớp 65 người ai cũng thấy mình (trước đây cắt cứng ở 30).
  const bigRows = () => {
    const h = window.innerHeight || 900;
    return Math.max(12, Math.min(40, Math.floor((h - 230) / 52)));
  };

  joinUrlEl.textContent = new URL(".", location.href).href;

  /** HH:mm:ss.SSS theo giờ máy chiếu. */
  function stamp(ms) {
    if (!ms) return "—";
    const d = new Date(ms);
    const p = (n, w = 2) => String(n).padStart(w, "0");
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  let lastStatus = null;

  function render(data) {
    const all = data.players || [];
    const big = all.slice(0, bigRows());
    const rest = all.slice(big.length);
    liveEl.classList.add("on");

    if (data.game.status === "lobby") liveText.textContent = "Phòng chờ";
    else if (data.game.status === "running") liveText.textContent = "Trực tiếp";
    else liveText.textContent = "Đã kết thúc";

    metaEl.textContent = `${data.count} người chơi · mục tiêu ${data.game.target} điểm`;

    rowsEl.innerHTML = big.map((p, i) => {
      const place = i + 1;
      const cls = place === 1 ? "top1" : place === 2 ? "top2" : place === 3 ? "top3" : "";
      const medal = place <= 3 ? ["🥇", "🥈", "🥉"][place - 1] : String(place);
      return `<tr class="${cls}">
        <td class="rank">${medal}</td>
        <td class="name">${esc(p.name)}<span class="tsub">${stamp(p.scoreAt)}</span></td>
        <td class="score r">${p.score}</td>
        <td class="time r">${stamp(p.scoreAt)}</td>
      </tr>`;
    }).join("");

    // Phần còn lại: dải tên thu gọn để không ai bị khuất khỏi bảng
    if (rest.length) {
      restEl.hidden = false;
      restEl.innerHTML = rest.map((p, i) => `
        <span class="chip"><b>${big.length + i + 1}</b>${esc(p.name)}<i>${p.score}</i></span>`).join("");
    } else {
      restEl.hidden = true;
      restEl.innerHTML = "";
    }

    emptyEl.hidden = all.length > 0;

    if (data.game.status === "over" && lastStatus !== "over") showWinners(all);
    if (data.game.status !== "over") winnersEl.hidden = true;
    lastStatus = data.game.status;
  }

  function showWinners(list) {
    const top3 = list.slice(0, 3);
    if (!top3.length) return;
    const medals = ["🥇", "🥈", "🥉"];
    podiumEl.innerHTML = top3.map((p, i) => `
      <div class="item p${i + 1}">
        <span class="medal">${medals[i]}</span>
        <span class="nm">${esc(p.name)}</span>
        <span class="sc">${p.score}</span>
      </div>`).join("");
    winnersEl.hidden = false;
  }

  // Đóng màn Top 3 để thấy lại bảng và nút Reboot
  $("winnersClose")?.addEventListener("click", () => { winnersEl.hidden = true; });
  winnersEl.addEventListener("click", (e) => {
    if (e.target === winnersEl) winnersEl.hidden = true;
  });

  let failures = 0;

  async function poll() {
    try {
      const data = await API.call("board");
      failures = 0;
      render(data);
    } catch (err) {
      failures += 1;
      liveEl.classList.remove("on");
      liveText.textContent = `Mất kết nối (${failures}) — thử lại…`;
    } finally {
      setTimeout(poll, POLL);
    }
  }

  poll();

  /* ------------------------------------------------------------ reboot */
  const dlg = document.getElementById("wipeDialog");
  const codeEl = document.getElementById("wipeCode");
  const errEl = document.getElementById("wipeError");
  const goEl = document.getElementById("wipeGo");
  const cancelEl = document.getElementById("wipeCancel");
  const openEl = document.getElementById("wipe");

  if (openEl && dlg) {    openEl.addEventListener("click", () => {
      codeEl.value = "";
      errEl.textContent = "";
      dlg.showModal();
      setTimeout(() => codeEl.focus(), 60);
    });
    cancelEl.addEventListener("click", () => dlg.close());
    codeEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); goEl.click(); }
    });

    goEl.addEventListener("click", async () => {
      errEl.textContent = "";
      goEl.disabled = true;
      goEl.textContent = "Đang xoá…";
      try {
        const r = await API.call("host.reset", { key: codeEl.value.trim() });
        if (!r.ok) {
          errEl.textContent = r.code === "BAD_KEY" ? "Sai mã." : (r.error || "Không xoá được.");
          codeEl.select();
          return;
        }
        rowsEl.innerHTML = "";
        emptyEl.hidden = false;
        winnersEl.hidden = true;
        lastStatus = "lobby";
        liveEl.classList.add("on");
        liveText.textContent = "Phòng chờ";
        metaEl.textContent = "0 người chơi · mục tiêu " + cfg_target();
        dlg.close();
      } catch (err) {
        errEl.textContent = "Không kết nối được máy chủ.";
      } finally {
        goEl.disabled = false;
        goEl.textContent = "Xoá sạch";
      }
    });
  }

  function cfg_target() {
    return (window.APP_CONFIG && window.APP_CONFIG.target) || 40;
  }
})();
