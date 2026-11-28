/*
 * fx-Web CW — shell
 * Builds the fx-991CW style keypad, drives the LCD through a stack of screens,
 * handles SHIFT / HOME / SETTINGS / BACK / ON / OFF, persistence, haptics, keyboard and PWA install.
 * Applications and menus live in cw-apps.js and plug in through Shell.apps.
 */
(function () {
  "use strict";
  const W = window.CWMath;
  const F = window.CWFormat;
  const { Editor } = window.CWEditor;
  const APP_VERSION = "2.0.0";
  const STORE_KEY = "fxweb.v2";
  const esc = F.esc;

  // ------------------------------------------------------------------ icons
  const svg = (body, vb) => `<svg viewBox="${vb || "0 0 24 24"}" aria-hidden="true">${body}</svg>`;
  const ICON = {
    home: svg('<path d="M4 11.5 12 5l8 6.5V19H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
    settings: svg('<g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></g><g fill="currentColor"><rect x="13" y="5" width="3" height="4" rx="1"/><rect x="7" y="10" width="3" height="4" rx="1"/><rect x="14" y="15" width="3" height="4" rx="1"/></g>'),
    back: svg('<path d="M9 6 5 10l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 10h9a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
    up: svg('<path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    down: svg('<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    left: svg('<path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    right: svg('<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    pgup: svg('<path d="M6 13l6-6 6 6M6 19l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    pgdn: svg('<path d="M6 5l6 6 6-6M6 11l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    shift: svg('<path d="M12 4 5 12h4v7h6v-7h4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
    variable: svg('<rect x="10" y="5" width="11" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="15.5" y="16" font-size="10" text-anchor="middle" font-style="italic" font-family="Georgia,serif" fill="currentColor">x</text><path d="M3 9h5M6 7l2 2-2 2M8 15H3M5 13l-2 2 2 2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
    catalog: svg('<path d="M12 7c-2-1.5-5-2-8-1.5v12c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-12c-3-.5-6 0-8 1.5zM12 7v12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
    tools: svg('<g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="5" cy="12" r="2.6"/><circle cx="12" cy="12" r="2.6"/><circle cx="19" cy="12" r="2.6"/></g>'),
    del: svg('<path d="M8 5h12v14H8l-6-7z" fill="currentColor"/><path d="M11 9l6 6M17 9l-6 6" stroke="#5b5f63" stroke-width="2.2" stroke-linecap="round"/>'),
    format: svg('<path d="M5 9a8 8 0 0 1 14 0M19 15a8 8 0 0 1-14 0" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M19 5v4h-4M5 19v-4h4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'),
  };
  const BX = '<span class="bx"></span>';
  const BO = '<span class="bx o"></span>';

  // ------------------------------------------------------------------ keys
  // main / sh are actions: "tok:<token>", "tpl:<template>", or a command name
  const NAV_KEYS = [
    { id: "on", label: "ON", face: "", col: 1, row: 1, main: "on", cls: "k-sys k-on" },
    { id: "home", label: "HOME", face: ICON.home, col: 2, row: 1, main: "home", cls: "k-sys" },
    { id: "settings", label: "SETTINGS", face: ICON.settings, col: 1, row: 2, main: "settings", cls: "k-sys" },
    { id: "back", label: "", face: ICON.back, col: 2, row: 2, main: "back", cls: "k-sys" },
    { id: "up", face: ICON.up, col: 4, row: 1, main: "up", cls: "k-dpad" },
    { id: "left", face: ICON.left, col: 3, row: 2, main: "left", cls: "k-dpad" },
    { id: "ok", face: "OK", col: 4, row: 2, main: "ok", cls: "k-dpad k-ok" },
    { id: "right", face: ICON.right, col: 5, row: 2, main: "right", cls: "k-dpad" },
    { id: "down", face: ICON.down, col: 4, row: 3, main: "down", cls: "k-dpad" },
    { id: "pgup", face: ICON.pgup, col: 6, row: 1, main: "pgup", cls: "k-pill k-pill-top" },
    { id: "pgdn", face: ICON.pgdn, col: 6, row: 2, main: "pgdn", cls: "k-pill k-pill-bot" },
    { id: "shift", label: "SHIFT", labelCls: "gold", face: ICON.shift, col: 1, row: 3, main: "shift", cls: "k-sys k-shift" },
    { id: "variable", label: "VARIABLE", face: ICON.variable, col: 2, row: 3, main: "variable", cls: "k-sys" },
    { id: "function", label: "FUNCTION", face: 'f<small>(<i>x</i>)</small>', col: 3, row: 3, main: "function", cls: "k-sys k-fx" },
    { id: "catalog", label: "CATALOG", face: ICON.catalog, col: 5, row: 3, main: "catalog", cls: "k-sys" },
    { id: "tools", label: "TOOLS", face: ICON.tools, col: 6, row: 3, main: "tools", cls: "k-sys" },
  ];
  const SCI_KEYS = [
    [
      { id: "x", face: '<i class="serif">x</i>', sl: "QR", main: "tok:var:x", sh: "qr" },
      { id: "frac", face: `<span class="ffrac">${BX}<b></b>${BO}</span>`, sl: `${BX}<span class="ffrac s">${BO}<b></b>${BO}</span>`, main: "tpl:frac", sh: "tpl:mixed" },
      { id: "sqrt", face: `√${BX}`, sl: `<sup>${BX}</sup>√${BO}`, main: "tpl:sqrt", sh: "tpl:root" },
      { id: "pow", face: `${BX}<sup>${BO}</sup>`, sl: `${BX}<sup>−1</sup>`, main: "tpl:pow", sh: "tok:inv" },
      { id: "sq", face: `${BX}<sup>2</sup>`, sl: "log", main: "tok:sq", sh: "tok:log(" },
      { id: "logab", face: `<small>log</small><sub>${BX}</sub>${BO}`, sl: "ln", main: "tpl:logab", sh: "tok:ln(" },
    ],
    [
      { id: "ans", face: "Ans", main: "tok:Ans" },
      { id: "sin", face: "sin", sl: "sin<sup>−1</sup>", main: "tok:sin(", sh: "tok:asin(" },
      { id: "cos", face: "cos", sl: "cos<sup>−1</sup>", main: "tok:cos(", sh: "tok:acos(" },
      { id: "tan", face: "tan", sl: "tan<sup>−1</sup>", main: "tok:tan(", sh: "tok:atan(" },
      { id: "lpar", face: "(", sl: "=", main: "tok:(", sh: "tok:=" },
      { id: "rpar", face: ")", sl: ",", main: "tok:)", sh: "tok:," },
    ],
  ];
  const NUM_KEYS = [
    [
      { id: "7", face: "7", sl: "<i>π</i>", main: "tok:7", sh: "tok:pi" },
      { id: "8", face: "8", sl: "<i>e</i>", main: "tok:8", sh: "tok:e" },
      { id: "9", face: "9", sl: "<i>i</i>", main: "tok:9", sh: "tok:i" },
      { id: "del", face: ICON.del, sl: "INS", main: "del", sh: "ins", cls: "k-del" },
      { id: "ac", face: "AC", sl: "OFF", main: "ac", sh: "off" },
    ],
    [
      { id: "4", face: "4", sl: "A", main: "tok:4", sh: "tok:var:A" },
      { id: "5", face: "5", sl: "B", main: "tok:5", sh: "tok:var:B" },
      { id: "6", face: "6", sl: "C", main: "tok:6", sh: "tok:var:C" },
      { id: "mul", face: "×", main: "tok:*" },
      { id: "div", face: "÷", main: "tok:/" },
    ],
    [
      { id: "1", face: "1", sl: "D", main: "tok:1", sh: "tok:var:D" },
      { id: "2", face: "2", sl: "E", main: "tok:2", sh: "tok:var:E" },
      { id: "3", face: "3", sl: "F", main: "tok:3", sh: "tok:var:F" },
      { id: "add", face: "+", sl: "°′″", main: "tok:+", sh: "tok:dms" },
      { id: "sub", face: "−", sl: "(−)", main: "tok:-", sh: "tok:neg" },
    ],
    [
      { id: "0", face: "0", sl: "<i>x</i>", main: "tok:0", sh: "tok:var:x" },
      { id: "dot", face: "•", sl: "<i>y</i>", main: "tok:.", sh: "tok:var:y" },
      { id: "e10", face: `×10<sup>${BX}</sup>`, sl: "<i>z</i>", main: "tpl:e10", sh: "tok:var:z", cls: "k-small" },
      { id: "format", face: `<span class="fmt">${ICON.format}<b>FORMAT</b></span>`, main: "format", cls: "k-format" },
      { id: "exe", face: "EXE", sl: "≈", main: "exe", sh: "approx", cls: "k-small" },
    ],
  ];
  const KEY_BY_ID = {};
  NAV_KEYS.concat(...SCI_KEYS, ...NUM_KEYS).forEach((k) => {
    KEY_BY_ID[k.id] = k;
  });

  // ------------------------------------------------------------------ state
  function defaultState() {
    return {
      settings: JSON.parse(JSON.stringify(F.DEFAULT_SETTINGS)),
      vars: {}, ans: W.cx(0), ansExact: true, fdefs: {}, mats: {}, vcts: {}, matAns: null, vctAns: null,
      baseAns: 0, baseMode: "DEC", complexRoots: false,
      stat: { type: 0, freq: false, rows: [] },
      table: { start: 1, end: 5, step: 1, type: "f" },
      sheet: {},
      contrast: 0, haptics: true, app: "calc",
    };
  }

  function serialize(st) {
    const cxOut = (v) => (v instanceof W.Cx ? [v.re, v.im] : v);
    const vars = {};
    Object.keys(st.vars).forEach((k) => {
      vars[k] = cxOut(st.vars[k]);
    });
    const mats = {};
    Object.keys(st.mats).forEach((k) => {
      mats[k] = { r: st.mats[k].rows, c: st.mats[k].cols, a: st.mats[k].a };
    });
    const vcts = {};
    Object.keys(st.vcts).forEach((k) => {
      vcts[k] = st.vcts[k].a;
    });
    return JSON.stringify(Object.assign({}, st, {
      vars, mats, vcts, ans: cxOut(st.ans),
      matAns: st.matAns ? { r: st.matAns.rows, c: st.matAns.cols, a: st.matAns.a } : null,
      vctAns: st.vctAns ? st.vctAns.a : null,
    }));
  }

  function revive(json) {
    const st = defaultState();
    if (!json) return st;
    let o;
    try {
      o = JSON.parse(json);
    } catch (e) {
      return st;
    }
    const cxIn = (v) => (Array.isArray(v) ? W.cx(v[0], v[1]) : W.cx(0));
    Object.assign(st, o);
    st.settings = Object.assign(JSON.parse(JSON.stringify(F.DEFAULT_SETTINGS)), o.settings || {});
    st.vars = {};
    Object.keys(o.vars || {}).forEach((k) => {
      st.vars[k] = cxIn(o.vars[k]);
    });
    st.mats = {};
    Object.keys(o.mats || {}).forEach((k) => {
      const m = o.mats[k];
      st.mats[k] = new W.Mat(m.r, m.c, m.a);
    });
    st.vcts = {};
    Object.keys(o.vcts || {}).forEach((k) => {
      st.vcts[k] = new W.Vct(o.vcts[k].length, o.vcts[k]);
    });
    st.ans = cxIn(o.ans);
    st.matAns = o.matAns ? new W.Mat(o.matAns.r, o.matAns.c, o.matAns.a) : null;
    st.vctAns = o.vctAns ? new W.Vct(o.vctAns.length, o.vctAns) : null;
    st.stat = Object.assign(defaultState().stat, o.stat || {});
    st.table = Object.assign(defaultState().table, o.table || {});
    return st;
  }

  // ------------------------------------------------------------ helpers
  // insert a menu item into an editor: {tok}, {tpl}, {seq: [actions]}
  function applyInput(ed, item) {
    if (item.tok) ed.insert(item.tok);
    else if (item.tpl) ed.template(item.tpl);
    else if (item.seq) item.seq.forEach((a) => editorKey(ed, a));
  }

  function editorKey(ed, a) {
    if (a.startsWith("tok:")) {
      ed.insert(a.slice(4));
      return true;
    }
    if (a.startsWith("tpl:")) {
      ed.template(a.slice(4));
      return true;
    }
    switch (a) {
      case "del": ed.del(); return true;
      case "ins": ed.setWrap(); return true;
      case "left": ed.left(); return true;
      case "right": ed.right(); return true;
      case "up": return ed.vertical("up");
      case "down": return ed.vertical("down");
      default: return false;
    }
  }

  const isInputAction = (a) => a.startsWith("tok:") || a.startsWith("tpl:");

  // short number for table / list cells
  function shortNum(v, digits) {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "string") return esc(v);
    if (!Number.isFinite(v)) return "ERROR";
    const d = digits || 6;
    const s = W.snapReal(v);
    if (s === 0) return "0";
    const abs = Math.abs(s);
    if (abs >= Math.pow(10, d) || abs < 1e-3) {
      const [m, e] = s.toExponential(Math.max(0, d - 3)).split("e");
      return `${F.esc(String(parseFloat(m)))}<span class="e">ᴇ</span>${parseInt(e, 10)}`;
    }
    return String(parseFloat(s.toPrecision(d)));
  }

  // ------------------------------------------------------------ generic screens
  class MenuScreen {
    // o: {title, items: [] | fn, sel, readonly, key(a, screen), onBack, cls}
    constructor(o) {
      this.o = o;
      this.sel = o.sel || 0;
      this.cls = "s-menu " + (o.cls || "");
    }
    get items() {
      return typeof this.o.items === "function" ? this.o.items() : this.o.items;
    }
    render() {
      const items = this.items;
      if (this.sel >= items.length) this.sel = Math.max(0, items.length - 1);
      const title = this.o.title ? `<div class="m-title">${this.o.title}</div>` : "";
      const lis = items.map((it, i) => {
        const cls = [i === this.sel ? "sel" : "", it.disabled ? "dis" : "", it.cls || ""].join(" ");
        const radio = it.radio !== undefined ? `<span class="radio${it.radio ? " on" : ""}"></span>` : "";
        const val = it.value !== undefined ? `<span class="val">${it.value}</span>` : "";
        const arrow = it.sub ? '<span class="arrow">›</span>' : "";
        return `<li class="${cls}"><span class="lbl">${it.label}</span>${val}${radio}${arrow}</li>`;
      }).join("");
      const foot = this.o.footer ? `<div class="m-foot">${this.o.footer(this)}</div>` : "";
      return `${title}<ul class="menu scroll">${lis}</ul>${foot}`;
    }
    hints() {
      const n = this.items.length;
      return { up: this.sel > 0, down: this.sel < n - 1 };
    }
    key(a) {
      const items = this.items;
      const n = items.length;
      if (this.o.key && this.o.key(a, this)) return true;
      if (!n) {
        if (["ok", "exe", "left", "back", "ac"].includes(a)) {
          Shell.pop();
          return true;
        }
        return false;
      }
      switch (a) {
        case "up": this.sel = (this.sel - 1 + n) % n; return true;
        case "down": this.sel = (this.sel + 1) % n; return true;
        case "pgup": this.sel = Math.max(0, this.sel - 4); return true;
        case "pgdn": this.sel = Math.min(n - 1, this.sel + 4); return true;
        case "ok": case "exe": this.choose(items[this.sel]); return true;
        case "right":
          if (items[this.sel].sub) this.choose(items[this.sel]);
          return true;
        case "left": case "back": case "ac":
          if (this.o.onBack) this.o.onBack(this);
          else Shell.pop();
          return true;
        default:
          break;
      }
      const m = /^tok:([1-9])$/.exec(a);
      if (m && !this.o.readonly && !this.o.noDigits) {
        const k = parseInt(m[1], 10) - 1;
        if (k < n) {
          this.sel = k;
          this.choose(items[k]);
        }
        return true;
      }
      return false;
    }
    choose(it) {
      if (!it || it.disabled || this.o.readonly || !it.action) return;
      it.action(this, it);
    }
  }

  class MessageScreen {
    // lines: html; o: {onClose, cls}
    constructor(html, o) {
      this.html = html;
      this.o = o || {};
      this.cls = "s-msg " + (this.o.cls || "");
    }
    render() {
      return `<div class="msg">${this.html}</div>`;
    }
    key(a) {
      if (["ok", "exe", "ac", "back", "left", "on"].includes(a)) {
        Shell.pop();
        if (this.o.onClose) this.o.onClose();
        return true;
      }
      return true;
    }
  }

  class ErrorScreen {
    constructor(message, gotoFn) {
      this.message = message;
      this.gotoFn = gotoFn;
      this.cls = "s-error";
    }
    render() {
      const help = this.gotoFn ? "[AC] :Cancel<br>[◀][▶] :Goto" : "[AC] :Cancel";
      return `<div class="err"><div class="err-title">${esc(this.message)}</div><div class="err-help">${help}</div></div>`;
    }
    key(a) {
      if (["ac", "back", "ok", "exe", "on"].includes(a)) {
        Shell.pop();
        return true;
      }
      if (this.gotoFn && ["left", "right", "del"].includes(a)) {
        Shell.pop();
        this.gotoFn();
        return true;
      }
      return true;
    }
  }

  // single-line editor shown at the bottom of a form / grid
  function editLine(label, ed) {
    const line = Shell.state.settings.io.startsWith("LineI");
    return `<div class="edit-line"><span class="el-lbl">${label}</span><span class="el-ed math">${ed.render({ line })}</span></div>`;
  }

  class FormScreen {
    // o: {title, fields: [{key, label, value, integer}], execLabel, onExecute(values, screen)}
    constructor(o) {
      this.o = o;
      this.fields = o.fields;
      this.sel = 0;
      this.ed = null;
      this.cls = "s-form";
    }
    rowsCount() {
      return this.fields.length + (this.o.execLabel === null ? 0 : 1);
    }
    render() {
      const title = this.o.title ? `<div class="m-title">${this.o.title}</div>` : "";
      let lis = this.fields.map((f, i) => {
        const v = f.value === null || f.value === undefined ? "" : shortNum(f.value, 9);
        return `<li class="${i === this.sel ? "sel" : ""}"><span class="lbl">${f.label}</span><span class="colon">:</span><span class="val">${v}</span></li>`;
      }).join("");
      if (this.o.execLabel !== null) {
        lis += `<li class="exec ${this.sel === this.fields.length ? "sel" : ""}"><span class="lbl">${this.o.execLabel || "Execute"}</span></li>`;
      }
      const edit = this.ed ? editLine(this.fields[this.sel].label + "=", this.ed) : "";
      return `${title}<ul class="menu form scroll">${lis}</ul>${edit}`;
    }
    hints() {
      return { up: this.sel > 0, down: this.sel < this.rowsCount() - 1 };
    }
    commit() {
      const f = this.fields[this.sel];
      const tokens = this.ed.flatten();
      if (!tokens.length) {
        this.ed = null;
        return true;
      }
      try {
        const v = Shell.evalReal(tokens);
        if (f.integer && !Number.isInteger(v)) throw new W.CalcError("arg");
        f.value = v;
        this.ed = null;
        return true;
      } catch (e) {
        const ed = this.ed;
        Shell.error(e, () => {
          this.ed = ed;
          ed.cursorToToken(e.position || 0);
        });
        return false;
      }
    }
    key(a) {
      const n = this.rowsCount();
      if (this.ed) {
        if (a === "exe" || a === "ok") {
          if (this.commit()) this.sel = Math.min(this.sel + 1, n - 1);
          return true;
        }
        if (a === "ac") {
          if (this.ed.isEmpty()) this.ed = null;
          else this.ed.clear();
          return true;
        }
        if (a === "back") {
          this.ed = null;
          return true;
        }
        if (a === "up" || a === "down") {
          if (editorKey(this.ed, a)) return true;
          if (!this.commit()) return true;
          this.sel = a === "up" ? Math.max(0, this.sel - 1) : Math.min(n - 1, this.sel + 1);
          return true;
        }
        editorKey(this.ed, a);
        return true;
      }
      switch (a) {
        case "up": this.sel = (this.sel - 1 + n) % n; return true;
        case "down": this.sel = (this.sel + 1) % n; return true;
        case "ok": case "exe":
          if (this.sel === this.fields.length) {
            this.execute();
          } else {
            this.ed = new Editor();
          }
          return true;
        case "left": case "back":
          Shell.pop();
          return true;
        default:
          break;
      }
      if (isInputAction(a) && this.sel < this.fields.length) {
        this.ed = new Editor();
        editorKey(this.ed, a);
        return true;
      }
      return false;
    }
    execute() {
      const values = {};
      for (const f of this.fields) {
        if (f.value === null || f.value === undefined) {
          Shell.error(new W.CalcError("arg"));
          return;
        }
        values[f.key] = f.value;
      }
      try {
        this.o.onExecute(values, this);
      } catch (e) {
        Shell.error(e);
      }
    }
    // input from CATALOG / VARIABLE menus
    acceptInput(item) {
      if (this.sel >= this.fields.length) return;
      if (!this.ed) this.ed = new Editor();
      applyInput(this.ed, item);
    }
  }

  class GridScreen {
    // o: {title, headers: [..], rows: () => n, get(r,c), set(r,c,v), del(r,c), growable, advance:'down'|'right',
    //     onExecute(screen), visible, rowLabels: bool | fn, footer(r,c), key(a, screen), readonly}
    constructor(o) {
      this.o = o;
      this.r = 0;
      this.c = 0;
      this.top = 0;
      this.ed = null;
      this.cls = "s-grid " + (o.cls || "");
    }
    get nrows() {
      return this.o.rows();
    }
    get ncols() {
      return this.o.headers.length;
    }
    maxRow() {
      return this.o.growable ? Math.min(this.nrows, this.o.maxRows || 999) : this.nrows - 1;
    }
    clampView() {
      const vis = this.o.visible || 4;
      if (this.r < this.top) this.top = this.r;
      if (this.r >= this.top + vis) this.top = this.r - vis + 1;
      if (this.top < 0) this.top = 0;
    }
    render() {
      this.clampView();
      const vis = this.o.visible || 4;
      const rowLabel = (r) => (typeof this.o.rowLabels === "function" ? this.o.rowLabels(r) : r + 1);
      const showLabels = this.o.rowLabels !== false;
      let h = this.o.title ? `<div class="m-title">${this.o.title}</div>` : "";
      h += '<table class="grid"><thead><tr>';
      if (showLabels) h += "<th class=\"rl\"></th>";
      h += this.o.headers.map((t) => `<th>${t}</th>`).join("") + "</tr></thead><tbody>";
      const total = Math.max(this.nrows + (this.o.growable ? 1 : 0), 1);
      for (let r = this.top; r < Math.min(this.top + vis, total); r++) {
        h += "<tr>";
        if (showLabels) h += `<td class="rl">${r < this.nrows || this.o.growable ? rowLabel(r) : ""}</td>`;
        for (let c = 0; c < this.ncols; c++) {
          const v = r < this.nrows ? this.o.get(r, c) : null;
          const sel = r === this.r && c === this.c;
          h += `<td class="${sel ? "sel" : ""}">${shortNum(v, this.o.digits || 6)}</td>`;
        }
        h += "</tr>";
      }
      h += "</tbody></table>";
      if (this.ed) {
        h += editLine("", this.ed);
      } else {
        const v = this.r < this.nrows ? this.o.get(this.r, this.c) : null;
        const foot = this.o.footer ? this.o.footer(this.r, this.c, v)
          : v === null || v === undefined ? "" : typeof v === "string" ? esc(v) : F.decimalHTML(W.snapReal(v), Shell.state.settings);
        h += `<div class="grid-foot">${foot}</div>`;
      }
      return h;
    }
    hints() {
      return { up: this.top > 0, down: this.top + (this.o.visible || 4) < this.nrows + (this.o.growable ? 1 : 0) };
    }
    commit() {
      const tokens = this.ed.flatten();
      if (!tokens.length) {
        this.ed = null;
        return true;
      }
      try {
        const v = Shell.evalReal(tokens);
        this.o.set(this.r, this.c, v);
        this.ed = null;
        return true;
      } catch (e) {
        const ed = this.ed;
        Shell.error(e, () => {
          this.ed = ed;
          ed.cursorToToken(e.position || 0);
        });
        return false;
      }
    }
    advance() {
      if (this.o.advance === "right") {
        if (this.c < this.ncols - 1) this.c++;
        else if (this.r < this.maxRow()) {
          this.r++;
          this.c = 0;
        }
      } else if (this.r < this.maxRow()) {
        this.r++;
      }
    }
    key(a) {
      if (this.ed) {
        if (a === "exe" || a === "ok") {
          if (this.commit()) this.advance();
          return true;
        }
        if (a === "ac") {
          if (this.ed.isEmpty()) this.ed = null;
          else this.ed.clear();
          return true;
        }
        if (a === "back") {
          this.ed = null;
          return true;
        }
        if (a === "up" || a === "down") {
          if (editorKey(this.ed, a)) return true;
          if (!this.commit()) return true;
        } else {
          editorKey(this.ed, a);
          return true;
        }
      }
      if (this.o.key && this.o.key(a, this)) return true;
      switch (a) {
        case "up": if (this.r > 0) this.r--; return true;
        case "down": if (this.r < this.maxRow()) this.r++; return true;
        case "left":
          if (this.c > 0) this.c--;
          return true;
        case "right":
          if (this.c < this.ncols - 1) this.c++;
          return true;
        case "pgup": this.r = Math.max(0, this.r - (this.o.visible || 4)); return true;
        case "pgdn": this.r = Math.min(this.maxRow(), this.r + (this.o.visible || 4)); return true;
        case "del":
          if (this.o.del && this.r < this.nrows) this.o.del(this.r, this.c);
          return true;
        case "back":
          Shell.pop();
          return true;
        case "exe": case "ok":
          if (this.o.onExecute) this.o.onExecute(this);
          else if (!this.o.readonly) this.ed = new Editor();
          return true;
        default:
          break;
      }
      if (isInputAction(a) && !this.o.readonly && (!this.o.editable || this.o.editable(this.r, this.c))) {
        this.ed = new Editor();
        editorKey(this.ed, a);
        return true;
      }
      return false;
    }
    acceptInput(item) {
      if (this.o.readonly) return;
      if (!this.ed) this.ed = new Editor();
      applyInput(this.ed, item);
    }
  }

  // ------------------------------------------------------------------ shell
  const Shell = {
    W, F, Editor, esc, ICON, APP_VERSION,
    MenuScreen, MessageScreen, ErrorScreen, FormScreen, GridScreen,
    applyInput, editorKey, isInputAction, shortNum, editLine,
    state: revive(localStorage.getItem(STORE_KEY)),
    stack: [],
    shift: false,
    off: false,
    apps: null,
    deferredInstall: null,

    top() {
      return this.stack[this.stack.length - 1];
    },
    push(screen) {
      this.stack.push(screen);
      if (screen.onShow) screen.onShow();
    },
    pop() {
      if (this.stack.length > 1) {
        this.stack.pop();
        const t = this.top();
        if (t.onShow) t.onShow();
      }
    },
    popTo(screen) {
      while (this.stack.length > 1 && this.top() !== screen) this.stack.pop();
      if (screen.onShow) screen.onShow();
    },
    resetTo(screen) {
      this.stack = [screen];
      if (screen.onShow) screen.onShow();
    },
    base() {
      return this.stack[0];
    },

    env(extra) {
      const st = this.state;
      return Object.assign({
        mode: st.settings.angle, complex: false, ans: st.ans, ansExact: st.ansExact, vars: st.vars,
        mats: st.mats, vcts: st.vcts, matAns: st.matAns, vctAns: st.vctAns, fdefs: st.fdefs,
        numFormat: st.settings.numFormat,
      }, extra || {});
    },
    evalReal(tokens, extra) {
      const r = W.evaluate(tokens, this.env(extra));
      if (!(r.value instanceof W.Cx) || !r.value.isReal) throw new W.CalcError("math");
      return W.snapReal(r.value.re);
    },
    error(e, gotoFn) {
      if (e instanceof W.CalcError) {
        this.push(new ErrorScreen(e.message, gotoFn || null));
      } else {
        console.error(e);
        this.push(new ErrorScreen("Math ERROR", gotoFn));
      }
    },
    numHTML(v) {
      if (v instanceof W.Cx) {
        if (v.isReal) return F.decimalHTML(W.snapReal(v.re), this.state.settings);
        return F.complexHTML(v, this.state.settings, { decimal: true });
      }
      return F.decimalHTML(W.snapReal(v), this.state.settings);
    },

    save() {
      try {
        localStorage.setItem(STORE_KEY, serialize(this.state));
      } catch (e) {
        /* storage full or blocked */
      }
    },
    resetState(kind) {
      const fresh = defaultState();
      if (kind === "vars") {
        this.state.vars = {};
        this.state.ans = W.cx(0);
      } else if (kind === "settings") {
        const keep = { haptics: this.state.haptics };
        fresh.haptics = keep.haptics;
        this.state = fresh;
      } else {
        this.state = fresh;
      }
      this.save();
    },

    toast(msg) {
      const t = document.getElementById("toast");
      t.textContent = msg;
      t.classList.add("show");
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
    },

    // --------------------------------------------------------- dispatch
    pressKey(id) {
      const def = KEY_BY_ID[id];
      if (!def) return;
      let action = def.main;
      if (this.shift && def.sh) action = def.sh;
      if (id !== "shift") this.shift = false;
      this.dispatch(action);
    },

    dispatch(action) {
      if (this.off) {
        if (action === "on") {
          this.off = false;
          this.render();
        }
        return;
      }
      if (action === "shift") {
        this.shift = !this.shift;
        this.render();
        return;
      }
      if (action === "off") {
        this.off = true;
        this.save();
        this.render();
        return;
      }
      try {
        if (action === "home") {
          if (!this.top().isHome) this.push(this.apps.homeScreen());
        } else if (action === "settings") {
          if (!this.top().isSettings) this.push(this.apps.settingsMenu());
        } else {
          const scr = this.top();
          const handled = scr.key ? scr.key(action) : false;
          if (!handled) this.apps.fallback(action, scr);
        }
      } catch (e) {
        this.error(e);
      }
      this.render();
      this.save();
    },

    // ------------------------------------------------------------ render
    render() {
      const lcd = document.getElementById("lcd");
      const screen = document.getElementById("screen");
      const status = document.getElementById("status");
      lcd.classList.toggle("off", this.off);
      document.documentElement.style.setProperty("--contrast", String(this.state.contrast));
      document.body.classList.toggle("shift-on", this.shift);
      if (this.off) {
        screen.innerHTML = "";
        status.innerHTML = "";
        return;
      }
      const scr = this.top();
      screen.className = "screen " + (scr.cls || "");
      screen.innerHTML = scr.render();
      status.innerHTML = this.statusHTML(scr);
      // keep the highlighted item / cursor visible
      screen.querySelectorAll(".scroll").forEach((box) => {
        const sel = box.querySelector(".sel");
        if (!sel) return;
        const top = sel.offsetTop - box.offsetTop;
        if (top < box.scrollTop) box.scrollTop = top;
        else if (top + sel.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + sel.offsetHeight - box.clientHeight;
      });
      screen.querySelectorAll(".hscroll").forEach((box) => {
        const cur = box.querySelector(".m-cur");
        if (!cur) {
          if (box.classList.contains("right")) box.scrollLeft = box.scrollWidth;
          return;
        }
        const bx = box.getBoundingClientRect();
        const cr = cur.getBoundingClientRect();
        if (cr.right > bx.right - 4) box.scrollLeft += cr.right - bx.right + 16;
        else if (cr.left < bx.left + 4) box.scrollLeft -= bx.left - cr.left + 16;
      });
    },

    statusHTML(scr) {
      const st = this.state.settings;
      const parts = [];
      if (this.shift) parts.push('<span class="ind inv">S</span>');
      parts.push(`<span class="ind box">${st.angle[0]}</span>`);
      if (st.numFormat.t === "fix") parts.push('<span class="ind">FIX</span>');
      if (st.numFormat.t === "sci") parts.push('<span class="ind">SCI</span>');
      if (st.io !== "MathI/MathO") parts.push(`<span class="ind sm">${st.io.replace("/", " ")}</span>`);
      if (scr.status) parts.push(scr.status());
      const h = scr.hints ? scr.hints() : {};
      const arrows = `<span class="ind arr">${h.up ? "▲" : "&nbsp;"}${h.down ? "▼" : "&nbsp;"}</span>`;
      return `<div class="st-left">${parts.join("")}</div><div class="st-right">${arrows}<span class="batt"></span></div>`;
    },

    // ------------------------------------------------------------ build
    buildKeypad() {
      const keyHTML = (k, extraCls) => {
        const sl = k.sl ? `<span class="sl"><span class="slt">${k.sl}</span></span>` : "";
        return `<div class="kc ${extraCls || ""}" ${k.col ? `style="grid-column:${k.col};grid-row:${k.row}${k.id === "pgup" ? "" : ""}"` : ""}>` +
          (k.label !== undefined ? `<span class="klabel ${k.labelCls || ""}">${k.label}</span>` : sl) +
          `<button type="button" class="key ${k.cls || ""}" data-key="${k.id}" aria-label="${k.id}"><span class="face">${k.face}</span></button></div>`;
      };
      const nav = document.getElementById("navKeys");
      nav.innerHTML = '<div class="dpad-bg" aria-hidden="true"><i></i><i></i></div><div class="pill-bg" aria-hidden="true"></div>' +
        NAV_KEYS.map((k) => keyHTML(k, "nav-" + k.id)).join("");
      document.getElementById("sciKeys").innerHTML = SCI_KEYS.map((row) => row.map((k) => keyHTML(Object.assign({ cls: "k-sci" }, k, { cls: "k-sci " + (k.cls || "") }))).join("")).join("");
      document.getElementById("numKeys").innerHTML = NUM_KEYS.map((row) => row.map((k) => keyHTML(Object.assign({}, k, { cls: "k-num " + (k.cls || "") }))).join("")).join("");

      const keys = document.getElementById("keys");
      let repeatTimer = null;
      const stopRepeat = () => {
        clearTimeout(repeatTimer);
        clearInterval(repeatTimer);
        repeatTimer = null;
      };
      keys.addEventListener("pointerdown", (ev) => {
        const btn = ev.target.closest(".key");
        if (!btn) return;
        ev.preventDefault();
        btn.classList.add("down");
        const id = btn.dataset.key;
        if (this.state.haptics && navigator.vibrate) {
          try {
            navigator.vibrate(8);
          } catch (e) {
            /* ignore */
          }
        }
        this.pressKey(id);
        // auto-repeat for cursor keys and delete
        if (["left", "right", "up", "down", "del"].includes(id)) {
          stopRepeat();
          repeatTimer = setTimeout(() => {
            repeatTimer = setInterval(() => this.pressKey(id), 90);
          }, 450);
        }
      });
      const release = () => {
        stopRepeat();
        keys.querySelectorAll(".key.down").forEach((b) => b.classList.remove("down"));
      };
      ["pointerup", "pointercancel", "pointerleave"].forEach((t) => keys.addEventListener(t, release));
      keys.addEventListener("contextmenu", (ev) => ev.preventDefault());
    },

    bindKeyboard() {
      const map = {
        Enter: "exe", "=": "exe", Backspace: "del", Delete: "ac", Escape: "ac", ArrowLeft: "left", ArrowRight: "right",
        ArrowUp: "up", ArrowDown: "down", PageUp: "pgup", PageDown: "pgdn", Home: "home",
        "+": "tok:+", "-": "tok:-", "*": "tok:*", "/": "tok:/", "^": "tpl:pow", "(": "tok:(", ")": "tok:)", ".": "tok:.",
        ",": "tok:,", "!": "tok:fact", "%": "tok:pct", p: "tok:pi", x: "tok:var:x", y: "tok:var:y", s: "tok:sin(",
        c: "tok:cos(", t: "tok:tan(", l: "tok:ln(", L: "tok:log(", r: "tpl:sqrt", e: "tok:e", i: "tok:i", f: "tpl:frac",
        a: "tok:Ans",
      };
      document.addEventListener("keydown", (ev) => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (ev.key === "Shift") return;
        if (ev.key === "Tab") {
          ev.preventDefault();
          this.dispatch("shift");
          return;
        }
        let action = /^[0-9]$/.test(ev.key) ? "tok:" + ev.key : map[ev.key];
        if (!action) return;
        ev.preventDefault();
        if (this.shift && action.startsWith("tok:") && /^[0-9]$/.test(ev.key)) {
          const def = KEY_BY_ID[ev.key];
          this.shift = false;
          action = def.sh || action;
        }
        this.dispatch(action);
      });
    },

    bindInstall() {
      window.addEventListener("beforeinstallprompt", (ev) => {
        ev.preventDefault();
        this.deferredInstall = ev;
        document.getElementById("installChip").hidden = false;
      });
      window.addEventListener("appinstalled", () => {
        this.deferredInstall = null;
        document.getElementById("installChip").hidden = true;
        this.toast("fx-Web dipasang ✓");
      });
      document.getElementById("installChip").addEventListener("click", () => this.install());
      if ("serviceWorker" in navigator && location.protocol !== "file:") {
        navigator.serviceWorker.register("sw.js").catch(() => {});
        let reloaded = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (reloaded) return;
          reloaded = true;
          this.toast("Versi baharu sedia — buka semula app");
        });
      }
    },
    install() {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
      if (standalone) {
        this.toast("App sudah dipasang");
        return;
      }
      if (this.deferredInstall) {
        this.deferredInstall.prompt();
        this.deferredInstall.userChoice.finally(() => {
          this.deferredInstall = null;
          document.getElementById("installChip").hidden = true;
        });
        return;
      }
      if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
        this.toast("Safari: Kongsi ⬆︎ → Tambah ke Skrin Utama");
      } else {
        this.toast("Guna menu pelayar → Pasang app / Tambah ke skrin utama");
      }
    },

    start() {
      document.getElementById("version").textContent = "v" + APP_VERSION;
      this.buildKeypad();
      this.bindKeyboard();
      this.bindInstall();
      this.apps.launch(this.state.app || "calc", true);
      this.render();
      window.addEventListener("pagehide", () => this.save());
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") this.save();
      });
    },
  };

  window.CWShell = Shell;
  // test / automation hook: press a key id ("7", "sin", "exe") or dispatch an action ("tok:7", "home")
  window.fxWeb = {
    shell: Shell,
    press(a) {
      if (KEY_BY_ID[a]) Shell.pressKey(a);
      else Shell.dispatch(a);
    },
  };
})();
