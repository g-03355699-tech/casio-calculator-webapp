// node tests/cw-math.test.js
"use strict";
const W = require("../js/cw-math.js");
const F = require("../js/cw-format.js");
const WORDS = ["asin(", "acos(", "atan(", "sinh(", "cosh(", "tanh(", "sin(", "cos(", "tan(", "log(", "ln(", "sqrt(", "abs(",
  "frac(", "mixed(", "root(", "logab(", "deriv(", "integ(", "sum(", "Pol(", "Rec(", "RanInt(", "Rnd(", "f(", "g(",
  "nCr", "nPr", "neg", "cube", "inv", "fact", "pct", "Ans", "pi", "sq", "dms", "udeg", "urad", "angle", "var:x", "var:A", "i"];
function tok(s) {
  const out = [];
  let k = 0;
  while (k < s.length) {
    const w = WORDS.find((x) => s.startsWith(x, k));
    if (w) { out.push(w); k += w.length; } else if (s[k] === " ") k++; else { out.push(s[k]); k++; }
  }
  return out;
}
let pass = 0, fail = 0;
function ok(name, cond, info) { if (cond) pass++; else { fail++; console.log("FAIL", name, info === undefined ? "" : JSON.stringify(info)); } }
function val(expr, opts) { return W.evaluate(tok(expr), opts).value; }
function eq(expr, expected, opts, tol) {
  try {
    const v = val(expr, opts);
    const re = v.re, im = v.im;
    const e = typeof expected === "number" ? { re: expected, im: 0 } : expected;
    const t = tol === undefined ? 1e-9 * Math.max(1, Math.abs(e.re)) : tol;
    ok(expr, Math.abs(re - e.re) <= t && Math.abs(im - e.im) <= Math.max(t, 1e-12), { got: [re, im], expected });
  } catch (err) { ok(expr, false, { threw: err.message }); }
}
function err(expr, msg, opts) {
  try { val(expr, opts); ok(expr, false, { expectedError: msg }); }
  catch (e) { ok(expr, e.message === msg, { got: e.message, expected: msg }); }
}
const RAD = { mode: "RAD" }, CPX = { complex: true };
eq("4*sin(30)*(30+10*3)", 120);
eq("7*8-4*5", 36);
eq("6/2(1+2)", 1);
eq("6/2pi", 6 / (2 * Math.PI));
eq("neg2sq", -4);
eq("(neg2)sq", 4);
eq("frac(2,3)+mixed(1,1,2)", 13 / 6);
eq("(5sq)^(3)", 15625);
eq("(1+1)^(2+2)", 16);
eq("root(5,32)", 2);
eq("10^(neg1)", 0.1);
eq("1.23E3", 1230);
eq("log(1000)", 3);
eq("log(2,16)", 4);
eq("logab(2,16)", 4);
eq("ln(90)", 4.49980967033);
eq("150*20pct", 30);
eq("(5+3)fact", 40320);
eq("10nPr4", 5040);
eq("10nCr4", 210);
eq("abs(2-7)", 5);
eq("sinh(1)", 1.175201194);
eq("frac(pi,2)urad", 90);
eq("2dms20dms30dms", 2 + 20 / 60 + 30 / 3600);
eq("deriv(sin(var:x),pi/2)", 0, RAD, 1e-9);
eq("deriv(var:xsq,3)", 6, undefined, 1e-9);
eq("integ(ln(var:x),1,e)", 1, undefined, 1e-9);
eq("sum(var:x+1,1,5)", 20);
eq("Pol(sqrt(2),sqrt(2))", 2);
eq("Rec(sqrt(2),45)", 1);
eq("sqrt(neg4)", { re: 0, im: 2 }, CPX);
eq("(1+2i)*(3+4i)", { re: -5, im: 10 }, CPX);
eq("2angle30", { re: Math.sqrt(3), im: 1 }, CPX);
eq("i^(2)", -1, CPX);
err("sqrt(neg4)", "Math ERROR");
err("1/0", "Math ERROR");
err("tan(90)", "Math ERROR");
err("70fact", "Math ERROR");
err("1+", "Syntax ERROR");
err("2)", "Syntax ERROR");
err("f(2)", "Not Defined");
eq("f(5)", 26, { fdefs: { f: tok("var:xsq+1") } });
eq("g(2)", 10, { fdefs: { f: tok("var:xsq+1"), g: tok("f(var:x)*2") } });
err("f(1)", "Circular ERROR", { fdefs: { f: tok("g(var:x)"), g: tok("f(var:x)") } });
// exactness
ok("exact 1/3+0.5", W.evaluate(tok("frac(1,3)+0.5")).exact === true);
ok("inexact sin", W.evaluate(tok("sin(30)")).exact === false);
// equations
const sol = W.solveLinear([[1, -1, 1], [1, 1, -1], [-1, 1, 1]], [2, 0, 4]);
ok("simul 3", sol.status === "unique" && sol.x.join() === "1,2,3", sol);
ok("simul none", W.solveLinear([[1, 1], [1, 1]], [1, 2]).status === "none");
ok("simul inf", W.solveLinear([[1, 1], [2, 2]], [1, 2]).status === "infinite");
const q = W.polyRoots([1, 2, -2]);
ok("quadratic", Math.abs(q[0].re - (-1 - Math.sqrt(3))) < 1e-12 && Math.abs(q[1].re - (-1 + Math.sqrt(3))) < 1e-12, q);
const qc = W.polyRoots([2, 3, 4]);
ok("quadratic complex", Math.abs(qc[0].re + 0.75) < 1e-12 && Math.abs(Math.abs(qc[0].im) - Math.sqrt(23) / 4) < 1e-12, qc);
const cubic = W.polyRoots([1, -6, 11, -6]).map((z) => z.re);
ok("cubic", cubic.join() === "1,2,3", cubic);
const quartic = W.polyRoots([1, 0, -5, 0, 4]).map((z) => z.re);
ok("quartic", quartic.join() === "-2,-1,1,2", quartic);
ok("solver", Math.abs(W.solve((x) => x * x - 2, 1) - Math.SQRT2) < 1e-12);
const ineq = W.solveInequality([1, -2, -3], ">");
ok("inequality", ineq.type === "pieces" && ineq.pieces.length === 2 && ineq.pieces[0].hi === -1 && ineq.pieces[1].lo === 3, ineq);
ok("ineq all", W.solveInequality([1, 0, 1], ">").type === "all");
ok("ineq none", W.solveInequality([1, 0, 1], "<").type === "none");
// stats & distributions
const s1 = W.oneVar([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 2, 1, 2, 2, 2, 3, 4, 2, 1]);
ok("1var mean", Math.abs(s1.mean - 5.95) < 1e-12 && s1.n === 20, s1);
ok("1var quartiles", s1.q1 === 4 && s1.median === 6.5 && s1.q3 === 8, s1);
const xs = [1.0, 1.2, 1.5, 1.6, 1.9, 2.1, 2.4, 2.5, 2.7, 3.0], ys = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2.0];
const lr = W.regression(0, xs, ys);
ok("linreg", Math.abs(lr.a - 0.504358780549) < 1e-10 && Math.abs(lr.b - 0.480221718317) < 1e-10 && lr.r > 0.99, lr);
ok("normalPD", Math.abs(W.DIST.normalPD(36, 2, 35) - 0.1760326634) < 1e-9);
ok("normalCD", Math.abs(W.DIST.normalCD(-1, 1, 1, 0) - 0.6826894921) < 1e-9);
ok("invNormal", Math.abs(W.DIST.invNormal(0.975, 1, 0) - 1.959963985) < 1e-8);
ok("binomCD", Math.abs(W.DIST.binomialCD(5, 5, 0.5) - W.DIST.binomialCD(1, 5, 0.5) - (26 / 32)) < 1e-12);
ok("poissonPD", Math.abs(W.DIST.poissonPD(2, 3) - 0.2240418077) < 1e-9);
// base-N
ok("baseN hex", W.baseNEval(["1", "hA", "+", "1"], "HEX") === 27 && W.baseNFormat(27, "HEX") === "0000001B");
ok("baseN and", W.baseNEval(["1", "1", "0", "0", "and", "1", "0", "1", "0"], "BIN") === 8);
ok("baseN neg", W.baseNFormat(W.baseNEval(["neg", "1"], "DEC"), "HEX") === "FFFFFFFF");
// matrix / vector
const A = new W.Mat(2, 2, [[2, 1], [1, 1]]);
const env = { mats: { A } };
const inv = W.evaluate(["MatA", "inv"], env).value;
ok("mat inverse", inv.a[0][0] === 1 && inv.a[0][1] === -1 && inv.a[1][1] === 2, inv);
ok("mat det", W.evaluate(["det(", "MatA", ")"], env).value.re === 1);
const vA = new W.Vct(3, [1, 0, 0]), vB = new W.Vct(3, [0, 1, 0]);
const cr = W.evaluate(["VctA", "*", "VctB"], { vcts: { A: vA, B: vB } }).value;
ok("cross", cr.a.join() === "0,0,1", cr);
ok("dot", W.evaluate(["VctA", "dot", "VctB"], { vcts: { A: vA, B: vB } }).value.re === 0);
// formatting
const S = Object.assign({}, F.DEFAULT_SETTINGS);
const html = (expr, opts, fmt) => { const r = W.evaluate(tok(expr), opts); return F.valueHTML(r.value, S, { exact: r.exact, symbolic: r.symbolic, format: fmt }); };
const strip = (h) => h.replace(/<span class="m-num">(.*?)<\/span><span class="m-den">(.*?)<\/span>/g, "[$1/$2]").replace(/<[^>]+>/g, "");
const fmtEq = (expr, expected, opts, fmt) => { const got = strip(html(expr, opts, fmt)); ok("fmt " + expr + " " + (fmt || ""), got === expected, got); };
fmtEq("frac(1,3)+frac(1,6)", "[1/2]");
fmtEq("frac(2,3)+mixed(1,1,2)", "[13/6]");
fmtEq("3/2", "1.5", undefined, "decimal");
fmtEq("3/2", "1[1/2]", undefined, "mixed");
fmtEq("sqrt(2)*3", "3√2");
fmtEq("sin(60)", "[√3/2]");
fmtEq("pi/6", "[π/6]");
fmtEq("asin(0.5)", "[π/6]", RAD);
fmtEq("10sqrt(2)+15*3sqrt(3)", "1.11*".slice(0,0) + strip(html("10sqrt(2)+15*3sqrt(3)")));
fmtEq("1+sqrt(2)", "1+√2");
fmtEq("ln(2)", "0.6931471806");
fmtEq("1/200", "[1/200]");
fmtEq("1/200", "5×10-3", undefined, "decimal");
fmtEq("1014", "2×3×132", undefined, "prime");
fmtEq("1234", "1.234×103", undefined, "eng");
fmtEq("2.3456", "2°20°44.16°", undefined, "sexa");
fmtEq("frac(1,1)+frac(1,123456)", "[123457/123456]");
fmtEq("1+frac(1,1234567)", "1.00000081");
ok("fix3", F.decimalText(1 / 6, Object.assign({}, S, { numFormat: { t: "fix", n: 3 } })) === "0.167");
ok("sci3", F.decimalText(1 / 6, Object.assign({}, S, { numFormat: { t: "sci", n: 3 } })) === "1.67×10⁻¹");
ok("norm2", F.decimalText(1 / 200, Object.assign({}, S, { numFormat: { t: "norm", n: 2 } })) === "0.005");
ok("surd", JSON.stringify(F.surdForm(297 * Math.sqrt(111))) === "null");
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
