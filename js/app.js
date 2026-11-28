/* fx-Web Calculator — UI and state */
(function () {
  "use strict";

  const APP_VERSION = "1.0.0";
  const STORE_KEY = "fxweb.v1";
  const E = window.CalcEngine;

  // ------------------------------------------------------------ key layout
  // a: action (insert:<token> or a command), label: HTML on the key, shift: {a, label}
  const LAYOUT = [
    {
      cls: "ctl",
      keys: [
        { a: "shift", label: "SHIFT", cls: "shift-key" },
        { a: "drg", label: "DRG", shift: { a: "menu", label: "SETUP" } },
        { a: "left", label: "◀", shift: { a: "home", label: "|◀" }, repeat: true },
        { a: "right", label: "▶", shift: { a: "end", label: "▶|" }, repeat: true },
        { a: "sd", label: "S⇔D", shift: { a: "eng", label: "ENG" } },
        { a: "menu", label: "☰", shift: { a: "replay", label: "▲ ulang" } },
      ],
    },
    {
      cls: "fn",
      keys: [
        { a: "insert:inv", label: "x⁻¹", shift: { a: "insert:fact", label: "x!" } },
        { a: "insert:sqrt(", label: "√x", shift: { a: "insert:cbrt(", label: "³√x" } },
        { a: "insert:sq", label: "x²", shift: { a: "insert:cube", label: "x³" } },
        { a: "insert:^", label: "xʸ", shift: { a: "insert:xroot(", label: "ʸ√x" } },
        { a: "insert:log(", label: "log", shift: { a: "insert:pow10(", label: "10ˣ" } },
        { a: "insert:ln(", label: "ln", shift: { a: "insert:exp(", label: "eˣ" } },
      ],
    },
    {
      cls: "fn",
      keys: [
        { a: "insert:neg", label: "(−)", shift: { a: "insert:abs(", label: "Abs" } },
        { a: "insert:pi", label: "π", shift: { a: "insert:e", label: "e" } },
        { a: "insert:sin(", label: "sin", shift: { a: "insert:asin(", label: "sin⁻¹" } },
        { a: "insert:cos(", label: "cos", shift: { a: "insert:acos(", label: "cos⁻¹" } },
        { a: "insert:tan(", label: "tan", shift: { a: "insert:atan(", label: "tan⁻¹" } },
        { a: "insert:pct", label: "%", shift: { a: "insert:ran", label: "Ran#" } },
      ],
    },
    {
      cls: "fn",
      keys: [
        { a: "mplus", label: "M+", shift: { a: "mminus", label: "M−" } },
        { a: "insert:M", label: "MR", shift: { a: "mclear", label: "MC" } },
        { a: "insert:(", label: "(" },
        { a: "insert:)", label: ")" },
        { a: "insert:nCr", label: "nCr", shift: { a: "insert:nPr", label: "nPr" } },
        { a: "eng", label: "ENG", shift: { a: "sd", label: "S⇔D" } },
      ],
    },
    { spacer: true },
    {
      cls: "num",
      keys: [
        { a: "insert:7", label: "7" },
        { a: "insert:8", label: "8" },
        { a: "insert:9", label: "9" },
        { a: "del", label: "DEL", cls: "accent", repeat: true },
        { a: "ac", label: "AC", cls: "accent" },
      ],
    },
    {
      cls: "num",
      keys: [
        { a: "insert:4", label: "4" },
        { a: "insert:5", label: "5" },
        { a: "insert:6", label: "6" },
        { a: "insert:*", label: "×" },
        { a: "insert:/", label: "÷" },
      ],
    },
    {
      cls: "num",
      keys: [
        { a: "insert:1", label: "1" },
        { a: "insert:2", label: "2" },
        { a: "insert:3", label: "3" },
        { a: "insert:+", label: "+" },
        { a: "insert:-", label: "−" },
      ],
    },
    {
      cls: "num",
      keys: [
        { a: "insert:0", label: "0" },
        { a: "insert:.", label: "." },
        { a: "insert:E", label: "×10ˣ", cls: "small-text", shift: { a: "insert:pi", label: "π" } },
        { a: "insert:Ans", label: "Ans", cls: "small-text" },
        { a: "eq", label: "=", shift: { a: "approx", label: "≈" } },
      ],
    },
  ];

  // Tokens that continue from the previous answer when pressed right after "=".
  const CONTINUES_ANS = new Set(["+", "-", "*", "/", "^", "sq", "cube", "inv", "fact", "pct", "nCr", "nPr", "xroot("]);

  // ------------------------------------------------------------------ state
  const state = {
    tokens: [],
    cursor: 0,
    shift: false,
    mode: "DEG",
    ans: 0,
    memory: 0,
    history: [],
    haptics: true,
    showingResult: false,
    value: null,
    display: "dec", // "dec" | "frac"
    eng: false,
    error: null,
    lastTokens: [],
  };

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      ["mode", "ans", "memory", "history", "haptics"].forEach((k) => {
        if (saved[k] !== undefined) state[k] = saved[k];
      });
    } catch (err) {
      /* first run or private mode */
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        mode: state.mode, ans: state.ans, memory: state.memory,
        history: state.history.slice(0, 50), haptics: state.haptics,
      }));
    } catch (err) {
      /* storage full or disabled */
    }
  }

  // --------------------------------------------------------------- elements
  const $ = (id) => document.getElementById(id);
  const calcEl = $("calc");
  const inputEl = $("input");
  const resultEl = $("result");
  const keysEl = $("keys");
  const sheetEl = $("sheet");
  const backdropEl = $("sheetBackdrop");
  const toastEl = $("toast");

  // ----------------------------------------------------------- rendering
  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function tokenHtml(t) {
    const text = E.TOKENS[t] || t;
    if (t === "nCr") return "<b>C</b>";
    if (t === "nPr") return "<b>P</b>";
    return escapeHtml(text);
  }

  function numberHtml(v, eng) {
    const p = E.formatParts(v, 10, eng);
    if (p.plain !== undefined) return escapeHtml(p.plain);
    return `${escapeHtml(p.mantissa)}×10<sup>${p.exponent}</sup>`;
  }

  function valueHtml(v, display, eng) {
    if (display === "frac") {
      const f = E.toFraction(v);
      if (f) {
        const sign = f.numerator < 0 ? "-" : "";
        return `${sign}<span class="frac"><span>${Math.abs(f.numerator)}</span><span>${f.denominator}</span></span>`;
      }
    }
    return numberHtml(v, eng);
  }

  function render() {
    // input line
    let html = "";
    const showCursor = !state.showingResult && !state.error;
    state.tokens.forEach((t, i) => {
      if (showCursor && i === state.cursor) html += '<span class="cursor" id="cur"></span>';
      html += `<span class="tok">${tokenHtml(t)}</span>`;
    });
    if (showCursor && state.cursor === state.tokens.length) html += '<span class="cursor" id="cur"></span>';
    inputEl.innerHTML = html;
    const cur = document.getElementById("cur");
    if (cur) {
      const left = cur.offsetLeft;
      if (left < inputEl.scrollLeft + 10) inputEl.scrollLeft = Math.max(0, left - 30);
      else if (left > inputEl.scrollLeft + inputEl.clientWidth - 10) inputEl.scrollLeft = left - inputEl.clientWidth + 30;
    } else {
      inputEl.scrollLeft = inputEl.scrollWidth;
    }

    // result line
    resultEl.className = "result";
    if (state.error) {
      resultEl.classList.add("error");
      resultEl.innerHTML = `${state.error.kind === "syntax" ? "Syntax ERROR" : "Math ERROR"}` +
        '<span class="error-hint">[AC] Batal&nbsp;&nbsp;[◀][▶] Ke ralat</span>';
    } else if (state.showingResult && state.value !== null) {
      resultEl.innerHTML = valueHtml(state.value, state.display, state.eng);
      if (resultEl.textContent.length > 13) resultEl.classList.add("small");
    } else {
      resultEl.innerHTML = "";
    }

    // indicators
    $("indShift").classList.toggle("on", state.shift);
    $("indMem").classList.toggle("on", state.memory !== 0);
    $("indMode").textContent = state.mode[0];
    $("indFrac").classList.toggle("on", state.showingResult && state.display === "frac");
    $("indEng").classList.toggle("on", state.showingResult && state.eng);
    $("indHist").classList.toggle("on", state.history.length > 0);
    calcEl.classList.toggle("shift-on", state.shift);
  }

  // -------------------------------------------------------------- feedback
  let toastTimer = null;
  function toast(message, ms) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms || 1600);
  }

  function haptic() {
    if (state.haptics && navigator.vibrate) {
      try {
        navigator.vibrate(8);
      } catch (err) {
        /* not allowed */
      }
    }
  }

  // --------------------------------------------------------------- editing
  function beginEditing(cursorAt) {
    if (state.showingResult || state.error) {
      if (state.showingResult && state.tokens.length === 0) state.tokens = state.lastTokens.slice();
      state.showingResult = false;
      state.cursor = cursorAt === undefined ? state.tokens.length : cursorAt;
      state.error = null;
    }
  }

  function insert(token) {
    if (state.error) {
      beginEditing(state.error.position);
    }
    if (state.showingResult) {
      state.showingResult = false;
      state.tokens = CONTINUES_ANS.has(token) ? ["Ans"] : [];
      state.cursor = state.tokens.length;
    }
    state.tokens.splice(state.cursor, 0, token);
    state.cursor++;
  }

  function evaluate(forceDecimal) {
    if (state.showingResult && state.tokens.length === 0) {
      return;
    }
    const tokens = state.tokens.length ? state.tokens : state.lastTokens;
    if (!tokens.length) {
      return;
    }
    try {
      const value = E.evaluate(tokens, { mode: state.mode, ans: state.ans, memory: state.memory });
      state.value = value;
      state.ans = value;
      state.showingResult = true;
      state.error = null;
      state.eng = false;
      state.display = !forceDecimal && E.isExact(tokens) && E.toFraction(value) ? "frac" : "dec";
      state.lastTokens = tokens.slice();
      state.history.unshift({ tokens: tokens.slice(), value, mode: state.mode });
      state.history = state.history.slice(0, 50);
      save();
      return value;
    } catch (err) {
      if (err instanceof E.CalcError) {
        state.error = { kind: err.kind, position: Math.min(err.position, tokens.length) };
        state.tokens = tokens.slice();
        state.showingResult = false;
        return null;
      }
      throw err;
    }
  }

  function memoryAdd(sign) {
    let value = state.showingResult ? state.value : evaluate(false);
    if (value === null || value === undefined) return;
    state.memory += sign * value;
    if (Math.abs(state.memory) < 1e-15) state.memory = 0;
    save();
    toast(`M = ${E.formatNumber(state.memory)}`);
  }

  function run(action) {
    if (action === "shift") {
      state.shift = !state.shift;
      return;
    }
    if (action.startsWith("insert:")) {
      insert(action.slice(7));
      return;
    }
    switch (action) {
      case "eq": evaluate(false); break;
      case "approx": evaluate(true); break;
      case "ac":
        state.tokens = [];
        state.cursor = 0;
        state.error = null;
        state.showingResult = false;
        state.value = null;
        break;
      case "del":
        if (state.error) {
          beginEditing(state.error.position);
        } else if (state.showingResult) {
          beginEditing();
        } else if (state.cursor > 0) {
          state.tokens.splice(state.cursor - 1, 1);
          state.cursor--;
        }
        break;
      case "left":
        if (state.error) beginEditing(state.error.position);
        else if (state.showingResult) beginEditing(state.tokens.length);
        else state.cursor = state.cursor > 0 ? state.cursor - 1 : state.tokens.length;
        break;
      case "right":
        if (state.error) beginEditing(state.error.position);
        else if (state.showingResult) beginEditing(0);
        else state.cursor = state.cursor < state.tokens.length ? state.cursor + 1 : 0;
        break;
      case "home":
        beginEditing(0);
        state.cursor = 0;
        break;
      case "end":
        beginEditing();
        state.cursor = state.tokens.length;
        break;
      case "drg": {
        const order = ["DEG", "RAD", "GRA"];
        state.mode = order[(order.indexOf(state.mode) + 1) % 3];
        save();
        syncSettings();
        toast(`Mod sudut: ${state.mode}`);
        break;
      }
      case "sd":
        if (state.showingResult && state.value !== null) {
          if (state.display === "frac") {
            state.display = "dec";
          } else if (E.toFraction(state.value)) {
            state.display = "frac";
            state.eng = false;
          } else {
            toast("Tiada bentuk pecahan");
          }
        }
        break;
      case "eng":
        if (state.showingResult && state.value !== null) {
          state.eng = !state.eng;
          if (state.eng) state.display = "dec";
        }
        break;
      case "mplus": memoryAdd(1); break;
      case "mminus": memoryAdd(-1); break;
      case "mclear":
        state.memory = 0;
        save();
        toast("Memori dikosongkan");
        break;
      case "replay":
        if (state.history.length) loadHistory(0);
        break;
      case "menu": openSheet(); break;
      default: break;
    }
  }

  function press(key, shifted) {
    const def = shifted && key.shift ? key.shift : key;
    const action = def.a;
    if (action !== "shift") state.shift = false;
    run(action);
    render();
  }

  // ---------------------------------------------------------- build keypad
  function buildKeys() {
    LAYOUT.forEach((row) => {
      if (row.spacer) {
        const s = document.createElement("div");
        s.className = "spacer-row";
        keysEl.appendChild(s);
        return;
      }
      const rowEl = document.createElement("div");
      rowEl.className = `krow ${row.cls}`;
      row.keys.forEach((key) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `key ${row.cls} ${key.cls || ""}`;
        btn.setAttribute("aria-label", (key.label || "").replace(/<[^>]+>/g, ""));
        btn.innerHTML = `<span class="shift-label">${key.shift ? key.shift.label : ""}</span><span class="cap">${key.label}</span>`;
        attachPress(btn, key);
        rowEl.appendChild(btn);
      });
      keysEl.appendChild(rowEl);
    });
  }

  function attachPress(btn, key) {
    let repeatDelay = null;
    let repeatTimer = null;
    const stop = () => {
      btn.classList.remove("pressed");
      clearTimeout(repeatDelay);
      clearInterval(repeatTimer);
    };
    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      if (ev.button !== undefined && ev.button > 0) return;
      btn.classList.add("pressed");
      haptic();
      const shifted = state.shift;
      press(key, shifted);
      if (key.repeat) {
        repeatDelay = setTimeout(() => {
          repeatTimer = setInterval(() => press(key, false), 80);
        }, 420);
      }
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => btn.addEventListener(type, stop));
    btn.addEventListener("click", (ev) => ev.preventDefault());
  }

  // ------------------------------------------------------------- keyboard
  const KEYBOARD = {
    "0": "insert:0", "1": "insert:1", "2": "insert:2", "3": "insert:3", "4": "insert:4",
    "5": "insert:5", "6": "insert:6", "7": "insert:7", "8": "insert:8", "9": "insert:9",
    ".": "insert:.", ",": "insert:.", "+": "insert:+", "-": "insert:-", "*": "insert:*", "x": "insert:*",
    "/": "insert:/", "^": "insert:^", "(": "insert:(", ")": "insert:)", "!": "insert:fact", "%": "insert:pct",
    "p": "insert:pi", "e": "insert:e", "a": "insert:Ans", "s": "insert:sin(", "c": "insert:cos(", "t": "insert:tan(",
    "l": "insert:ln(", "g": "insert:log(", "r": "insert:sqrt(",
    "Enter": "eq", "=": "eq", "Backspace": "del", "Escape": "ac", "Delete": "ac",
    "ArrowLeft": "left", "ArrowRight": "right", "Home": "home", "End": "end", "ArrowUp": "replay",
  };

  document.addEventListener("keydown", (ev) => {
    if (sheetEl.classList.contains("open") || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const action = KEYBOARD[ev.key];
    if (!action) return;
    ev.preventDefault();
    state.shift = false;
    run(action);
    render();
  });

  // ---------------------------------------------------- history / settings
  function historyEntryHtml(entry) {
    const expr = entry.tokens.map(tokenHtml).join("");
    const frac = E.isExact(entry.tokens) && E.toFraction(entry.value) ? "frac" : "dec";
    return `<div class="h-expr">${expr}</div><div class="h-res">${valueHtml(entry.value, frac, false)}</div>`;
  }

  function renderHistory() {
    const list = $("history");
    if (!state.history.length) {
      list.innerHTML = '<li class="empty">Tiada sejarah lagi</li>';
      return;
    }
    list.innerHTML = state.history.map((h, i) => `<li data-i="${i}">${historyEntryHtml(h)}</li>`).join("");
  }

  function loadHistory(i) {
    const entry = state.history[i];
    if (!entry) return;
    state.tokens = entry.tokens.slice();
    state.cursor = state.tokens.length;
    state.showingResult = false;
    state.error = null;
  }

  function syncSettings() {
    document.querySelectorAll("#modeSeg button").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.mode));
    $("hapticToggle").checked = state.haptics;
  }

  function openSheet() {
    renderHistory();
    syncSettings();
    backdropEl.hidden = false;
    sheetEl.classList.add("open");
    sheetEl.setAttribute("aria-hidden", "false");
  }

  function closeSheet() {
    sheetEl.classList.remove("open");
    sheetEl.setAttribute("aria-hidden", "true");
    backdropEl.hidden = true;
  }

  backdropEl.addEventListener("click", closeSheet);
  $("history").addEventListener("click", (ev) => {
    const li = ev.target.closest("li[data-i]");
    if (!li) return;
    loadHistory(Number(li.dataset.i));
    closeSheet();
    render();
  });
  $("clearHistory").addEventListener("click", () => {
    state.history = [];
    save();
    renderHistory();
    render();
  });
  $("modeSeg").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-mode]");
    if (!b) return;
    state.mode = b.dataset.mode;
    save();
    syncSettings();
    render();
  });
  $("hapticToggle").addEventListener("change", (ev) => {
    state.haptics = ev.target.checked;
    save();
  });

  // Swipe the sheet down to close it.
  let sheetStartY = null;
  sheetEl.addEventListener("touchstart", (ev) => {
    sheetStartY = sheetEl.scrollTop <= 0 ? ev.touches[0].clientY : null;
  }, { passive: true });
  sheetEl.addEventListener("touchend", (ev) => {
    if (sheetStartY !== null && ev.changedTouches[0].clientY - sheetStartY > 70) closeSheet();
    sheetStartY = null;
  });

  // ------------------------------------------------------------ install PWA
  const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let deferredPrompt = null;

  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    deferredPrompt = ev;
    $("installChip").hidden = false;
    $("installBtn").hidden = false;
  });

  async function promptInstall() {
    if (!deferredPrompt) {
      openSheet();
      return;
    }
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("installChip").hidden = true;
    $("installBtn").hidden = true;
    if (choice.outcome === "accepted") toast("Dipasang ke skrin utama");
  }

  $("installChip").addEventListener("click", promptInstall);
  $("installBtn").addEventListener("click", promptInstall);
  window.addEventListener("appinstalled", () => {
    $("installChip").hidden = true;
    $("installBtn").hidden = true;
  });

  function setupInstallHints() {
    if (isStandalone()) {
      $("installRow").hidden = true;
      return;
    }
    if (isIOS) {
      $("iosHint").hidden = false;
      $("installChip").hidden = false;
      $("installChip").textContent = "Pasang";
      $("installChip").addEventListener("click", () => openSheet());
      if (!localStorage.getItem("fxweb.iosHintShown")) {
        localStorage.setItem("fxweb.iosHintShown", "1");
        setTimeout(() => toast("Tekan Kongsi ⬆︎ → Tambah ke Skrin Utama", 4000), 1200);
      }
    }
  }

  // ---------------------------------------------------------- service worker
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloaded || !navigator.serviceWorker.controller) return;
      reloaded = true;
      toast("Versi baharu dipasang", 1500);
    });
  }

  // Block pinch-zoom and long-press menus on the keypad (native feel).
  document.addEventListener("gesturestart", (ev) => ev.preventDefault());
  calcEl.addEventListener("contextmenu", (ev) => ev.preventDefault());

  // ------------------------------------------------------------------ start
  load();
  $("version").textContent = `v${APP_VERSION}`;
  buildKeys();
  setupInstallHints();
  syncSettings();
  render();

  // Expose for automated UI checks.
  window.fxWeb = { state, press: (action) => { run(action); render(); } };
})();
