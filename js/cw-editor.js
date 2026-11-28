/*
 * fx-Web CW — Natural Textbook expression editor.
 * The expression is a tree: a row holds tokens and templates; templates hold slot rows.
 * flatten() turns it into the token list the math core parses.
 */
(function (root) {
  "use strict";
  const W = typeof module !== "undefined" && module.exports ? require("./cw-math.js") : root.CWMath;

  // template kind -> slot count
  const TEMPLATES = { frac: 2, mixed: 3, sqrt: 1, root: 2, pow: 1, logab: 2, abs: 1, e10: 1, deriv: 2, integ: 3, sum: 3 };
  const POSTFIX = new Set(["sq", "cube", "inv", "fact", "pct", "udeg", "urad", "ugra", "toPolar", "toRect"]);
  const DIGIT = /^[0-9.]$/;

  const newRow = () => ({ items: [] });
  const tok = (v) => ({ t: "tok", v });
  const tpl = (kind) => ({ t: kind, s: Array.from({ length: TEMPLATES[kind] }, newRow) });
  const isTemplate = (it) => it && it.t !== "tok";
  const isAtom = (v) => ["pi", "e", "i", "Ans", "ran"].includes(v) || /^(var|const):/.test(v) || /^(Mat|Vct)/.test(v);

  class Editor {
    constructor() {
      this.clear();
      this.wrapNext = false;
      this.history = [];
    }

    clear() {
      this.root = newRow();
      this.path = []; // [{i, s}] template index in its row and slot
      this.idx = 0;
      this.wrapNext = false;
    }

    // ------------------------------------------------------------ helpers
    rowAt(path) {
      let r = this.root;
      for (const f of path) r = r.items[f.i].s[f.s];
      return r;
    }
    get row() {
      return this.rowAt(this.path);
    }
    isEmpty() {
      return this.root.items.length === 0;
    }
    snapshot() {
      return JSON.stringify({ root: this.root, path: this.path, idx: this.idx });
    }
    restore(snap) {
      const o = JSON.parse(snap);
      this.root = o.root;
      this.path = o.path || [];
      this.idx = o.idx === undefined ? this.root.items.length : o.idx;
    }
    pushUndo() {
      this.history.push(this.snapshot());
      if (this.history.length > 40) this.history.shift();
    }
    undo() {
      const s = this.history.pop();
      if (s) this.restore(s);
      return !!s;
    }
    serialize() {
      return JSON.stringify(this.root);
    }
    load(serial, cursorAtEnd) {
      this.root = typeof serial === "string" ? JSON.parse(serial) : serial;
      this.path = [];
      this.idx = cursorAtEnd === false ? 0 : this.root.items.length;
    }

    // ------------------------------------------------------------- input
    insert(v) {
      this.pushUndo();
      const r = this.row;
      r.items.splice(this.idx, 0, tok(v));
      this.idx++;
      this.wrapNext = false;
    }

    insertMany(list) {
      list.forEach((v) => this.insert(v));
    }

    // start index of the operand immediately before position idx in row r (or idx when none)
    operandStart(r, idx) {
      let k = idx - 1;
      if (k < 0) return idx;
      const it = r.items[k];
      if (isTemplate(it)) {
        if (it.t === "pow") return this.operandStart(r, k);
        return k;
      }
      const v = it.v;
      if (POSTFIX.has(v) || v.startsWith("eng:")) return this.operandStart(r, k);
      if (v === ")") {
        let depth = 0;
        for (let j = k; j >= 0; j--) {
          const x = r.items[j];
          if (isTemplate(x)) continue;
          if (x.v === ")") depth++;
          else if (x.v === "(" || x.v.endsWith("(")) {
            depth--;
            if (depth === 0) return j;
          }
        }
        return idx;
      }
      if (DIGIT.test(v)) {
        let j = k;
        while (j > 0 && !isTemplate(r.items[j - 1]) && (DIGIT.test(r.items[j - 1].v) || r.items[j - 1].v === "E")) j--;
        return j;
      }
      if (isAtom(v)) return k;
      return idx;
    }

    template(kind) {
      this.pushUndo();
      const r = this.row;
      const node = tpl(kind);
      let start = this.idx;
      const takesPrevious = kind === "frac" || this.wrapNext;
      if (takesPrevious && kind !== "pow" && kind !== "e10") {
        start = this.operandStart(r, this.idx);
      }
      const moved = r.items.splice(start, this.idx - start);
      r.items.splice(start, 0, node);
      const nodeIndex = start;
      let slot = 0;
      if (moved.length) {
        // moved operand goes into the main data slot
        const dataSlot = { frac: 0, sqrt: 0, root: 1, logab: 1, abs: 0, mixed: 0, deriv: 0, integ: 0, sum: 0 }[kind] || 0;
        node.s[dataSlot].items = moved;
        slot = kind === "frac" ? 1 : kind === "root" ? 0 : kind === "logab" ? 0 : null;
        if (slot === null) {
          // cursor after the template
          this.idx = nodeIndex + 1;
          this.wrapNext = false;
          return;
        }
      }
      this.path = this.path.concat([{ i: nodeIndex, s: slot }]);
      this.idx = 0;
      this.wrapNext = false;
    }

    setWrap() {
      this.wrapNext = !this.wrapNext;
    }

    // ------------------------------------------------------------ deleting
    del() {
      this.pushUndo();
      const r = this.row;
      if (this.idx > 0) {
        const it = r.items[this.idx - 1];
        if (isTemplate(it)) {
          // step into the template's last slot
          const last = it.s.length - 1;
          this.path = this.path.concat([{ i: this.idx - 1, s: last }]);
          this.idx = it.s[last].items.length;
          if (it.s.every((s) => s.items.length === 0)) this.removeCurrentTemplate();
          return;
        }
        r.items.splice(this.idx - 1, 1);
        this.idx--;
        if (this.path.length) {
          const node = this.rowAt(this.path.slice(0, -1)).items[this.path[this.path.length - 1].i];
          if (node.s.every((s) => s.items.length === 0)) this.removeCurrentTemplate();
        }
        return;
      }
      if (!this.path.length) {
        this.history.pop();
        return;
      }
      const f = this.path[this.path.length - 1];
      const parent = this.rowAt(this.path.slice(0, -1));
      const node = parent.items[f.i];
      if (node.s.every((s) => s.items.length === 0)) {
        this.removeCurrentTemplate();
      } else if (f.s > 0 && node.s[f.s].items.length === 0) {
        // empty slot: dissolve the template, keep the other slots' contents, cursor where this slot was
        const before = [];
        const after = [];
        node.s.forEach((s, k) => (k < f.s ? before : after).push(...s.items));
        parent.items.splice(f.i, 1, ...before, ...after);
        this.path = this.path.slice(0, -1);
        this.idx = f.i + before.length;
      } else if (f.s > 0) {
        this.path = this.path.slice(0, -1).concat([{ i: f.i, s: f.s - 1 }]);
        this.idx = node.s[f.s - 1].items.length;
      } else {
        // dissolve: keep the contents of every slot in place of the template
        const contents = [];
        node.s.forEach((s) => contents.push(...s.items));
        parent.items.splice(f.i, 1, ...contents);
        this.path = this.path.slice(0, -1);
        this.idx = f.i;
      }
    }

    removeCurrentTemplate() {
      const f = this.path[this.path.length - 1];
      const parent = this.rowAt(this.path.slice(0, -1));
      parent.items.splice(f.i, 1);
      this.path = this.path.slice(0, -1);
      this.idx = f.i;
    }

    // ----------------------------------------------------------- navigation
    right() {
      const r = this.row;
      if (this.idx < r.items.length) {
        const it = r.items[this.idx];
        if (isTemplate(it)) {
          this.path = this.path.concat([{ i: this.idx, s: 0 }]);
          this.idx = 0;
        } else {
          this.idx++;
        }
        return;
      }
      if (this.path.length) {
        const f = this.path[this.path.length - 1];
        const node = this.rowAt(this.path.slice(0, -1)).items[f.i];
        if (f.s < node.s.length - 1) {
          this.path = this.path.slice(0, -1).concat([{ i: f.i, s: f.s + 1 }]);
          this.idx = 0;
        } else {
          this.path = this.path.slice(0, -1);
          this.idx = f.i + 1;
        }
        return;
      }
      this.idx = 0; // wrap to the start, as on the calculator
    }

    left() {
      const r = this.row;
      if (this.idx > 0) {
        const it = r.items[this.idx - 1];
        if (isTemplate(it)) {
          const last = it.s.length - 1;
          this.path = this.path.concat([{ i: this.idx - 1, s: last }]);
          this.idx = it.s[last].items.length;
        } else {
          this.idx--;
        }
        return;
      }
      if (this.path.length) {
        const f = this.path[this.path.length - 1];
        const parentPath = this.path.slice(0, -1);
        if (f.s > 0) {
          this.path = parentPath.concat([{ i: f.i, s: f.s - 1 }]);
          this.idx = this.rowAt(this.path).items.length;
        } else {
          this.path = parentPath;
          this.idx = f.i;
        }
        return;
      }
      this.idx = this.root.items.length;
    }

    home() {
      this.path = [];
      this.idx = 0;
    }
    end() {
      this.path = [];
      this.idx = this.root.items.length;
    }

    // vertical moves inside fractions / limits. Returns false when not applicable.
    vertical(dir) {
      for (let depth = this.path.length - 1; depth >= 0; depth--) {
        const f = this.path[depth];
        const node = this.rowAt(this.path.slice(0, depth)).items[f.i];
        const map = {
          frac: { 0: { down: 1 }, 1: { up: 0 } },
          mixed: { 1: { down: 2 }, 2: { up: 1 } },
          integ: { 2: { down: 1 }, 1: { up: 2 } },
          sum: { 2: { down: 1 }, 1: { up: 2 } },
        }[node.t];
        const to = map && map[f.s] && map[f.s][dir];
        if (to !== undefined) {
          this.path = this.path.slice(0, depth).concat([{ i: f.i, s: to }]);
          this.idx = Math.min(this.idx, node.s[to].items.length);
          if (depth !== this.path.length - 1) this.idx = node.s[to].items.length;
          return true;
        }
      }
      return false;
    }

    // ------------------------------------------------------------- flatten
    flatten() {
      const out = [];
      const locs = [];
      const walk = (row, path) => {
        row.items.forEach((it, i) => {
          if (!isTemplate(it)) {
            out.push(it.v);
            locs.push({ path, idx: i + 1 });
            return;
          }
          const p = (s) => path.concat([{ i, s }]);
          const push = (v, loc) => {
            out.push(v);
            locs.push(loc);
          };
          const slot = (s) => walk(it.s[s], p(s));
          const at = (s) => ({ path: p(s), idx: 0 });
          switch (it.t) {
            case "frac": push("frac(", at(0)); slot(0); push(",", at(1)); slot(1); push(")", { path, idx: i + 1 }); break;
            case "mixed": push("mixed(", at(0)); slot(0); push(",", at(1)); slot(1); push(",", at(2)); slot(2); push(")", { path, idx: i + 1 }); break;
            case "sqrt": push("sqrt(", at(0)); slot(0); push(")", { path, idx: i + 1 }); break;
            case "root": push("root(", at(0)); slot(0); push(",", at(1)); slot(1); push(")", { path, idx: i + 1 }); break;
            case "pow": push("^", at(0)); push("(", at(0)); slot(0); push(")", { path, idx: i + 1 }); break;
            case "logab": push("logab(", at(0)); slot(0); push(",", at(1)); slot(1); push(")", { path, idx: i + 1 }); break;
            case "abs": push("abs(", at(0)); slot(0); push(")", { path, idx: i + 1 }); break;
            case "e10": push("E", at(0)); slot(0); break;
            case "deriv": push("deriv(", at(0)); slot(0); push(",", at(1)); slot(1); push(")", { path, idx: i + 1 }); break;
            case "integ": push("integ(", at(0)); slot(0); push(",", at(1)); slot(1); push(",", at(2)); slot(2); push(")", { path, idx: i + 1 }); break;
            case "sum": push("sum(", at(0)); slot(0); push(",", at(1)); slot(1); push(",", at(2)); slot(2); push(")", { path, idx: i + 1 }); break;
            default: break;
          }
        });
      };
      walk(this.root, []);
      this.locations = locs;
      return out;
    }

    // put the cursor where flattened token `pos` came from (error location)
    cursorToToken(pos) {
      if (!this.locations) this.flatten();
      const loc = this.locations[Math.max(0, Math.min(pos, this.locations.length - 1))];
      if (!loc) {
        this.end();
        return;
      }
      this.path = loc.path;
      this.idx = Math.min(loc.idx, this.rowAt(loc.path).items.length);
    }

    // ------------------------------------------------------------- render
    render(opts) {
      opts = opts || {};
      const line = !!opts.line;
      const cursor = opts.cursor !== false;
      const curHTML = `<span class="m-cur${this.wrapNext ? " ins" : ""}"></span>`;
      const tokenHTML = (v, prev) => {
        if (v.startsWith("var:")) return `<i class="m-var">${v.slice(4)}</i>`;
        if (v === "i") return `<i class="m-var">i</i>`;
        if (v === "neg") return `<span class="m-neg">-</span>`;
        if (["+", "-", "*", "/", "=", "angle", "dot", "nCr", "nPr"].includes(v)) return `<span class="m-op">${W.TOKENS[v]}</span>`;
        if (v === "E") return `<span class="m-x10">×10</span>`;
        if (v === "sq" || v === "cube" || v === "inv") return `<sup class="m-post">${{ sq: "2", cube: "3", inv: "-1" }[v]}</sup>`;
        const text = W.TOKENS[v] !== undefined ? W.TOKENS[v] : v.replace(/^h/, "");
        return escapeHtml(text);
      };
      const rowHTML = (row, path) => {
        const here = cursor && samePath(path, this.path);
        if (!row.items.length) return here ? curHTML : `<span class="m-box"></span>`;
        let h = "";
        row.items.forEach((it, i) => {
          if (here && i === this.idx) h += curHTML;
          h += itemHTML(it, path, i, row.items[i - 1]);
        });
        if (here && this.idx === row.items.length) h += curHTML;
        return h;
      };
      const itemHTML = (it, path, i, prev) => {
        if (!isTemplate(it)) return tokenHTML(it.v, prev);
        const S = (s) => `<span class="m-row">${rowHTML(it.s[s], path.concat([{ i, s }]))}</span>`;
        if (line) {
          switch (it.t) {
            case "frac": return `${S(0)}<span class="m-op">⌟</span>${S(1)}`;
            case "mixed": return `${S(0)}<span class="m-op">⌟</span>${S(1)}<span class="m-op">⌟</span>${S(2)}`;
            case "sqrt": return `√(${S(0)})`;
            case "root": return `${S(0)}ˣ√(${S(1)})`;
            case "pow": return `^(${S(0)})`;
            case "logab": return `log(${S(0)},${S(1)})`;
            case "abs": return `Abs(${S(0)})`;
            case "e10": return `<span class="m-x10">×10</span>^(${S(0)})`;
            case "deriv": return `d/dx(${S(0)},${S(1)})`;
            case "integ": return `∫(${S(0)},${S(1)},${S(2)})`;
            case "sum": return `Σ(${S(0)},${S(1)},${S(2)})`;
            default: return "";
          }
        }
        switch (it.t) {
          case "frac": return `<span class="m-frac"><span class="m-num">${S(0)}</span><span class="m-den">${S(1)}</span></span>`;
          case "mixed": return `${S(0)}<span class="m-frac"><span class="m-num">${S(1)}</span><span class="m-den">${S(2)}</span></span>`;
          case "sqrt": return `<span class="m-sqrt"><span class="m-rad">√</span><span class="m-arg">${S(0)}</span></span>`;
          case "root": return `<span class="m-root"><sup class="m-idx">${S(0)}</sup><span class="m-sqrt"><span class="m-rad">√</span><span class="m-arg">${S(1)}</span></span></span>`;
          case "pow": return `<sup class="m-sup">${S(0)}</sup>`;
          case "logab": return `log<sub class="m-sub">${S(0)}</sub><span class="m-paren">(</span>${S(1)}<span class="m-paren">)</span>`;
          case "abs": return `<span class="m-abs">|${S(0)}|</span>`;
          case "e10": return `<span class="m-x10">×10</span><sup class="m-sup">${S(0)}</sup>`;
          case "deriv": return `<span class="m-frac sm"><span class="m-num">d</span><span class="m-den">dx</span></span>(${S(0)})<span class="m-bar">|</span><sub class="m-sub"><i>x</i>=${S(1)}</sub>`;
          case "integ": return `<span class="m-big"><span class="m-hi">${S(2)}</span><span class="m-sym">∫</span><span class="m-lo">${S(1)}</span></span>${S(0)}<i>dx</i>`;
          case "sum": return `<span class="m-big"><span class="m-hi">${S(2)}</span><span class="m-sym">Σ</span><span class="m-lo"><i>x</i>=${S(1)}</span></span>(${S(0)})`;
          default: return "";
        }
      };
      return rowHTML(this.root, []);
    }
  }

  function samePath(a, b) {
    if (a.length !== b.length) return false;
    for (let k = 0; k < a.length; k++) if (a[k].i !== b[k].i || a[k].s !== b[k].s) return false;
    return true;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  const api = { Editor, TEMPLATES };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.CWEditor = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
