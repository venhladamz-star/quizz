/* Đấu trường: Phaser vẽ sân đấu, HTML vẽ câu hỏi.
 * Toàn bộ luật chơi do server quyết định — file này chỉ hiển thị.
 */
(() => {
  const cfg = window.APP_CONFIG;
  const $ = (id) => document.getElementById(id);

  const el = {
    who: $("who"), score: $("score"), c2: $("c2"), pips: $("pips"), prog: $("prog"),
    shell: $("shell"), tag: $("tag"),
    qbar: $("qbar"), qfill: $("qfill"), qmeta: $("qmeta"), qtime: $("qtime"),
    qstem: $("qstem"), answers: $("answers"), qcard: $("qcard"),
    overlay: $("overlay"), overlayBox: $("overlayBox"), mute: $("mute"),
  };

  const LEVEL = {
    1: { name: "Quái 1 · Nhớt", cls: "lv1" },
    2: { name: "Quái 2 · Quỷ lửa", cls: "lv2" },
    3: { name: "Trùm · Nhện khổng lồ", cls: "lv3" },
  };

  /* ------------------------------------------------------------- Phaser */

  const Arena = {
    scene: null,
    pendingLevel: null,
    pendingHero: null,
    setMonster(level) {
      if (this.scene) this.scene.setMonster(level);
      else this.pendingLevel = level;          // Phaser còn đang tải -> áp sau
    },
    attack() { this.scene?.attack(); },
    kill() { this.scene?.kill(); },
    hurt() { this.scene?.hurt(); },
    reset() { this.scene?.resetAll(); },
    setHero(key) {
      if (this.scene) this.scene.setHero(key);
      else this.pendingHero = key;
    },
    onReady(scene) {
      this.scene = scene;
      if (this.pendingHero) { scene.setHero(this.pendingHero); this.pendingHero = null; }
      if (this.pendingLevel) { scene.setMonster(this.pendingLevel); this.pendingLevel = null; }
    },
  };

  // Kích thước sân đấu khác nhau theo thiết bị đã chọn ở màn hình đầu.
  // Điện thoại: khung gần vuông (480×400) để nhân vật chiếm được bề ngang.
  // Laptop: khung rộng (960×340) tận dụng màn hình ngang.
  const IS_PHONE = (document.documentElement.dataset.device || "laptop") === "phone";
  const SIZE = IS_PHONE ? { w: 480, h: 400 } : { w: 960, h: 340 };
  // Tỉ lệ khung, dùng lại trong CSS (--arena-ratio) để không bị viền đen.
  document.documentElement.style.setProperty("--arena-ratio", (SIZE.w / SIZE.h).toFixed(4));

  class ArenaScene extends Phaser.Scene {
    constructor() { super("arena"); }

    preload() {
      const images = {
        "hero-1": "assets/sprites/hero-1.png",
        "hero-2": "assets/sprites/hero-2.png",
        "hero-3": "assets/sprites/hero-3.png",
        "hero-4": "assets/sprites/hero-4.png",
        "mob-slime": "assets/sprites/mob-slime.png",
        "mob-imp": "assets/sprites/mob-imp.png",
        "mob-spider": "assets/sprites/mob-spider.png",
        "mob-ghost": "assets/sprites/mob-ghost.png",
        "mob-crab": "assets/sprites/mob-crab.png",
        "mob-crab2": "assets/sprites/mob-crab2.png",
        sword: "assets/sprites/sword.png",
        potion: "assets/sprites/potion.png",
        heart: "assets/sprites/heart.png",
        torch: "assets/sprites/torch.png",
        chest: "assets/sprites/chest.png",
        crate: "assets/sprites/crate.png",
        "wall-top": "assets/sprites/wall-top.png",
        "wall-bottom": "assets/sprites/wall-bottom.png",
      };
      for (let i = 1; i <= 6; i += 1) images[`floor-${i}`] = `assets/sprites/floor-${i}.png`;
      for (const [k, v] of Object.entries(images)) this.load.image(k, v);
    }

    create() {
      const W = this.scale.width;
      const H = this.scale.height;
      const k = W / 960;                 // hệ số phóng theo bề ngang
      this.W = W;
      this.H = H;
      this.k = k;

      this.cameras.main.setBackgroundColor("#1b1424");

      const groundY = H - Math.round(H * 0.135);

      // Nền: cát có đốm, bầu trời tối dần phía trên, đường chân trời ấm
      this.add.tileSprite(0, 0, W, H, "floor-2").setOrigin(0, 0);

      const horizon = Math.round(H * 0.30);
      // Dải tối phía trên do CSS (.arena-shell::after) vẽ để mượt, không dùng
      // nhiều hình chữ nhật xếp lớp (sẽ thấy vạch ngang).
      this.add.rectangle(W / 2, horizon, W, 2, 0xc98a4a, 0.22).setOrigin(0.5, 0);

      this.add.tileSprite(0, 0, W, Math.max(24, 34 * k), "wall-top").setOrigin(0, 0).setAlpha(0.92);
      this.add.tileSprite(0, H - Math.max(18, 24 * k), W, Math.max(18, 24 * k), "wall-bottom")
        .setOrigin(0, 0).setAlpha(0.85);

      const heroX = Math.round(W * (IS_PHONE ? 0.30 : 0.26));
      const mobX = Math.round(W * (IS_PHONE ? 0.72 : 0.73));

      // Đạo cụ hai bên
      this.add.image(80 * k, groundY, "chest").setOrigin(0.5, 1).setScale(4 * k).setAlpha(0.95);
      this.add.image(W - 74 * k, groundY, "crate").setOrigin(0.5, 1).setScale(4 * k).setAlpha(0.95);

      this.add.ellipse(heroX, groundY + 4, 150 * k, 26 * k, 0x0d0912, 0.45);
      this.mobShadow = this.add.ellipse(mobX, groundY + 4, 170 * k, 30 * k, 0x0d0912, 0.45);
      this.bossGlow = this.add.circle(mobX, groundY - 80 * k, 120 * k, 0xe04a3a, 0);

      const base = IS_PHONE ? 6.5 : 9;
      this.baseScale = base;

      this.hero = this.add.image(heroX, groundY, "hero-1").setOrigin(0.5, 1).setScale(base);
      this.mob = this.add.image(mobX, groundY, "mob-slime").setOrigin(0.5, 1).setScale(base);

      this.groundY = groundY;
      this.heroBaseX = heroX;
      this.mobBaseX = mobX;

      this.tweens.add({
        targets: this.hero, y: groundY - 8 * k, duration: 950,
        yoyo: true, repeat: -1, ease: "Sine.inOut",
      });
      this.tweens.add({
        targets: this.mob, y: groundY - 10 * k, duration: 1150,
        yoyo: true, repeat: -1, ease: "Sine.inOut",
      });

      Arena.onReady(this);
    }

    setHero(key) {
      if (!key || !this.textures.exists(key)) return;
      this.hero.setTexture(key);
    }

    setMonster(level) {
      const b = this.baseScale;
      const map = { 1: ["mob-slime", b], 2: ["mob-imp", b * 1.12], 3: ["mob-spider", b * 1.5] };
      const [key, scale] = map[level] || map[1];
      this.mob.setTexture(key).clearTint().setAngle(0).setAlpha(1).setX(this.mobBaseX);
      this.mob.setScale(scale * 0.15);
      this.tweens.killTweensOf(this.mob);
      this.tweens.add({ targets: this.mob, scale, duration: 340, ease: "Back.out" });
      this.tweens.add({
        targets: this.mob, y: this.groundY - (level === 3 ? 16 : 10) * this.k,
        duration: 900 + level * 160, yoyo: true, repeat: -1, ease: "Sine.inOut",
      });
      if (level === 3) {
        this.mobShadow.setDisplaySize(230 * this.k, 38 * this.k);
        this.tweens.add({ targets: this.bossGlow, alpha: 0.12, duration: 700, yoyo: true, repeat: -1 });
        SFX.boss();
      } else {
        this.mobShadow.setDisplaySize((level === 2 ? 190 : 165) * this.k, (level === 2 ? 32 : 28) * this.k);
        this.tweens.killTweensOf(this.bossGlow);
        this.bossGlow.setAlpha(0);
      }
    }

    attack() {
      if (!this.hero) return;
      const k = this.k;
      SFX.swing();
      this.tweens.add({ targets: this.hero, x: this.heroBaseX + 96 * k, duration: 110, yoyo: true, ease: "Quad.out" });
      const slash = this.add.image(this.mob.x - 70 * k, this.mob.y - 74 * k, "sword")
        .setScale(7 * k).setAngle(-38).setAlpha(0.95).setDepth(40);
      this.tweens.add({
        targets: slash, angle: 30, alpha: 0, x: slash.x + 46 * k, duration: 280,
        onComplete: () => slash.destroy(),
      });
      this.time.delayedCall(120, () => {
        SFX.hit();
        this.mob.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.cameras.main.shake(110, 0.006);
        this.tweens.add({ targets: this.mob, x: this.mobBaseX + 26 * k, duration: 90, yoyo: true });
        this.time.delayedCall(95, () => this.mob.clearTint());
        this.burst(this.mob.x, this.mob.y - 60 * k, 0xffd76a, 9);
      });
    }

    kill() {
      const mob = this.mob;
      this.burst(mob.x, mob.y - 60 * this.k, 0xfff2c0, 16);
      this.tweens.add({
        targets: mob, alpha: 0, y: mob.y - 54 * this.k, angle: 18,
        scaleX: mob.scaleX * 1.3, scaleY: mob.scaleY * 1.3,
        duration: 430, ease: "Quad.in",
      });
    }

    hurt() {
      SFX.hurt();
      this.cameras.main.shake(220, 0.013);
      const flash = this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0xe04a3a)
        .setAlpha(0.34).setDepth(60);
      this.tweens.add({ targets: flash, alpha: 0, duration: 420, onComplete: () => flash.destroy() });
      this.hero.setTint(0xff7a6a);
      this.tweens.add({
        targets: this.hero, angle: -15, duration: 120, yoyo: true,
        onComplete: () => { this.hero.clearTint(); this.hero.setAngle(0); },
      });
      this.burst(this.hero.x, this.hero.y - 60 * this.k, 0xff8a7a, 7);
    }

    burst(x, y, color, n) {
      const k = this.k;
      for (let i = 0; i < n; i += 1) {
        const r = this.add.rectangle(x, y, 7 * k, 7 * k, color).setDepth(50);
        const a = Math.random() * Math.PI * 2;
        const d = (40 + Math.random() * 80) * k;
        this.tweens.add({
          targets: r, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d - 24 * k,
          alpha: 0, scale: 0.2, angle: Math.random() * 180,
          duration: 420 + Math.random() * 280, ease: "Quad.out",
          onComplete: () => r.destroy(),
        });
      }
    }

    resetAll() {
      this.mob.clearTint().setAlpha(1).setAngle(0);
      this.hero.clearTint().setAngle(0).setX(this.heroBaseX);
    }
  }

  if (window.Phaser) {
    // eslint-disable-next-line no-new
    new Phaser.Game({
      type: Phaser.AUTO,
      parent: "shell",
      width: SIZE.w,
      height: SIZE.h,
      backgroundColor: "#1b1424",
      pixelArt: true,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [ArenaScene],
    });
  } else {
    el.shell.insertAdjacentHTML("beforeend",
      '<p class="hint" style="padding:40px;text-align:center">Không tải được Phaser — vẫn chơi được, chỉ mất phần hình.</p>');
  }

  /* --------------------------------------------------------------- HUD */

  function paintHud(p, game) {
    if (!p) return;
    lastPlayer = p;
    el.who.textContent = p.name;
    el.score.textContent = p.score;
    el.c2.textContent = p.count2;
    el.pips.innerHTML = "";
    for (let i = 0; i < 3; i += 1) {
      const d = document.createElement("i");
      if (i < p.streak1) d.className = "on";
      el.pips.appendChild(d);
    }
    el.pips.classList.toggle("boss", p.count2 >= 3);
    if (el.prog) {
      const target = (game && game.target) || 40;
      el.prog.style.width = `${Math.min(100, (p.score / target) * 100)}%`;
    }
    if (game && game.status === "over") el.tag.textContent = "KẾT THÚC";
  }

  function pop(text, kind, x, y) {
    const d = document.createElement("div");
    d.className = `pop ${kind}`;
    d.textContent = text;
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    el.shell.appendChild(d);
    setTimeout(() => d.remove(), 950);
  }

  function setTag(level) {
    const info = LEVEL[level] || LEVEL[1];
    el.tag.textContent = info.name;
    el.tag.className = `tag ${info.cls}`;
  }

  /* ------------------------------------------------------------ câu hỏi */

  let current = null;
  let answered = false;
  let raf = 0;
  let ticked = false;
  let pollTimer = 0;
  let lastPlayer = null;   // ảnh chụp người chơi mới nhất, để màn kết thúc hiện đúng điểm/hạng
  let gameWatch = 0;       // nhịp hỏi server xem ván đã kết thúc chưa
  let submitRetry = 0;     // hẹn giờ gửi lại câu trả lời khi mất mạng

  /** Trong lúc đang chơi, hỏi server mỗi 3 s: ván có bị kết thúc từ máy khác không. */
  function watchGame() {
    clearTimeout(gameWatch);
    gameWatch = setTimeout(async () => {
      let r = null;
      try { r = await API.call("state", { token: Store.token }); } catch { /* mất mạng, thử lại */ }
      if (!r) { watchGame(); return; }
      if (!r.ok) { Store.clear(); location.replace("./"); return; }
      paintHud(r.player, r.game);
      if (r.game.status === "over") { finish(); return; }
      watchGame();
    }, 3000);
  }

  function clearTimer() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ticked = false;
  }

  function startTimer(deadline) {
    clearTimer();
    const total = cfg.limitMs;
    const step = () => {
      const left = API.remainingMs(deadline);
      const pct = Math.max(0, Math.min(1, left / total));
      el.qfill.style.transform = `scaleX(${pct})`;
      el.qtime.textContent = `${(left / 1000).toFixed(1)}s`;
      el.qbar.classList.toggle("warn", pct <= 0.5 && pct > 0.22);
      el.qbar.classList.toggle("danger", pct <= 0.22);
      if (left <= 3000 && left > 0 && !ticked) { ticked = true; SFX.tick(); }
      if (left <= 0) {
        if (!answered) { answered = true; submit(null); }
        return;
      }
      raf = requestAnimationFrame(step);
    };
    step();
  }

  function renderQuestion(enc) {
    current = enc;
    answered = false;
    clearTimer();
    el.qcard.hidden = false;
    setTag(enc.level);
    Arena.reset();
    Arena.setMonster(enc.level);
    el.qstem.textContent = enc.stem;
    el.qmeta.textContent = `${["", "Quái 1", "Quái 2", "Câu trùm"][enc.level] || "Câu"} · +${enc.level} nếu đúng · −${enc.level} nếu sai`;

    el.answers.innerHTML = "";
    enc.opts.forEach((text, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ans";
      b.dataset.index = String(i);
      b.innerHTML = `<span class="key">${"ABCD"[i]}</span><span>${escapeHtml(text)}</span>`;
      b.addEventListener("click", () => choose(i));
      el.answers.appendChild(b);
    });

    startTimer(enc.deadline);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function lockAnswers(picked) {
    [...el.answers.children].forEach((b) => {
      b.disabled = true;
      if (picked !== null && Number(b.dataset.index) === picked) b.classList.add("picked");
    });
  }

  /** Tô xanh đáp án đúng sau khi chấm; đáp án đã chọn mà sai thì tô đỏ. */
  function revealCorrect(res) {
    if (!Number.isInteger(res.correctIndex)) return;
    [...el.answers.children].forEach((b) => {
      const i = Number(b.dataset.index);
      if (i === res.correctIndex) b.classList.add("right");
      else if (b.classList.contains("picked")) b.classList.add("wrong");
    });
  }

  async function choose(index) {
    if (answered || !current) return;
    answered = true;
    clearTimer();
    lockAnswers(index);
    await submit(index);
  }

  async function submit(choice) {
    if (!current) return;
    let r;
    try {
      r = await API.call("answer", {
        token: Store.token, encounterId: current.id, choice,
      });
    } catch (err) {
      // Mất mạng đúng lúc gửi: KHÔNG được bỏ rơi câu trả lời (trước đây người chơi
      // bị kẹt vì nút đã khoá mà không có gì xảy ra). Hiện thông báo và gửi lại.
      console.error(err);
      showOverlay(`
        <h2>Mất kết nối</h2>
        <p class="sub">Đang gửi lại câu trả lời…</p>
        <p class="hint">Giữ tab này mở. Khi có mạng, câu trả lời sẽ được gửi tiếp.</p>`);
      clearTimeout(submitRetry);
      submitRetry = setTimeout(() => submit(choice), 1500);
      return;
    }
    clearTimeout(submitRetry);
    hideOverlay();

    if (!r.ok) {
      if (r.code === "GAME_OVER") return finish();
      if (r.code === "NO_SESSION") { Store.clear(); location.replace("./"); return; }
      return loadNext();
    }

    paintHud(r.player, r.game);

    // Không có `result` = server từ chối (ván đã dừng, câu đã đóng…).
    // Không diễn hoạt cảnh trúng/trượt để khỏi báo sai cho người chơi.
    if (!r.result) {
      if (r.over) return finish();
      return loadNext();
    }

    const res = r.result;
    revealCorrect(res);
    if (res.correct) {
      Arena.attack();
      setTimeout(() => Arena.kill(), 140);
      SFX.win();
      pop(`+${res.points}`, "gain", 620, 150);
    } else {
      Arena.hurt();
      SFX.lose();
      pop(`−${res.level || 1}`, "loss", 150, 150);
    }

    // Giữ đáp án đúng trên màn hình 1,5 s để học sinh kịp đọc; máy chủ cũ
    // (chưa gửi correctIndex) thì giữ nhịp cũ.
    const delay = Number.isInteger(res.correctIndex) ? 1500 : (res.correct ? 1250 : 1350);
    setTimeout(() => {
      if (r.over) finish();
      else loadNext();
    }, delay);
  }

  /* -------------------------------------------------------------- vòng lặp */

  async function loadNext() {
    let r;
    try {
      r = await API.call("next", { token: Store.token });
    } catch (err) {
      console.error(err);
      showOverlay("<h2>Mất kết nối</h2><p class=\"sub\">Đang thử lại…</p>");
      setTimeout(loadNext, 1500);
      return;
    }
    if (!r.ok) {
      if (r.code === "NO_SESSION") { Store.clear(); location.replace("./"); return; }
      showOverlay(`<h2>Lỗi</h2><p class="sub">${escapeHtml(r.error || "")}</p>`);
      return;
    }
    paintHud(r.player, r.game);
    if (r.over) return finish();
    if (r.waiting) return showWaiting();
    if (r.encounter) { hideOverlay(); renderQuestion(r.encounter); watchGame(); }
  }

  function showWaiting() {
    showOverlay(`
      <h2>Chờ giáo viên</h2>
      <p class="sub">Bạn đã vào phòng với tên <b>${escapeHtml(Store.name || "")}</b>.<br>
      Ván sẽ bắt đầu khi giáo viên bấm “Bắt đầu”.</p>
      <p class="hint">Giữ tab này mở. Điểm và tiến trình được giữ nguyên nếu lỡ F5.</p>`);
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      const r = await API.call("state", { token: Store.token });
      if (!r.ok) {
        // Giáo viên đã Reboot -> phiên này không còn, về trang nhập tên.
        Store.clear();
        location.replace("./");
        return;
      }
      if (r.game.status === "running") loadNext();
      else if (r.game.status === "over") { paintHud(r.player, r.game); finish(); }
      else showWaiting();
    }, 1500);
  }

  function finish() {
    clearTimer();
    clearTimeout(gameWatch);
    clearTimeout(submitRetry);
    const p = lastPlayer || {};
    const place = p.place || 0;
    const medal = place === 1 ? "🥇" : place === 2 ? "🥈" : place === 3 ? "🥉" : "🏁";
    showOverlay(`
      <h2>Kết thúc</h2>
      <p class="sub">${medal} Hạng <b>${place || "—"}</b> · <b>${p.score ?? "—"}</b> điểm</p>
      <p class="hint">Mở bảng xếp hạng trên máy chiếu để xem Top 3.</p>
      <div class="row" style="justify-content:center;margin-top:14px">
        <a class="btn" href="board.html">Bảng xếp hạng</a>
      </div>`);
  }

  function showOverlay(html) {
    el.overlayBox.innerHTML = html;
    el.overlay.hidden = false;
  }
  function hideOverlay() { el.overlay.hidden = true; }

  /* ------------------------------------------------------------------ boot */

  async function boot() {
    if (!Store.token) { location.replace("./"); return; }
    let r;
    try {
      r = await API.call("resume", { token: Store.token });
    } catch (err) {
      showOverlay("<h2>Không kết nối được máy chủ</h2><p class=\"sub\">Kiểm tra wifi rồi tải lại trang.</p>");
      return;
    }
    if (!r.ok) { Store.clear(); location.replace("./"); return; }

    state = r;
    Store.name = r.player.name;
    paintHud(r.player, r.game);
    Arena.setHero(Store.hero);

    if (r.game.status === "lobby") showWaiting();
    else if (r.game.status === "over") finish();
    else loadNext();

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !answered && current) {
        if (API.remainingMs(current.deadline) <= 0) { answered = true; submit(null); }
      }
    });
  }

  let state = null;

  el.mute.textContent = SFX.muted ? "🔇" : "🔊";
  el.mute.addEventListener("click", () => {
    const m = SFX.toggle();
    el.mute.textContent = m ? "🔇" : "🔊";
  });

  boot();
})();
