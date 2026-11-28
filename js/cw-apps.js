/*
 * fx-Web CW — applications and menus (fx-991CW behaviour, see the user's guide)
 * HOME app grid, SETTINGS, VARIABLE, FUNCTION, CATALOG, TOOLS, FORMAT and the apps:
 * Calculate, Statistics, Distribution, Spreadsheet, Table, Equation, Inequality, Complex,
 * Base-N, Matrix, Vector, Ratio, Math Box.
 */
(function () {
  "use strict";
  const S = window.CWShell;
  const { W, F, Editor, esc, MenuScreen, MessageScreen, FormScreen, GridScreen } = S;
  const { applyInput, editorKey, isInputAction } = S;
  const st = () => S.state;
  const cfg = () => S.state.settings;

  // Base-N display tokens
  Object.assign(W.TOKENS, {
    pd: "d", ph: "h", pb: "b", po: "o", and: " and ", or: " or ", xor: " xor ", xnor: " xnor ", "Not(": "Not(", "Neg(": "Neg(",
  });
  ["A", "B", "C", "D", "E", "F"].forEach((h) => {
    W.TOKENS["h" + h] = h;
  });

  const valueHTML = (v, opts) => F.valueHTML(v, cfg(), opts || {});
  const decHTML = (v) => F.decimalHTML(W.snapReal(v), cfg());
  const numberHTML = (v, symbolic) => valueHTML(W.cx(W.snapReal(v)), { symbolic: !!symbolic });

  // ------------------------------------------------------------- app icons
  const pic = (body) => `<svg viewBox="0 0 40 22" aria-hidden="true">${body}</svg>`;
  const APPS = [
    { id: "calc", name: "Calculate", icon: '<span class="ic-txt">√<small>▫</small>÷<i>x</i></span>' },
    { id: "statistics", name: "Statistics", icon: pic('<g fill="currentColor"><rect x="7" y="12" width="5" height="8"/><rect x="14" y="5" width="5" height="15"/><rect x="21" y="9" width="5" height="11"/><rect x="28" y="14" width="5" height="6"/></g>') },
    { id: "distribution", name: "Distribution", icon: pic('<path d="M3 20C12 20 14 3 20 3S28 20 37 20" fill="none" stroke="currentColor" stroke-width="2.4"/>') },
    { id: "spreadsheet", name: "Spreadsheet", icon: pic('<g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="3" width="30" height="16"/><path d="M5 8h30M5 13.5h30M13 3v16M20.5 3v16M28 3v16"/></g>') },
    { id: "table", name: "Table", icon: pic('<g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="8" y="3" width="11" height="16"/><rect x="21" y="3" width="11" height="16"/><path d="M8 8h11M21 8h11"/></g>') },
    { id: "equation", name: "Equation", icon: '<span class="ic-txt b">XY=0</span>' },
    { id: "inequality", name: "Inequality", icon: '<span class="ic-txt b">XY&gt;0</span>' },
    { id: "complex", name: "Complex", icon: '<span class="ic-txt boxed"><i>i</i>∠</span>' },
    { id: "basen", name: "Base-N", icon: '<span class="ic-txt b">2 8<sup>10</sup><sup>16</sup></span>' },
    { id: "matrix", name: "Matrix", icon: pic('<g fill="none" stroke="currentColor" stroke-width="2"><path d="M11 3H7v16h4M29 3h4v16h-4"/></g><g fill="currentColor"><rect x="13" y="6" width="4" height="4"/><rect x="23" y="6" width="4" height="4"/><rect x="13" y="12" width="4" height="4"/><rect x="23" y="12" width="4" height="4"/></g>') },
    { id: "vector", name: "Vector", icon: pic('<g fill="none" stroke="currentColor" stroke-width="2"><path d="M11 3H7v16h4M29 3h4v16h-4M12 16 27 6M21 6h6v6"/></g>') },
    { id: "ratio", name: "Ratio", icon: '<span class="ic-txt b">A:B</span>' },
    { id: "mathbox", name: "Math Box", icon: pic('<g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="12" y="2" width="17" height="17" rx="3"/></g><g fill="currentColor"><circle cx="16.5" cy="6.5" r="1.7"/><circle cx="20.5" cy="10.5" r="1.7"/><circle cx="24.5" cy="14.5" r="1.7"/></g>') },
  ];
  const APP_BY_ID = {};
  APPS.forEach((a) => {
    APP_BY_ID[a.id] = a;
  });

  // ============================================================ HOME
  class HomeScreen {
    constructor() {
      this.isHome = true;
      this.cls = "s-home";
      this.sel = Math.max(0, APPS.findIndex((a) => a.id === st().app));
      this.topRow = Math.floor(this.sel / 3);
    }
    render() {
      const row = Math.floor(this.sel / 3);
      if (row < this.topRow) this.topRow = row;
      if (row > this.topRow + 1) this.topRow = row - 1;
      const shown = APPS.slice(this.topRow * 3, this.topRow * 3 + 6);
      return '<div class="home-grid">' + shown.map((a, k) => {
        const i = this.topRow * 3 + k;
        return `<div class="app${i === this.sel ? " sel" : ""}"><div class="ic">${a.icon}</div><div class="nm">${a.name}</div></div>`;
      }).join("") + `</div><div class="home-bar"><i style="top:${(this.topRow / (Math.ceil(APPS.length / 3) - 1)) * 60}%"></i></div>`;
    }
    hints() {
      return { up: this.topRow > 0, down: this.topRow + 2 < Math.ceil(APPS.length / 3) };
    }
    key(a) {
      const n = APPS.length;
      switch (a) {
        case "left": this.sel = (this.sel - 1 + n) % n; return true;
        case "right": this.sel = (this.sel + 1) % n; return true;
        case "up": if (this.sel >= 3) this.sel -= 3; return true;
        case "down": this.sel = Math.min(n - 1, this.sel + 3); return true;
        case "pgup": this.sel = Math.max(0, this.sel - 6); return true;
        case "pgdn": this.sel = Math.min(n - 1, this.sel + 6); return true;
        case "ok": case "exe": launch(APPS[this.sel].id); return true;
        case "back": case "ac": case "home":
          if (S.stack.length > 1) S.pop();
          return true;
        default: return true;
      }
    }
  }

  const homeScreen = () => new HomeScreen();

  function launch(id, initial) {
    const factory = APP_FACTORY[id] || APP_FACTORY.calc;
    st().app = APP_FACTORY[id] ? id : "calc";
    const base = factory();
    base.appId = st().app;
    S.resetTo(base);
    if (!initial) S.save();
  }

  // ============================================================ generic
  class InputScreen {
    // o: {title, hint, init (serial), onExe(tokens, screen)}
    constructor(o) {
      this.o = o;
      this.ed = new Editor();
      if (o.init) this.ed.load(o.init);
      this.cls = "s-input";
    }
    render() {
      const line = cfg().io.startsWith("LineI");
      const title = this.o.title ? `<div class="m-title">${this.o.title}</div>` : "";
      const hint = this.o.hint ? `<div class="hint">${this.o.hint}</div>` : "";
      return `${title}<div class="input hscroll math">${this.ed.render({ line })}</div>${hint}`;
    }
    key(a) {
      if (a === "exe" || a === "ok") {
        const tokens = this.ed.flatten();
        try {
          this.o.onExe(tokens, this);
        } catch (e) {
          S.error(e, () => this.ed.cursorToToken(e.position || 0));
        }
        return true;
      }
      if (a === "ac") {
        this.ed.clear();
        return true;
      }
      if (a === "back") {
        S.pop();
        return true;
      }
      if (editorKey(this.ed, a)) return true;
      return a === "up" || a === "down";
    }
    acceptInput(item) {
      applyInput(this.ed, item);
    }
    tools() {
      return [{ label: "Undo", action: () => { S.pop(); this.ed.undo(); } }];
    }
  }

  function confirmScreen(question, onYes) {
    return new MenuScreen({
      title: question,
      items: [
        { label: "Yes", action: () => { S.pop(); onYes(); } },
        { label: "No", action: () => S.pop() },
      ],
      sel: 1,
    });
  }

  // read-only list of label = value lines
  function resultList(title, rows) {
    return new MenuScreen({
      title,
      readonly: true,
      cls: "results",
      items: rows.map(([label, html]) => ({ label, value: html, cls: label.replace(/<[^>]+>/g, "").length > 9 ? "two" : "" })),
    });
  }

  // ============================================================ CALCULATE (+ Complex, Base-N, Matrix, Vector)
  const CONTINUE = new Set(["tok:+", "tok:-", "tok:*", "tok:/", "tpl:pow", "tok:sq", "tok:cube", "tok:inv", "tok:fact",
    "tok:pct", "tpl:frac", "tok:udeg", "tok:urad", "tok:ugra", "tok:toPolar", "tok:toRect", "tok:nCr", "tok:nPr",
    "tok:dot", "tok:angle", "tok:dms", "tok:and", "tok:or", "tok:xor", "tok:xnor"]);
  const FORMAT_KEYS = {
    Standard: "standard", Decimal: "decimal", "Prime Factor": "prime", "Improper Fraction": "improper",
    "Mixed Fraction": "mixed", "ENG Notation": "eng", Sexagesimal: "sexa", "Rectangular Coord": "rect", "Polar Coord": "polar",
  };
  const BASE_NAMES = { DEC: "Decimal", HEX: "Hexadecimal", BIN: "Binary", OCT: "Octal" };

  class CalcScreen {
    constructor(kind) {
      this.kind = kind; // calc | complex | basen | matrix | vector
      this.ed = new Editor();
      this.entries = [];
      this.mode = "input"; // input | result | history
      this.view = 0;
      this.fmt = "standard";
      this.engShift = 0;
      this.cls = "s-calc";
    }
    status() {
      if (this.kind === "complex") return `<span class="ind">${cfg().complex === "polar" ? "∠" : "<i>i</i>"}</span>`;
      if (this.kind === "basen") return `<span class="ind">${BASE_NAMES[st().baseMode].slice(0, 3)}</span>`;
      if (this.kind === "matrix") return '<span class="ind">MAT</span>';
      if (this.kind === "vector") return '<span class="ind">VCT</span>';
      return "";
    }
    hints() {
      if (this.mode === "history") return { up: this.view > 0, down: true };
      return { up: this.entries.length > 0, down: false };
    }
    shownEntry() {
      if (this.mode === "history") return this.entries[this.view];
      return this.entries[this.entries.length - 1];
    }
    render() {
      const line = cfg().io.startsWith("LineI");
      if (this.mode === "input") {
        const prev = this.entries[this.entries.length - 1];
        let h = "";
        if (prev && !this.ed.isEmpty()) h = "";
        h += `<div class="input hscroll math">${this.ed.render({ line })}</div>`;
        if (this.kind === "basen") h += `<div class="result dim">${esc(BASE_NAMES[st().baseMode])}</div>`;
        return h;
      }
      const e = this.shownEntry();
      const view = new Editor();
      view.load(e.serial);
      const expr = `<div class="input hscroll math">${view.render({ line, cursor: false })}</div>`;
      const isLast = e === this.entries[this.entries.length - 1] && this.mode === "result";
      return `${expr}<div class="result hscroll right math">${this.resultHTML(e, isLast)}</div>`;
    }
    resultHTML(e, isLast) {
      if (e.base) return `<span class="basen">${esc(W.baseNFormat(e.value, st().baseMode))}</span>`;
      if (e.multi) return e.multi.map(([n, v]) => `<div class="multi"><i>${n}</i>=${valueHTML(v, { exact: false })}</div>`).join("");
      let fmt = isLast ? this.fmt : e.approx ? "decimal" : "standard";
      return valueHTML(e.value, { exact: e.exact, symbolic: e.symbolic, format: fmt, engShift: this.engShift, line: cfg().io === "LineI/LineO" });
    }

    key(a) {
      if (this.mode === "history") return this.historyKey(a);
      switch (a) {
        case "exe": case "ok": this.execute(false); return true;
        case "approx": this.execute(true); return true;
        case "format": this.openFormat(); return true;
        case "ac": case "on":
          this.ed.clear();
          this.mode = "input";
          this.fmt = "standard";
          return true;
        case "qr":
          S.toast("QR (hasil bahagi & baki) belum disokong dalam fx-Web");
          return true;
        default: break;
      }
      if (this.mode === "result") {
        if (this.fmt === "eng" && (a === "left" || a === "right")) {
          this.engShift += a === "right" ? 1 : -1;
          return true;
        }
        if (a === "left" || a === "right") {
          this.loadEntry(this.entries[this.entries.length - 1], a === "left");
          return true;
        }
        if (a === "up") {
          if (this.entries.length > 1) {
            this.mode = "history";
            this.view = this.entries.length - 2;
          }
          return true;
        }
        if (a === "down") return true;
        if (a === "del" || a === "ins") {
          this.loadEntry(this.entries[this.entries.length - 1], true);
          editorKey(this.ed, a);
          return true;
        }
        if (isInputAction(a)) {
          this.startNew(a);
          this.input(a);
          return true;
        }
        return false;
      }
      // input mode
      if (a === "up" || a === "down") {
        if (editorKey(this.ed, a)) return true;
        if (a === "up" && this.entries.length) {
          this.mode = "history";
          this.view = this.entries.length - 1;
        }
        return true;
      }
      if (isInputAction(a)) {
        this.input(a);
        return true;
      }
      if (["del", "ins", "left", "right"].includes(a)) {
        editorKey(this.ed, a);
        return true;
      }
      return false;
    }

    historyKey(a) {
      const e = this.entries[this.view];
      switch (a) {
        case "up": this.view = Math.max(0, this.view - 1); return true;
        case "down":
          if (this.view < this.entries.length - 1) this.view++;
          else this.mode = "result";
          return true;
        case "left": case "right": this.loadEntry(e, a === "left"); return true;
        case "del": this.loadEntry(e, true); this.ed.del(); return true;
        case "exe": case "ok": this.loadEntry(e, true); this.execute(false); return true;
        case "ac": case "on": case "back": this.mode = "input"; this.ed.clear(); return true;
        default: break;
      }
      if (isInputAction(a)) {
        this.mode = "result";
        this.startNew(a);
        this.input(a);
        return true;
      }
      return a !== "format" ? false : true;
    }

    loadEntry(e, cursorEnd) {
      this.ed.load(e.serial, cursorEnd);
      this.mode = "input";
      this.fmt = "standard";
    }

    startNew(a) {
      this.ed.clear();
      this.mode = "input";
      this.fmt = "standard";
      this.engShift = 0;
      if (CONTINUE.has(a) || a.startsWith("tok:eng:") || a.startsWith("tok:cv:")) this.ed.insert("Ans");
    }

    input(a) {
      if (this.kind === "basen") {
        const m = /^tok:var:([A-F])$/.exec(a);
        if (m) a = "tok:h" + m[1];
        if (a === "tok:." || a === "tpl:frac" || a === "tpl:e10") return;
      }
      editorKey(this.ed, a);
    }

    acceptInput(item) {
      const first = item.tok ? "tok:" + item.tok : item.tpl ? "tpl:" + item.tpl : item.seq[0];
      if (this.mode !== "input") this.startNew(first);
      applyInput(this.ed, item);
    }

    execute(approx) {
      if (this.mode === "result") {
        const last = this.entries[this.entries.length - 1];
        if (!last) return;
        this.ed.load(last.serial);
      }
      const tokens = this.ed.flatten();
      if (!tokens.length) return;
      const serial = this.ed.serialize();
      try {
        const entry = this.evaluate(tokens);
        entry.serial = serial;
        entry.approx = approx;
        this.entries.push(entry);
        if (this.entries.length > 30) this.entries.shift();
        this.mode = "result";
        this.fmt = approx ? "decimal" : "standard";
        this.engShift = 0;
      } catch (e) {
        S.error(e, () => {
          this.mode = "input";
          this.ed.cursorToToken(e.position || 0);
        });
      }
    }

    evaluate(tokens) {
      const s = st();
      if (this.kind === "basen") {
        W.baseNEval.ans = s.baseAns;
        const v = W.baseNEval(tokens, s.baseMode);
        s.baseAns = v;
        return { value: v, base: true };
      }
      const r = W.evaluate(tokens, S.env({ complex: this.kind === "complex" }));
      const v = r.value;
      if (v instanceof W.Mat) s.matAns = v;
      else if (v instanceof W.Vct) s.vctAns = v;
      else {
        s.ans = v;
        s.ansExact = !!r.exact;
      }
      if (r.side && r.side.store) {
        s.vars.x = r.side.store.x;
        s.vars.y = r.side.store.y;
      }
      return { value: v, exact: r.exact, symbolic: r.symbolic, multi: r.side && r.side.multi };
    }

    openFormat() {
      if (this.mode === "input") {
        if (this.ed.isEmpty()) return;
        this.execute(false);
        if (this.mode !== "result") return;
      }
      if (this.mode === "history") this.mode = "result";
      const e = this.entries[this.entries.length - 1];
      if (!e || e.multi) return;
      if (e.base) {
        const modes = ["DEC", "HEX", "BIN", "OCT"];
        S.push(new MenuScreen({
          sel: modes.indexOf(st().baseMode),
          items: modes.map((m) => ({ label: BASE_NAMES[m], action: () => { st().baseMode = m; S.pop(); } })),
        }));
        return;
      }
      const opts = F.formatOptions(e.value, { exact: e.exact, complexApp: this.kind === "complex" });
      if (!opts.length) return;
      const current = Object.keys(FORMAT_KEYS).find((k) => FORMAT_KEYS[k] === this.fmt);
      S.push(new MenuScreen({
        sel: Math.max(0, opts.indexOf(current)),
        items: opts.map((o) => ({
          label: o,
          action: () => {
            this.fmt = FORMAT_KEYS[o];
            this.engShift = 0;
            S.pop();
          },
        })),
      }));
    }

    tools() {
      const items = [{ label: "Undo", action: () => { S.pop(); if (this.mode !== "input") this.mode = "input"; this.ed.undo(); } }];
      if (this.kind === "basen") {
        ["DEC", "HEX", "BIN", "OCT"].forEach((m) => items.push({
          label: BASE_NAMES[m], radio: st().baseMode === m,
          action: () => { st().baseMode = m; S.pop(); },
        }));
      }
      if (this.kind === "matrix") items.push({ label: "Define Matrix", sub: true, action: () => { S.pop(); S.push(tensorVarMenu(this, "Mat")); } });
      if (this.kind === "vector") items.push({ label: "Define Vector", sub: true, action: () => { S.pop(); S.push(tensorVarMenu(this, "Vct")); } });
      items.push({ label: "Delete History", action: () => { this.entries = []; this.mode = "input"; S.pop(); } });
      return items;
    }
  }

  // ============================================================ VARIABLE
  const VAR_NAMES = ["A", "B", "C", "D", "E", "F", "x", "y", "z"];

  function variableMenu(target) {
    if (target && target.kind === "matrix") return tensorVarMenu(target, "Mat");
    if (target && target.kind === "vector") return tensorVarMenu(target, "Vct");
    const menu = new MenuScreen({
      cls: "vars",
      noDigits: true,
      items: () => VAR_NAMES.map((n) => ({
        label: `<i>${n}</i>=`,
        value: S.numHTML(st().vars[n] || W.cx(0)),
        action: () => S.push(varActionMenu(n, target)),
      })),
      key: (a, m) => {
        if (a === "tools") {
          S.push(new MenuScreen({
            items: [{ label: "Delete All", action: () => { S.pop(); S.push(confirmScreen("Delete All Variables?", () => { st().vars = {}; })); } }],
          }));
          return true;
        }
        if (/^tok:([0-9.]|neg|-|\()$/.test(a) || a === "tpl:frac") {
          S.push(varEditScreen(VAR_NAMES[m.sel], target, a));
          return true;
        }
        return false;
      },
    });
    return menu;
  }

  function varActionMenu(n, target) {
    const canRecall = !!(target && target.acceptInput);
    return new MenuScreen({
      title: `<i>${n}</i>=${S.numHTML(st().vars[n] || W.cx(0))}`,
      items: [
        { label: "Recall", disabled: !canRecall, action: () => { S.popTo(target); target.acceptInput({ tok: "var:" + n }); } },
        { label: "Store", action: () => { st().vars[n] = st().ans; S.pop(); } },
        { label: "Edit", action: () => { S.pop(); S.push(varEditScreen(n, target)); } },
      ],
    });
  }

  function varEditScreen(n, target, firstAction) {
    const scr = new InputScreen({
      title: `<i>${n}</i>=`,
      onExe: (tokens) => {
        if (!tokens.length) {
          S.pop();
          return;
        }
        const r = W.evaluate(tokens, S.env({ complex: !!(target && target.kind === "complex") }));
        if (!(r.value instanceof W.Cx)) throw new W.CalcError("math");
        st().vars[n] = r.value;
        S.pop();
      },
    });
    if (firstAction) editorKey(scr.ed, firstAction);
    return scr;
  }

  // ============================================================ FUNCTION
  function fnPreview(name) {
    const serial = (st().fdefSerial || {})[name];
    if (!serial) return "";
    const ed = new Editor();
    ed.load(serial);
    return `<span class="math sm">${ed.render({ line: true, cursor: false })}</span>`;
  }

  function functionMenu(target) {
    const canInsert = !!(target && target.acceptInput);
    return new MenuScreen({
      items: () => [
        { label: "f(<i>x</i>)", disabled: !canInsert, action: () => { S.popTo(target); target.acceptInput({ tok: "f(" }); } },
        { label: "g(<i>x</i>)", disabled: !canInsert, action: () => { S.popTo(target); target.acceptInput({ tok: "g(" }); } },
        { label: "Define f(<i>x</i>)", value: fnPreview("f"), action: () => S.push(defineScreen("f", target)) },
        { label: "Define g(<i>x</i>)", value: fnPreview("g"), action: () => S.push(defineScreen("g", target)) },
      ],
    });
  }

  function defineScreen(name, target) {
    return new InputScreen({
      title: `${name}(<i>x</i>)=`,
      init: (st().fdefSerial || {})[name],
      onExe: (tokens, scr) => {
        st().fdefSerial = st().fdefSerial || {};
        if (!tokens.length) {
          delete st().fdefs[name];
          delete st().fdefSerial[name];
        } else {
          W.parse(tokens); // syntax check now, Circular/Not Defined at use
          st().fdefs[name] = tokens;
          st().fdefSerial[name] = scr.ed.serialize();
        }
        if (target && S.stack.includes(target)) S.popTo(target);
        else S.pop();
      },
    });
  }

  // ============================================================ CATALOG
  const T = (tok, label) => ({ tok, label: label || esc(W.TOKENS[tok] || tok) });
  const TP = (tpl, label) => ({ tpl, label });
  const SEQ = (seq, label) => ({ seq, label });

  function catalogCategories(kind) {
    if (kind === "basen") {
      return [
        ["Base Prefix", [T("pd", "d (Decimal)"), T("ph", "h (Hexadecimal)"), T("pb", "b (Binary)"), T("po", "o (Octal)")]],
        ["Logic Operation", [T("and", "and"), T("or", "or"), T("xor", "xor"), T("xnor", "xnor"), T("Not(", "Not("), T("Neg(", "Neg(")]],
        ["Hex Digits", ["A", "B", "C", "D", "E", "F"].map((h) => T("h" + h, h))],
      ];
    }
    const cats = [];
    if (kind === "complex") {
      cats.push(["Complex", [T("i", "<i>i</i>"), T("Arg(", "Argument"), T("Conjg(", "Conjugate"), T("Re(", "Real Part"),
        T("Im(", "Imaginary Part"), T("toPolar", "▶r∠θ"), T("toRect", "▶a+b<i>i</i>"), T("angle", "∠")]]);
    }
    if (kind === "matrix") {
      cats.push(["Matrix", ["MatA", "MatB", "MatC", "MatD", "MatAns"].map((m) => T(m)).concat([
        T("det(", "Determinant"), T("Trn(", "Transposition"), T("Identity(", "Identity"), T("Ref(", "Row Echelon Form"),
        T("Rref(", "Reduced Row Ech Form")])]);
    }
    if (kind === "vector") {
      cats.push(["Vector", ["VctA", "VctB", "VctC", "VctD", "VctAns"].map((m) => T(m)).concat([
        T("dot", "Dot Product •"), T("Angle(", "Angle"), T("UnitV(", "Unit Vector"), TP("abs", "Abs (Norm)")])]);
    }
    cats.push(
      ["Func Analysis", [
        TP("deriv", "d/d<i>x</i>(■)|<sub><i>x</i>=■</sub>"), TP("integ", "∫■d<i>x</i>"), TP("sum", "Σ(■)"),
        TP("logab", "log<sub>■</sub>(■)"), T("log(", "log("), T("ln(", "ln("),
        SEQ(["tok:e", "tpl:pow"], "<i>e</i><sup>■</sup>"), SEQ(["tok:1", "tok:0", "tpl:pow"], "10<sup>■</sup>"),
        T("cube", "■<sup>3</sup>"), SEQ(["tpl:root", "tok:3", "right"], "<sup>3</sup>√■"),
      ]],
      ["Probability", [T("pct", "%"), T("fact", "!"), T("nPr", "P (Permutation)"), T("nCr", "C (Combination)"),
        T("ran", "Ran#"), T("RanInt(", "RanInt#(")]],
      ["Numeric Calc", [TP("abs", "Absolute Value"), T("Rnd(", "Round Off")]],
      ["Angle/Coord/Sexa", [T("udeg", "° (Degree)"), T("urad", "ʳ (Radian)"), T("ugra", "ᵍ (Gradian)"),
        T("Pol(", "Pol("), T("Rec(", "Rec("), T("dms", "°′″ (Sexagesimal)")]],
      ["Hyperbolic/Trig", ["sinh(", "cosh(", "tanh(", "asinh(", "acosh(", "atanh(", "sin(", "cos(", "tan(", "asin(", "acos(", "atan("].map((t) => T(t))],
      ["Engineer Symbol", W.ENG_SYMBOLS.map(([s, name]) => T("eng:" + s, `${esc(s)} <small>(${name})</small>`))],
      ["Sci Constants", W.CONSTANTS.map(([cat, list]) => [cat, list.map(([sym, name]) => T(`const:${cat}:${sym}`, `${esc(name)} <small>${esc(sym)}</small>`))])],
      ["Unit Conversions", W.UNITS.map(([cat, list]) => [cat, list.map(([name]) => T("cv:" + name, esc(name)))])],
      ["Other", [T("cube", "■³"), T("inv", "■⁻¹"), T("neg", "(−)"), T(",", ","), T("=", "="), T("Ans", "Ans")]],
    );
    return cats;
  }

  function catalogMenu(target) {
    const kind = target && target.kind;
    const canInsert = !!(target && target.acceptInput);
    const build = (title, entries) => new MenuScreen({
      title,
      items: entries.map((e) => {
        if (Array.isArray(e)) {
          const [name, list] = e;
          return { label: name, sub: true, action: () => S.push(build(name, list)) };
        }
        return {
          label: e.label,
          disabled: !canInsert,
          action: () => {
            S.popTo(target);
            target.acceptInput(e);
          },
        };
      }),
    });
    return build(null, catalogCategories(kind));
  }

  // ============================================================ TOOLS
  function toolsMenu(target) {
    const items = target && target.tools ? target.tools() : [];
    if (!items.length) {
      return new MessageScreen("No Item");
    }
    return new MenuScreen({ items });
  }

  // ============================================================ SETTINGS
  function radioMenu(title, options, get, put) {
    return new MenuScreen({
      title,
      sel: Math.max(0, options.findIndex(([, v]) => JSON.stringify(v) === JSON.stringify(get()))),
      items: () => options.map(([label, v]) => ({
        label,
        radio: JSON.stringify(v) === JSON.stringify(get()),
        action: () => {
          put(v);
          S.pop();
        },
      })),
    });
  }

  const IO_OPTS = [["MathI/MathO", "MathI/MathO"], ["MathI/DecimalO", "MathI/DecimalO"], ["LineI/LineO", "LineI/LineO"], ["LineI/DecimalO", "LineI/DecimalO"]];
  const ANGLE_OPTS = [["Degree", "DEG"], ["Radian", "RAD"], ["Gradian", "GRA"]];
  const ONOFF = [["On", true], ["Off", false]];

  function numFormatText(nf) {
    return { fix: "Fix", sci: "Sci", norm: "Norm" }[nf.t] + " " + nf.n;
  }

  function calcSettingsMenu() {
    const c = cfg;
    const app = st().app;
    return new MenuScreen({
      title: "Calc Settings",
      items: () => {
        const items = [
          { label: "Input/Output", value: c().io.replace("/", " "), sub: true, action: () => S.push(radioMenu("Input/Output", IO_OPTS, () => c().io, (v) => { c().io = v; })) },
          { label: "Angle Unit", value: ANGLE_OPTS.find(([, v]) => v === c().angle)[0], sub: true, action: () => S.push(radioMenu("Angle Unit", ANGLE_OPTS, () => c().angle, (v) => { c().angle = v; })) },
          { label: "Number Format", value: numFormatText(c().numFormat), sub: true, action: () => S.push(numberFormatMenu()) },
          { label: "Engineer Symbol", value: c().engSymbol ? "On" : "Off", sub: true, action: () => S.push(radioMenu("Engineer Symbol", ONOFF, () => c().engSymbol, (v) => { c().engSymbol = v; })) },
          { label: "Fraction Result", value: c().fraction === "mixed" ? "ab/c" : "d/c", sub: true, action: () => S.push(radioMenu("Fraction Result", [["ab/c (Mixed)", "mixed"], ["d/c (Improper)", "improper"]], () => c().fraction, (v) => { c().fraction = v; })) },
          { label: "Complex Result", value: c().complex === "polar" ? "r∠θ" : "a+b<i>i</i>", sub: true, action: () => S.push(radioMenu("Complex Result", [["a+b<i>i</i>", "rect"], ["r∠θ", "polar"]], () => c().complex, (v) => { c().complex = v; })) },
          { label: "Decimal Mark", value: c().decimalComma ? "Comma" : "Dot", sub: true, action: () => S.push(radioMenu("Decimal Mark", [["Dot", false], ["Comma", true]], () => c().decimalComma, (v) => { c().decimalComma = v; })) },
          { label: "Digit Separator", value: c().digitSep ? "On" : "Off", sub: true, action: () => S.push(radioMenu("Digit Separator", ONOFF, () => c().digitSep, (v) => { c().digitSep = v; })) },
        ];
        if (app === "equation" || app === "inequality") {
          items.push({ label: "Complex Roots", value: st().complexRoots ? "On" : "Off", sub: true, action: () => S.push(radioMenu("Complex Roots", ONOFF, () => st().complexRoots, (v) => { st().complexRoots = v; })) });
        }
        if (app === "statistics") {
          items.push({ label: "Frequency", value: st().stat.freq ? "On" : "Off", sub: true, action: () => S.push(radioMenu("Frequency", ONOFF, () => st().stat.freq, (v) => { st().stat.freq = v; })) });
        }
        return items;
      },
    });
  }

  function numberFormatMenu() {
    const nf = () => cfg().numFormat;
    const put = (t) => (n) => {
      cfg().numFormat = { t, n };
      S.pop();
    };
    return new MenuScreen({
      title: "Number Format",
      items: () => [
        { label: "Fix", radio: nf().t === "fix", sub: true, action: () => S.push(radioMenu("Fix", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`Fix ${n}`, n]), () => (nf().t === "fix" ? nf().n : -1), put("fix"))) },
        { label: "Sci", radio: nf().t === "sci", sub: true, action: () => S.push(radioMenu("Sci", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [`Sci ${n}`, n]), () => (nf().t === "sci" ? nf().n : -1), put("sci"))) },
        { label: "Norm", radio: nf().t === "norm", sub: true, action: () => S.push(radioMenu("Norm", [["Norm 1", 1], ["Norm 2", 2]], () => (nf().t === "norm" ? nf().n : -1), put("norm"))) },
      ],
    });
  }

  class ContrastScreen {
    constructor() {
      this.cls = "s-msg";
    }
    render() {
      const v = st().contrast;
      const cells = [-3, -2, -1, 0, 1, 2, 3].map((k) => `<i class="${k <= v ? "on" : ""}"></i>`).join("");
      return `<div class="m-title">Contrast</div><div class="contrast">LIGHT <span class="bar">${cells}</span> DARK</div><div class="hint">[◀][▶] adjust · [OK] done</div>`;
    }
    key(a) {
      if (a === "left") st().contrast = Math.max(-3, st().contrast - 1);
      else if (a === "right") st().contrast = Math.min(3, st().contrast + 1);
      else if (["ok", "exe", "back", "ac"].includes(a)) S.pop();
      return true;
    }
  }

  function systemSettingsMenu() {
    return new MenuScreen({
      title: "System Settings",
      items: () => [
        { label: "Contrast", sub: true, action: () => S.push(new ContrastScreen()) },
        { label: "Key Vibration", value: st().haptics ? "On" : "Off", sub: true, action: () => S.push(radioMenu("Key Vibration", ONOFF, () => st().haptics, (v) => { st().haptics = v; })) },
        { label: "Install App", action: () => S.install() },
        { label: "About", sub: true, action: () => S.push(new MessageScreen(`<b>fx-Web CW</b><br>Version ${S.APP_VERSION}<br><small>fx-991CW style · not a Casio product</small>`)) },
      ],
    });
  }

  function resetMenu() {
    const done = (msg) => {
      S.toast(msg);
      launch(st().app || "calc");
    };
    return new MenuScreen({
      title: "Reset",
      items: [
        { label: "Settings &amp; Data", action: () => S.push(confirmScreen("Reset Settings &amp; Data?", () => { S.resetState("settings"); done("Tetapan & data ditetapkan semula"); })) },
        { label: "Variable Memory", action: () => S.push(confirmScreen("Clear Variable Memory?", () => { S.resetState("vars"); S.toast("Pembolehubah dikosongkan"); })) },
        { label: "Initialize All", action: () => S.push(confirmScreen("Initialize All?", () => { S.resetState("all"); done("Semua ditetapkan semula"); })) },
      ],
    });
  }

  function settingsMenu() {
    const m = new MenuScreen({
      items: [
        { label: "Calc Settings", sub: true, action: () => S.push(calcSettingsMenu()) },
        { label: "System Settings", sub: true, action: () => S.push(systemSettingsMenu()) },
        { label: "Reset", sub: true, action: () => S.push(resetMenu()) },
        { label: "Get Started", sub: true, action: () => S.push(new MessageScreen(
          "<b>Get Started</b><br>[HOME] select an app<br>[SETTINGS] setup · [SHIFT][AC] off<br>[◀][▶][▲][▼] move · [OK] select<br>[VARIABLE] [FUNCTION] [CATALOG] [TOOLS]",
          { cls: "small" })) },
      ],
    });
    m.isSettings = true;
    return m;
  }

  // ============================================================ MATRIX / VECTOR definitions
  function tensorVarMenu(target, prefix) {
    const isMat = prefix === "Mat";
    const store = () => (isMat ? st().mats : st().vcts);
    const dimText = (m) => (m ? (isMat ? `${m.rows}×${m.cols}` : `${m.n}D`) : "—");
    return new MenuScreen({
      title: isMat ? "Matrix" : "Vector",
      items: () => ["A", "B", "C", "D"].map((n) => ({
        label: prefix + n,
        value: dimText(store()[n]),
        sub: true,
        action: () => S.push(tensorActionMenu(target, prefix, n)),
      })).concat([{
        label: prefix + "Ans",
        value: dimText(isMat ? st().matAns : st().vctAns),
        disabled: !(target && target.acceptInput),
        action: () => { S.popTo(target); target.acceptInput({ tok: prefix + "Ans" }); },
      }]),
    });
  }

  function tensorActionMenu(target, prefix, n) {
    const isMat = prefix === "Mat";
    const store = () => (isMat ? st().mats : st().vcts);
    const defineNew = () => {
      if (isMat) {
        S.push(new MenuScreen({
          title: "Rows?",
          items: [1, 2, 3, 4].map((r) => ({
            label: `${r} Row${r > 1 ? "s" : ""}`,
            action: () => S.push(new MenuScreen({
              title: "Columns?",
              items: [1, 2, 3, 4].map((c) => ({
                label: `${c} Column${c > 1 ? "s" : ""}`,
                action: () => {
                  store()[n] = new W.Mat(r, c);
                  S.popTo(target);
                  S.push(tensorEditor(prefix, n));
                },
              })),
            })),
          })),
        }));
      } else {
        S.push(new MenuScreen({
          title: "Dimension?",
          items: [2, 3].map((d) => ({
            label: `${d} Dimensions`,
            action: () => {
              store()[n] = new W.Vct(d);
              S.popTo(target);
              S.push(tensorEditor(prefix, n));
            },
          })),
        }));
      }
    };
    return new MenuScreen({
      title: prefix + n,
      items: () => [
        { label: "Recall", disabled: !store()[n] || !(target && target.acceptInput), action: () => { S.popTo(target); target.acceptInput({ tok: prefix + n }); } },
        { label: "Define New", sub: true, action: defineNew },
        { label: "Edit", disabled: !store()[n], action: () => { S.pop(); S.push(tensorEditor(prefix, n)); } },
        { label: `Store ${prefix}Ans`, disabled: !(isMat ? st().matAns : st().vctAns), action: () => { store()[n] = (isMat ? st().matAns : st().vctAns).clone(); S.pop(); } },
      ],
    });
  }

  function tensorEditor(prefix, n) {
    const isMat = prefix === "Mat";
    const m = () => (isMat ? st().mats[n] : st().vcts[n]);
    const cols = isMat ? m().cols : m().n;
    return new GridScreen({
      title: null,
      headers: Array.from({ length: cols }, (_, c) => `${prefix}${n} ${c + 1}`.replace(/^.* /, String(c + 1))),
      rows: () => (isMat ? m().rows : 1),
      rowLabels: (r) => (isMat ? r + 1 : ""),
      get: (r, c) => (isMat ? m().a[r][c] : m().a[c]),
      set: (r, c, v) => {
        if (isMat) m().a[r][c] = v;
        else m().a[c] = v;
      },
      del: (r, c) => {
        if (isMat) m().a[r][c] = 0;
        else m().a[c] = 0;
      },
      advance: "right",
      cls: "tensor",
      footer: (r, c, v) => `<span class="tag">${prefix}${n}</span> ${v === null ? "" : decHTML(v)}`,
    });
  }

  // ============================================================ EQUATION
  const SUBS = ["₁", "₂", "₃", "₄"];
  const LETTERS = ["a", "b", "c", "d", "e"];
  const UNKNOWN = ["x", "y", "z", "t"];
  const eqMemory = { simul: {}, poly: {}, ineq: {} };

  function coefGrid(rows, cols, store, onExecute, headers) {
    return new GridScreen({
      headers: headers || LETTERS.slice(0, cols),
      rows: () => rows,
      rowLabels: rows > 1 ? (r) => r + 1 : false,
      get: (r, c) => store[r][c],
      set: (r, c, v) => {
        store[r][c] = v;
      },
      del: (r, c) => {
        store[r][c] = 0;
      },
      advance: "right",
      visible: Math.min(rows, 4),
      onExecute: (g) => {
        try {
          onExecute(g);
        } catch (e) {
          S.error(e);
        }
      },
      key: (a, g) => {
        if (a === "ac") {
          store.forEach((row) => row.fill(0));
          return true;
        }
        if ((a === "exe" || a === "ok") && g.editPending) return false;
        return false;
      },
      cls: "coef",
    });
  }

  function simulEditor(n) {
    if (!eqMemory.simul[n]) eqMemory.simul[n] = Array.from({ length: n }, () => new Array(n + 1).fill(0));
    const store = eqMemory.simul[n];
    return coefGrid(n, n + 1, store, () => {
      const A = store.map((r) => r.slice(0, n));
      const B = store.map((r) => r[n]);
      const res = W.solveLinear(A, B);
      if (res.status === "none") {
        S.push(new MessageScreen("No Solution"));
        return;
      }
      if (res.status === "infinite") {
        S.push(new MessageScreen("Infinite Solution"));
        return;
      }
      S.push(resultList(null, res.x.map((v, i) => [`<i>${UNKNOWN[i]}</i>=`, numberHTML(v)])));
    });
  }

  function polyEditor(deg) {
    if (!eqMemory.poly[deg]) eqMemory.poly[deg] = [new Array(deg + 1).fill(0)];
    const store = eqMemory.poly[deg];
    return coefGrid(1, deg + 1, store, () => {
      const coef = store[0].slice();
      if (coef[0] === 0) throw new W.CalcError("math");
      let roots = W.polyRoots(coef);
      const rows = [];
      const complexPresent = roots.some((z) => !z.isReal);
      if (!st().complexRoots) roots = roots.filter((z) => z.isReal);
      roots.forEach((z, i) => rows.push([`<i>x</i>${SUBS[i]}=`, valueHTML(z.isReal ? W.cx(z.re) : z, { symbolic: true })]));
      if (!rows.length) rows.push(["No Real Roots", ""]);
      else if (complexPresent && !st().complexRoots) rows.push(["(Complex roots: Off)", ""]);
      const P = (x) => coef.reduce((s, c) => s * x + c, 0);
      if (deg === 2) {
        const [a, b] = coef;
        const xv = -b / (2 * a);
        const kind = a > 0 ? "Minimum" : "Maximum";
        rows.push([`<i>x</i>-Value ${kind}=`, numberHTML(xv, true)], [`<i>y</i>-Value ${kind}=`, numberHTML(P(xv), true)]);
      }
      if (deg === 3) {
        const [a, b, c] = coef;
        const disc = 4 * b * b - 12 * a * c;
        if (disc > 0) {
          const sq = Math.sqrt(disc);
          const pts = [(-2 * b + sq) / (6 * a), (-2 * b - sq) / (6 * a)];
          pts.forEach((x) => {
            const kind = 6 * a * x + 2 * b < 0 ? "Max" : "Min";
            rows.push([`Local ${kind} <i>x</i>=`, numberHTML(x, true)], [`Local ${kind} <i>y</i>=`, numberHTML(P(x), true)]);
          });
        }
      }
      S.push(resultList(null, rows));
    });
  }

  function solverInput() {
    const memo = eqMemory.solver || null;
    return new InputScreen({
      title: "Solver",
      hint: "Equation in <i>x</i> · [EXE]",
      init: memo,
      onExe: (tokens, scr) => {
        if (!tokens.length) return;
        eqMemory.solver = scr.ed.serialize();
        const eqAt = tokens.indexOf("=");
        const L = eqAt >= 0 ? tokens.slice(0, eqAt) : tokens;
        const R = eqAt >= 0 ? tokens.slice(eqAt + 1) : ["0"];
        W.parse(L);
        W.parse(R);
        const f = (x) => {
          const vars = Object.assign({}, st().vars, { x: W.cx(x) });
          return S.evalReal(L, { vars }) - S.evalReal(R, { vars });
        };
        const x0 = st().vars.x ? st().vars.x.re : 0;
        S.push(new FormScreen({
          title: "Solve for <i>x</i>",
          fields: [{ key: "x", label: "<i>x</i>", value: x0 }],
          execLabel: "Solve",
          onExecute: (v) => {
            const root = W.solve(f, v.x);
            st().vars.x = W.cx(root);
            st().ans = W.cx(root);
            S.push(resultList(null, [["<i>x</i>=", numberHTML(root)], ["L−R=", decHTML(f(root))]]));
          },
        }));
      },
    });
  }

  function equationApp() {
    const degreeLabel = { 2: "a<i>x</i>²+b<i>x</i>+c", 3: "a<i>x</i>³+b<i>x</i>²+c<i>x</i>+d", 4: "a<i>x</i>⁴+b<i>x</i>³+c<i>x</i>²+d<i>x</i>+e" };
    return new MenuScreen({
      onBack: () => S.push(homeScreen()),
      items: [
        { label: "Simul Equation", sub: true, action: () => S.push(new MenuScreen({ title: "Number of Unknowns?", items: [2, 3, 4].map((n) => ({ label: `${n} Unknowns`, action: () => S.push(simulEditor(n)) })) })) },
        { label: "Polynomial", sub: true, action: () => S.push(new MenuScreen({ title: "Degree?", items: [2, 3, 4].map((d) => ({ label: degreeLabel[d], action: () => S.push(polyEditor(d)) })) })) },
        { label: "Solver", sub: true, action: () => S.push(solverInput()) },
      ],
    });
  }

  // ============================================================ INEQUALITY
  function inequalityApp() {
    const powers = { 2: ["x²", "x", ""], 3: ["x³", "x²", "x", ""], 4: ["x⁴", "x³", "x²", "x", ""] };
    const formText = (d, rel) => LETTERS.slice(0, d + 1).map((l, i) => (i ? "+" : "") + l + powers[d][i].replace("x", "<i>x</i>")).join("") + rel + "0";
    const RELS = [[">", ">"], ["<", "<"], ["≥", ">="], ["≤", "<="]];
    return new MenuScreen({
      title: "Degree?",
      onBack: () => S.push(homeScreen()),
      items: [2, 3, 4].map((d) => ({
        label: `Degree ${d}`,
        sub: true,
        action: () => S.push(new MenuScreen({
          items: RELS.map(([sym, rel]) => ({
            label: formText(d, sym),
            action: () => S.push(inequalityEditor(d, rel, sym)),
          })),
        })),
      })),
    });
  }

  function inequalityEditor(deg, rel, sym) {
    if (!eqMemory.ineq[deg]) eqMemory.ineq[deg] = [new Array(deg + 1).fill(0)];
    const store = eqMemory.ineq[deg];
    return coefGrid(1, deg + 1, store, () => {
      const coef = store[0].slice();
      if (coef[0] === 0) throw new W.CalcError("math");
      const res = W.solveInequality(coef, rel);
      if (res.type === "all") {
        S.push(new MessageScreen("All Real Numbers"));
        return;
      }
      if (res.type === "none") {
        S.push(new MessageScreen("No Solution"));
        return;
      }
      const strict = rel === ">" || rel === "<";
      const lt = strict ? "<" : "≤";
      const X = "<i>x</i>";
      const lines = res.pieces.map((p) => {
        if (p.point) return `${X}=${numberHTML(p.lo)}`;
        if (p.lo === -Infinity) return `${X}${lt}${numberHTML(p.hi)}`;
        if (p.hi === Infinity) return `${numberHTML(p.lo)}${lt}${X}`;
        return `${numberHTML(p.lo)}${lt}${X}${lt}${numberHTML(p.hi)}`;
      });
      S.push(new MessageScreen(`<div class="ineq math">${lines.join(",<br>")}</div>`, { cls: "left" }));
    });
  }

  // ============================================================ TABLE
  function tableApp() {
    let data = [];
    let message = "";
    const t = () => st().table;
    const cols = () => (t().type === "fg" ? ["f", "g"] : [t().type]);
    const evalAt = (name, x) => {
      const def = st().fdefs[name];
      if (!def) return "—";
      try {
        return S.evalReal(def, { vars: Object.assign({}, st().vars, { x: W.cx(x) }) });
      } catch (e) {
        return "ERROR";
      }
    };
    const rebuild = () => {
      data = [];
      message = "";
      const { start, end, step } = t();
      if (cols().every((n) => !st().fdefs[n])) {
        message = "Define f(<i>x</i>)/g(<i>x</i>)<br>with [FUNCTION]";
        return;
      }
      if (step === 0 || (end - start) / step < 0) {
        message = "Range ERROR<br><small>[TOOLS] Table Range</small>";
        return;
      }
      const limit = cols().length === 2 ? 30 : 45;
      const count = Math.floor((end - start) / step + 1e-9) + 1;
      if (count > limit) {
        message = `Range ERROR<br><small>max ${limit} rows</small>`;
        return;
      }
      for (let k = 0; k < count; k++) {
        const x = W.snapReal(start + k * step);
        data.push([x].concat(cols().map((n) => evalAt(n, x))));
      }
    };
    const grid = new GridScreen({
      headers: [],
      rows: () => data.length,
      get: (r, c) => data[r][c],
      set: () => {},
      readonly: true,
      visible: 3,
      cls: "table",
      onExecute: () => {},
    });
    Object.defineProperty(grid.o, "headers", { get: () => ["<i>x</i>"].concat(cols().map((n) => `${n}(<i>x</i>)`)) });
    const baseRender = grid.render.bind(grid);
    grid.render = () => (message ? `<div class="msg">${message}</div>` : baseRender());
    grid.onShow = rebuild;
    grid.key = ((orig) => (a) => {
      if (a === "back" || a === "ac") {
        if (a === "back") S.push(homeScreen());
        return true;
      }
      return orig(a);
    })(grid.key.bind(grid));
    grid.tools = () => [
      {
        label: "Table Range", sub: true, action: () => {
          S.pop();
          S.push(new FormScreen({
            title: "Table Range",
            fields: [
              { key: "start", label: "Start", value: t().start },
              { key: "end", label: "End", value: t().end },
              { key: "step", label: "Step", value: t().step },
            ],
            onExecute: (v) => {
              Object.assign(t(), v);
              S.pop();
            },
          }));
        },
      },
      {
        label: "Table Type", sub: true, action: () => {
          S.pop();
          S.push(radioMenu("Table Type", [["f(<i>x</i>)", "f"], ["g(<i>x</i>)", "g"], ["f(<i>x</i>),g(<i>x</i>)", "fg"]], () => t().type, (v) => { t().type = v; }));
        },
      },
      { label: "Define f(<i>x</i>)", sub: true, action: () => { S.pop(); S.push(defineScreen("f", grid)); } },
      { label: "Define g(<i>x</i>)", sub: true, action: () => { S.pop(); S.push(defineScreen("g", grid)); } },
    ];
    rebuild();
    return grid;
  }

  // ============================================================ STATISTICS
  const STAT_TYPES = ["1-Variable"].concat(W.REG_TYPES.map((r) => r.replace(/x/g, "<i>x</i>").replace(/y=/, "<i>y</i>=")));
  const statIs1Var = () => st().stat.type === 0;

  function statTypeMenu(onPicked) {
    return new MenuScreen({
      title: null,
      sel: st().stat.type,
      onBack: onPicked ? undefined : () => S.push(homeScreen()),
      items: STAT_TYPES.map((label, i) => ({
        label,
        action: () => {
          const was1 = statIs1Var();
          st().stat.type = i;
          if (was1 !== statIs1Var()) st().stat.rows = [];
          if (onPicked) onPicked();
          else S.push(statEditor());
        },
      })),
    });
  }

  function statData() {
    const rows = st().stat.rows;
    const xs = rows.map((r) => r.x || 0);
    const ys = rows.map((r) => r.y || 0);
    const fs = st().stat.freq ? rows.map((r) => (r.f === undefined || r.f === null ? 1 : r.f)) : null;
    if (!rows.length) throw new W.CalcError("math");
    if (fs && fs.some((f) => f < 0)) throw new W.CalcError("math");
    return { xs, ys, fs };
  }

  function oneVarResults() {
    const { xs, fs } = statData();
    const r = W.oneVar(xs, fs);
    return resultList("1-Variable Calc", [
      ["<i>x̄</i>=", decHTML(r.mean)], ["Σ<i>x</i>=", decHTML(r.sum)], ["Σ<i>x</i>²=", decHTML(r.sum2)],
      ["σ²<i>x</i>=", decHTML(r.variance)], ["σ<i>x</i>=", decHTML(r.sigma)],
      ["s²<i>x</i>=", Number.isNaN(r.sampleVariance) ? "ERROR" : decHTML(r.sampleVariance)],
      ["s<i>x</i>=", Number.isNaN(r.s) ? "ERROR" : decHTML(r.s)], ["n=", decHTML(r.n)],
      ["min(<i>x</i>)=", decHTML(r.min)], ["Q₁=", decHTML(r.q1)], ["Med=", decHTML(r.median)], ["Q₃=", decHTML(r.q3)],
      ["max(<i>x</i>)=", decHTML(r.max)],
    ]);
  }

  function twoVarResults() {
    const { xs, ys, fs } = statData();
    const r = W.twoVar(xs, ys, fs);
    const nan = (v) => (Number.isNaN(v) ? "ERROR" : decHTML(v));
    return resultList("2-Variable Calc", [
      ["<i>x̄</i>=", decHTML(r.meanX)], ["Σ<i>x</i>=", decHTML(r.sumX)], ["Σ<i>x</i>²=", decHTML(r.sumX2)],
      ["σ<i>x</i>=", decHTML(r.sigmaX)], ["s<i>x</i>=", nan(r.sX)], ["n=", decHTML(r.n)],
      ["<i>ȳ</i>=", decHTML(r.meanY)], ["Σ<i>y</i>=", decHTML(r.sumY)], ["Σ<i>y</i>²=", decHTML(r.sumY2)],
      ["σ<i>y</i>=", decHTML(r.sigmaY)], ["s<i>y</i>=", nan(r.sY)], ["Σ<i>xy</i>=", decHTML(r.sumXY)],
      ["Σ<i>x</i>³=", decHTML(r.sumX3)], ["Σ<i>x</i>²<i>y</i>=", decHTML(r.sumX2Y)], ["Σ<i>x</i>⁴=", decHTML(r.sumX4)],
      ["min(<i>x</i>)=", decHTML(r.minX)], ["max(<i>x</i>)=", decHTML(r.maxX)],
      ["min(<i>y</i>)=", decHTML(r.minY)], ["max(<i>y</i>)=", decHTML(r.maxY)],
    ]);
  }

  function regressionResults() {
    const { xs, ys, fs } = statData();
    const type = st().stat.type - 1;
    const r = W.regression(type, xs, ys, fs);
    const rows = [["", STAT_TYPES[type + 1]], ["a=", decHTML(r.a)], ["b=", decHTML(r.b)]];
    if (r.c !== undefined) rows.push(["c=", decHTML(r.c)]);
    if (r.r !== undefined) rows.push(["r=", Number.isNaN(r.r) ? "ERROR" : decHTML(r.r)]);
    return resultList("Regression Calc", rows);
  }

  function statEditor() {
    const s = () => st().stat;
    const colKeys = () => (statIs1Var() ? ["x"] : ["x", "y"]).concat(s().freq ? ["f"] : []);
    const grid = new GridScreen({
      headers: [],
      rows: () => s().rows.length,
      growable: true,
      maxRows: 160,
      get: (r, c) => {
        const v = s().rows[r][colKeys()[c]];
        if (colKeys()[c] === "f" && (v === undefined || v === null)) return 1;
        return v === undefined ? null : v;
      },
      set: (r, c, v) => {
        if (r >= s().rows.length) s().rows.push({ x: null, y: null, f: 1 });
        s().rows[r][colKeys()[c]] = v;
      },
      del: (r) => {
        s().rows.splice(r, 1);
      },
      advance: "down",
      visible: 3,
      cls: "stat",
    });
    Object.defineProperty(grid.o, "headers", { get: () => colKeys().map((k) => (k === "f" ? "Freq" : `<i>${k}</i>`)) });
    grid.tools = () => {
      const items = [
        { label: "Select Type", sub: true, action: () => { S.pop(); S.push(statTypeMenu(() => S.popTo(grid))); } },
        { label: statIs1Var() ? "1-Variable Calc" : "2-Variable Calc", action: () => { S.pop(); S.push(statIs1Var() ? oneVarResults() : twoVarResults()); } },
      ];
      if (!statIs1Var()) items.push({ label: "Regression Calc", action: () => { S.pop(); S.push(regressionResults()); } });
      items.push(
        { label: "Frequency", value: s().freq ? "On" : "Off", sub: true, action: () => { S.pop(); S.push(radioMenu("Frequency", ONOFF, () => s().freq, (v) => { s().freq = v; })); } },
        { label: "Delete All", action: () => { S.pop(); S.push(confirmScreen("Delete All Data?", () => { s().rows = []; grid.r = 0; })); } },
      );
      return items;
    };
    return grid;
  }

  function statisticsApp() {
    return statTypeMenu();
  }

  // ============================================================ DISTRIBUTION
  const DISTS = [
    { name: "Normal PD", fields: [["x", "<i>x</i>", 0], ["s", "σ", 1], ["m", "μ", 0]], run: (v) => [["p", W.DIST.normalPD(v.x, v.s, v.m)]] },
    {
      name: "Normal CD", fields: [["lo", "Lower", -1], ["hi", "Upper", 1], ["s", "σ", 1], ["m", "μ", 0]],
      run: (v) => [["p", W.DIST.normalCD(v.lo, v.hi, v.s, v.m)], ["z:Lower", (v.lo - v.m) / v.s], ["z:Upper", (v.hi - v.m) / v.s]],
    },
    { name: "Inverse Normal", fields: [["a", "Area", 0.5], ["s", "σ", 1], ["m", "μ", 0]], run: (v) => [["<i>x</i>", W.DIST.invNormal(v.a, v.s, v.m)]], note: "Tail: Left" },
    { name: "Binomial PD", fields: [["x", "<i>x</i>", 0], ["N", "N", 10], ["p", "p", 0.5]], run: (v) => [["p", W.DIST.binomialPD(v.x, v.N, v.p)]] },
    { name: "Binomial CD", fields: [["x", "<i>x</i>", 0], ["N", "N", 10], ["p", "p", 0.5]], run: (v) => [["p", W.DIST.binomialCD(v.x, v.N, v.p)]] },
    { name: "Poisson PD", fields: [["x", "<i>x</i>", 0], ["l", "λ", 1]], run: (v) => [["p", W.DIST.poissonPD(v.x, v.l)]] },
    { name: "Poisson CD", fields: [["x", "<i>x</i>", 0], ["l", "λ", 1]], run: (v) => [["p", W.DIST.poissonCD(v.x, v.l)]] },
  ];

  function distributionApp() {
    return new MenuScreen({
      onBack: () => S.push(homeScreen()),
      items: DISTS.map((d) => ({
        label: d.name,
        sub: true,
        action: () => {
          if (!d.form) d.form = d.fields.map(([key, label, value]) => ({ key, label, value }));
          S.push(new FormScreen({
            title: d.name + (d.note ? ` <small>(${d.note})</small>` : ""),
            fields: d.form,
            onExecute: (v) => {
              const out = d.run(v);
              st().ans = W.cx(out[0][1]);
              st().ansExact = false;
              S.push(resultList(d.name, out.map(([l, x]) => [`${l}=`, decHTML(x)])));
            },
          }));
        },
      })),
    });
  }

  // ============================================================ SPREADSHEET
  function spreadsheetApp() {
    const COLS = ["A", "B", "C", "D", "E"];
    const sheet = () => st().sheet;
    const grid = new GridScreen({
      headers: COLS,
      rows: () => 45,
      get: (r, c) => {
        const v = sheet()[COLS[c] + (r + 1)];
        return v === undefined ? null : v;
      },
      set: (r, c, v) => {
        sheet()[COLS[c] + (r + 1)] = v;
      },
      del: (r, c) => {
        delete sheet()[COLS[c] + (r + 1)];
      },
      advance: "down",
      visible: 4,
      digits: 5,
      cls: "sheet",
      footer: (r, c, v) => `<span class="tag">${COLS[c]}${r + 1}</span> ${v === null || v === undefined ? "" : decHTML(v)}`,
    });
    grid.tools = () => [
      { label: "Column Sum", action: () => { S.pop(); sumColumn(grid, COLS); } },
      { label: "Delete All", action: () => { S.pop(); S.push(confirmScreen("Delete All Cells?", () => { st().sheet = {}; })); } },
    ];
    grid.key = ((orig) => (a) => {
      if (a === "back") {
        S.push(homeScreen());
        return true;
      }
      return orig(a);
    })(grid.key.bind(grid));
    return grid;
  }

  function sumColumn(grid, COLS) {
    const col = COLS[grid.c];
    const vals = Object.keys(st().sheet).filter((k) => k.startsWith(col) && /^\d+$/.test(k.slice(1))).map((k) => st().sheet[k]);
    const sum = vals.reduce((a, b) => a + b, 0);
    const mean = vals.length ? sum / vals.length : 0;
    S.push(resultList(`Column ${col}`, [["Sum=", decHTML(sum)], ["Mean=", decHTML(mean)], ["Count=", decHTML(vals.length)]]));
  }

  // ============================================================ RATIO
  function ratioApp() {
    const forms = [
      { label: "A:B=X:D", fields: [["A", 1], ["B", 1], ["D", 1]], solve: (v) => (v.A * v.D) / v.B, zero: (v) => v.B === 0 },
      { label: "A:B=C:X", fields: [["A", 1], ["B", 1], ["C", 1]], solve: (v) => (v.B * v.C) / v.A, zero: (v) => v.A === 0 },
    ];
    return new MenuScreen({
      onBack: () => S.push(homeScreen()),
      items: forms.map((f) => ({
        label: f.label,
        sub: true,
        action: () => {
          if (!f.form) f.form = f.fields.map(([key, value]) => ({ key, label: key, value }));
          S.push(new FormScreen({
            title: f.label,
            fields: f.form,
            onExecute: (v) => {
              if (f.zero(v)) throw new W.CalcError("math");
              const x = W.snapReal(f.solve(v));
              st().ans = W.cx(x);
              S.push(resultList(f.label, [["X=", numberHTML(x)]]));
            },
          }));
        },
      })),
    });
  }

  // ============================================================ MATH BOX
  function mathBoxApp() {
    const sim = (kind) => {
      const isDice = kind === "dice";
      const form = new FormScreen({
        title: isDice ? "Dice Roll" : "Coin Toss",
        fields: [
          { key: "n", label: isDice ? "Number of Dice" : "Number of Coins", value: 1, integer: true },
          { key: "t", label: "Number of Trials", value: 20, integer: true },
        ],
        onExecute: (v) => {
          if (v.n < 1 || v.n > 3 || v.t < 1 || v.t > 250) throw new W.CalcError("arg");
          const counts = {};
          for (let k = 0; k < v.t; k++) {
            let s = 0;
            for (let d = 0; d < v.n; d++) s += isDice ? 1 + Math.floor(Math.random() * 6) : Math.random() < 0.5 ? 1 : 0;
            counts[s] = (counts[s] || 0) + 1;
          }
          const lo = isDice ? v.n : 0;
          const hi = isDice ? 6 * v.n : v.n;
          const rows = [];
          for (let s = lo; s <= hi; s++) rows.push([s, counts[s] || 0, (counts[s] || 0) / v.t]);
          S.push(new GridScreen({
            headers: [isDice ? "Sum" : "Heads", "Freq", "Rel Fr"],
            rows: () => rows.length,
            get: (r, c) => rows[r][c],
            set: () => {},
            readonly: true,
            rowLabels: false,
            visible: 4,
            onExecute: () => {},
            cls: "mathbox",
          }));
        },
      });
      S.push(form);
    };
    return new MenuScreen({
      onBack: () => S.push(homeScreen()),
      items: [
        { label: "Dice Roll", sub: true, action: () => sim("dice") },
        { label: "Coin Toss", sub: true, action: () => sim("coin") },
      ],
    });
  }

  // ============================================================ registry
  const APP_FACTORY = {
    calc: () => new CalcScreen("calc"),
    complex: () => new CalcScreen("complex"),
    basen: () => new CalcScreen("basen"),
    matrix: () => new CalcScreen("matrix"),
    vector: () => new CalcScreen("vector"),
    statistics: statisticsApp,
    distribution: distributionApp,
    spreadsheet: spreadsheetApp,
    table: tableApp,
    equation: equationApp,
    inequality: inequalityApp,
    ratio: ratioApp,
    mathbox: mathBoxApp,
  };

  // keys the active screen did not handle
  function fallback(a, scr) {
    switch (a) {
      case "back":
        if (S.stack.length > 1) S.pop();
        else if (!scr.isHome) S.push(homeScreen());
        return;
      case "variable": S.push(variableMenu(scr)); return;
      case "function": S.push(functionMenu(scr)); return;
      case "catalog": S.push(catalogMenu(scr)); return;
      case "tools": S.push(toolsMenu(scr)); return;
      default: return;
    }
  }

  S.apps = { APPS, homeScreen, settingsMenu, launch, fallback, CalcScreen, InputScreen };
  S.start();
})();
