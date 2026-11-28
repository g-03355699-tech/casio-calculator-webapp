// node tests/cw-editor.test.js — key sequences from the fx-991CW manual typed into the editor
"use strict";
const W = require("../js/cw-math.js");
const { Editor } = require("../js/cw-editor.js");

let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else {
    fail++;
    console.log("FAIL", name, info === undefined ? "" : JSON.stringify(info));
  }
}
// keys: digits/ops as tokens, "[frac]" etc. as templates, "→" right, "←" left, "↓" down, "⌫" delete, "INS"
function type(seq, ed) {
  ed = ed || new Editor();
  seq.forEach((k) => {
    if (k === "→") ed.right();
    else if (k === "←") ed.left();
    else if (k === "↓") ed.vertical("down");
    else if (k === "↑") ed.vertical("up");
    else if (k === "⌫") ed.del();
    else if (k === "INS") ed.setWrap();
    else if (k.startsWith("[")) ed.template(k.slice(1, -1));
    else ed.insert(k);
  });
  return ed;
}
function value(ed, opts) {
  return W.evaluate(ed.flatten(), opts).value.re;
}
function check(name, seq, expected, opts) {
  try {
    const ed = type(seq);
    const v = value(ed, opts);
    ok(name, Math.abs(v - expected) < 1e-9 * Math.max(1, Math.abs(expected)), { v, tokens: ed.flatten() });
  } catch (e) {
    ok(name, false, { threw: e.message });
  }
}

// 7 [frac] 3 -> 7/3 (number moves into numerator)
check("7 frac 3", ["7", "[frac]", "3"], 7 / 3);
// [frac] 7 ↓ 3
check("frac 7 down 3", ["[frac]", "7", "↓", "3"], 7 / 3);
// 2/3 + 1 1/2 = 13/6 (mixed template)
check("2/3+1 1/2", ["2", "[frac]", "3", "→", "+", "[mixed]", "1", "→", "1", "→", "2"], 13 / 6);
// (5²)³ via power template
check("(5^2)^3", ["(", "5", "sq", ")", "[pow]", "3"], 15625);
// (1+1)^(2+2)
check("(1+1)^(2+2)", ["(", "1", "+", "1", ")", "[pow]", "2", "+", "2"], 16);
// √2 × 3
check("sqrt2*3", ["[sqrt]", "2", "→", "*", "3"], 3 * Math.SQRT2);
// 5 x√ 32
check("5 root 32", ["[root]", "5", "→", "3", "2"], 2);
// 10^-1
check("10^-1", ["1", "0", "[pow]", "neg", "1"], 0.1);
// 1.23 ×10^3
check("1.23x10^3", ["1", ".", "2", "3", "[e10]", "3"], 1230);
// log_2 16
check("logab 2 16", ["[logab]", "2", "→", "1", "6"], 4);
// d/dx sin(x) at π/2 (RAD)
check("deriv", ["[deriv]", "sin(", "var:x", ")", "→", "[frac]", "pi", "↓", "2"], 0, { mode: "RAD" });
// ∫ ln(x) from 1 to e
check("integral", ["[integ]", "ln(", "var:x", ")", "→", "1", "→", "e"], 1);
// Σ (x+1), x=1..5
check("sum", ["[sum]", "var:x", "+", "1", "→", "1", "→", "5"], 20);
// INS: 1 + 7/6 then wrap into √
const insEd = type(["1", "+", "7", "[frac]", "6", "→", "INS", "[sqrt]"]);
check("INS sqrt", ["1", "+", "7", "[frac]", "6", "→", "INS", "[sqrt]"], 1 + Math.sqrt(7 / 6));
ok("INS cursor after", insEd.path.length === 0 && insEd.idx === insEd.root.items.length, insEd.path);
// deleting into and out of a template
const delEd = type(["2", "[frac]", "3", "⌫", "⌫", "⌫"]);
ok("delete template", delEd.flatten().length === 0, delEd.flatten());
const delEd2 = type(["2", "[frac]", "3", "⌫", "⌫"]);
ok("delete dissolves to numerator", delEd2.flatten().join("") === "2" && delEd2.path.length === 0, delEd2.flatten());
// left/right traversal round trip
// den|2 -> 4 lefts reach the row start; 5 rights pass num, den and leave the template
const nav = type(["1", "[frac]", "2", "←", "←", "←", "←", "→", "→", "→", "→", "→", "+", "1"]);
ok("navigate start", nav.path.length === 0, nav.path);
ok("navigate", Math.abs(value(nav) - 1.5) < 1e-12, nav.flatten());
// error location mapping
const errEd = type(["1", "4", "/", "0", "*", "2"]);
try {
  W.evaluate(errEd.flatten());
  ok("div0 error", false);
} catch (e) {
  errEd.cursorToToken(e.position);
  ok("div0 cursor", errEd.idx === 3, { idx: errEd.idx, pos: e.position });
}
// rendering produces stacked fraction markup
const html = type(["1", "[frac]", "2"]).render();
ok("render frac", html.includes("m-frac") && html.includes("m-cur"), html);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
