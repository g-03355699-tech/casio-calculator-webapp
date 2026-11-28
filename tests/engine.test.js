// Run with: node tests/engine.test.js
"use strict";
const E = require("../js/engine.js");

// Turn a compact string into key tokens: "12+sin(30)" -> ["1","2","+","sin(","3","0",")"]
const WORDS = ["asin(", "acos(", "atan(", "sin(", "cos(", "tan(", "log(", "ln(", "sqrt(", "cbrt(", "abs(",
  "pow10(", "exp(", "xroot(", "nCr", "nPr", "neg", "cube", "inv", "fact", "pct", "Ans", "ran", "pi", "sq"];
function tok(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const w = WORDS.find((word) => s.startsWith(word, i));
    if (w) {
      out.push(w);
      i += w.length;
    } else if (s[i] === " ") {
      i++;
    } else {
      out.push(s[i]);
      i++;
    }
  }
  return out;
}

let failed = 0;
let passed = 0;
function check(expr, expected, ctx, tolerance) {
  const name = `${expr} ${ctx && ctx.mode ? "[" + ctx.mode + "]" : ""}`;
  try {
    const v = E.evaluate(tok(expr), ctx);
    if (typeof expected === "string") {
      console.log(`FAIL ${name}: expected ${expected}, got ${v}`);
      failed++;
      return;
    }
    const tol = tolerance === undefined ? 1e-9 * Math.max(1, Math.abs(expected)) : tolerance;
    if (Math.abs(v - expected) <= tol) {
      passed++;
    } else {
      console.log(`FAIL ${name}: expected ${expected}, got ${v}`);
      failed++;
    }
  } catch (err) {
    if (typeof expected === "string" && err.message === expected) {
      passed++;
    } else {
      console.log(`FAIL ${name}: expected ${expected}, threw ${err.message}`);
      failed++;
    }
  }
}
function checkFormat(value, expected, options) {
  const got = E.formatNumber(value, options);
  if (got === expected) {
    passed++;
  } else {
    console.log(`FAIL format(${value}): expected ${expected}, got ${got}`);
    failed++;
  }
}

const DEG = { mode: "DEG" };
const RAD = { mode: "RAD" };
const GRA = { mode: "GRA" };

// arithmetic and precedence
check("1+2*3", 7);
check("(1+2)*3", 9);
check("10-4-3", 3);
check("8/4/2", 1);
check("2^10", 1024);
check("2^3^2", 512);
check("neg2^2", -4);
check("(neg2)^2", 4);
check("2-neg3", 5);
check("0.1+0.2", 0.3);
check("1.5E3", 1500);
check("2Eneg3", 0.002);
check("E3", 1000);
check("1/2pi", 1 / (2 * Math.PI));
check("2pi", 2 * Math.PI);
check("3(4+1)", 15);
check("(1+1)(2+2)", 8);
check("2sin(30)", 1, DEG);
check("(2+3", 5);
check("sqrt(16", 4);
check("50pct", 0.5);
check("200*15pct", 30);
// powers, roots, postfix
check("5sq", 25);
check("3cube", 27);
check("4inv", 0.25);
check("5fact", 120);
check("0fact", 1);
check("0.5fact", 0.886226925452758);
check("sqrt(2)", Math.SQRT2);
check("cbrt(neg27)", -3);
check("3xroot(8)", 2);
check("3xroot(neg8)", -2);
check("2xroot(neg4)", "Math ERROR");
check("(neg8)^(1/3)", -2);
check("pow10(3)", 1000);
check("exp(1)", Math.E);
check("log(1000)", 3);
check("ln(e)", 1);
check("abs(neg5)", 5);
check("5nCr2", 10);
check("5nPr2", 20);
check("52nCr5", 2598960);
// trig and angle modes
check("sin(30)", 0.5, DEG, 0);
check("cos(60)", 0.5, DEG, 0);
check("sin(180)", 0, DEG, 0);
check("cos(90)", 0, DEG, 0);
check("tan(45)", 1, DEG, 1e-12);
check("tan(90)", "Math ERROR", DEG);
check("tan(270)", "Math ERROR", DEG);
check("sin(pi/2)", 1, RAD, 0);
check("sin(100)", 1, GRA, 0);
check("asin(0.5)", 30, DEG);
check("acos(0)", Math.PI / 2, RAD);
check("atan(1)", 50, GRA);
check("asin(2)", "Math ERROR", DEG);
// errors
check("1/0", "Math ERROR");
check("log(0)", "Math ERROR");
check("ln(neg1)", "Math ERROR");
check("sqrt(neg1)", "Math ERROR");
check("neg1fact", -1);
check("(neg1)fact", "Math ERROR");
check("70fact", "Math ERROR");
check("1+", "Syntax ERROR");
check("*2", "Syntax ERROR");
check("2)", "Syntax ERROR");
check("1..2", "Syntax ERROR");
check("", "Syntax ERROR");
check("0inv", "Math ERROR");
// memory, Ans
check("Ans*2", 10, { ans: 5 });
check("M+1", 4, { memory: 3 });
check("2Ans", 14, { ans: 7 });

// formatting like a 10-digit Casio display
checkFormat(0.30000000000000004, "0.3");
checkFormat(1 / 3, "0.3333333333");
checkFormat(2 / 3, "0.6666666667");
checkFormat(123456789, "123456789");
checkFormat(12345678901, "1.23456789×10¹⁰");
checkFormat(1e-10, "1×10⁻¹⁰");
checkFormat(0.000001, "0.000001");
checkFormat(-2.5, "-2.5");
checkFormat(Math.PI, "3.141592654");
checkFormat(9999999999.6, "1×10¹⁰");
checkFormat(12345, "12.345×10³", { eng: true });
checkFormat(0.0012, "1.2×10⁻³", { eng: true });

// fractions
function checkFraction(v, n, d) {
  const f = E.toFraction(v);
  if ((f === null && n === null) || (f && f.numerator === n && f.denominator === d)) {
    passed++;
  } else {
    console.log(`FAIL fraction(${v}): expected ${n}/${d}, got ${JSON.stringify(f)}`);
    failed++;
  }
}
checkFraction(1 / 3, 1, 3);
checkFraction(0.75, 3, 4);
checkFraction(-5 / 8, -5, 8);
checkFraction(Math.PI, null, null);
checkFraction(4, null, null);
if (!E.isExact(tok("1/3+0.5")) || E.isExact(tok("sin(30)"))) {
  console.log("FAIL isExact");
  failed++;
} else {
  passed++;
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
