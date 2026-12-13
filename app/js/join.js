/* Trang vào trận: nhập tên, chọn nhân vật, kiểm tra trùng tên. */
(() => {
  const $ = (id) => document.getElementById(id);
  const nameEl = $("name");
  const errEl = $("err");
  const goBtn = $("go");
  const resumeBtn = $("resume");
  const resumeName = $("resumeName");
  const heroesEl = $("heroes");

  const HEROES = [
    { key: "hero-1", label: "Hiệp sĩ" },
    { key: "hero-2", label: "Cung thủ" },
    { key: "hero-3", label: "Đầu bếp" },
    { key: "hero-4", label: "Pháp sư" },
  ];

  /* Chọn nhân vật */
  HEROES.forEach((h) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hero-pick";
    b.dataset.key = h.key;
    b.title = h.label;
    b.innerHTML = `<img src="assets/sprites/${h.key}.png" alt="${h.label}" width="48" height="48">`;
    b.addEventListener("click", () => {
      Store.hero = h.key;
      paintHeroes();
    });
    heroesEl.appendChild(b);
  });

  function paintHeroes() {
    const cur = Store.hero;
    [...heroesEl.children].forEach((b) => {
      b.classList.toggle("on", b.dataset.key === cur);
    });
  }
  paintHeroes();

  /* Nếu đã có phiên: cho vào lại */
  async function checkSession() {
    if (!Store.token) return;
    try {
      const r = await API.call("resume", { token: Store.token });
      if (r.ok && r.player) {
        Store.name = r.player.name;
        resumeName.textContent = r.player.name;
        resumeBtn.hidden = false;
        nameEl.value = r.player.name;
        resumeBtn.href = "play.html";
      } else {
        Store.clear();
      }
    } catch { /* server chưa bật */ }
  }

  function showError(msg) {
    errEl.textContent = msg;
  }

  async function join() {
    const name = nameEl.value.trim().replace(/\s+/g, " ");
    showError("");
    if (name.length < 2) { showError("Nhập tên ít nhất 2 ký tự."); nameEl.focus(); return; }

    goBtn.disabled = true;
    goBtn.textContent = "Đang vào…";
    let r;
    try {
      r = await API.call("join", { name });
    } catch (err) {
      console.error(err);
      showError("Không kết nối được máy chủ. Kiểm tra wifi rồi thử lại.");
      goBtn.disabled = false;
      goBtn.textContent = "Vào trận ⚔";
      return;
    }

    if (!r.ok) {
      showError(r.error || "Không vào được.");
      goBtn.disabled = false;
      goBtn.textContent = "Vào trận ⚔";
      nameEl.select();
      return;
    }

    Store.token = r.token;
    Store.name = r.player.name;
    location.href = "play.html";
  }

  goBtn.addEventListener("click", join);
  nameEl.addEventListener("keydown", (e) => { if (e.key === "Enter") join(); });

  nameEl.value = Store.name;
  checkSession();
  nameEl.focus();
})();
