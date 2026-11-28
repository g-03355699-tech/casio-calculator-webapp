/*
 * fx-Web calculator engine
 * Pure functions: tokens -> value, value -> display text. No eval().
 * Works in the browser (window.CalcEngine) and in Node (module.exports) for tests.
 */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------- tokens
  // Each key inserts one token id. TOKENS maps id -> how it is shown on the LCD.
  const TOKENS = {
    "0": "0", "1": "1", "2": "2", "3": "3", "4": "4",
    "5": "5", "6": "6", "7": "7", "8": "8", "9": "9",
    ".": ".",
    "E": "ᴇ",
    "+": "+",
    "-": "−",
    "neg": "-",
    "*": "×",
    "/": "÷",
    "^": "^",
    "(": "(",
    ")": ")",
    "sq": "²",
    "cube": "³",
    "inv": "⁻¹",
    "fact": "!",
    "pct": "%",
    "nCr": "C",
    "nPr": "P",
    "pi": "π",
    "e": "e",
    "Ans": "Ans",
    "M": "M",
    "ran": "Ran#",
    "sin(": "sin(",
    "cos(": "cos(",
    "tan(": "tan(",
    "asin(": "sin⁻¹(",
    "acos(": "cos⁻¹(",
    "atan(": "tan⁻¹(",
    "log(": "log(",
    "ln(": "ln(",
    "sqrt(": "√(",
    "cbrt(": "³√(",
    "abs(": "Abs(",
    "pow10(": "10^(",
    "exp(": "e^(",
    "xroot(": "ˣ√(",
  };

  const FUNCTIONS = new Set([
    "sin(", "cos(", "tan(", "asin(", "acos(", "atan(",
    "log(", "ln(", "sqrt(", "cbrt(", "abs(", "pow10(", "exp(",
  ]);
  const CONSTANTS = new Set(["pi", "e", "Ans", "M", "ran"]);
  const POSTFIX = new Set(["sq", "cube", "inv", "fact", "pct"]);
  const DIGITS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "."]);

  // Tokens that keep a result exact enough to be shown as a fraction.
  const EXACT_TOKENS = new Set([
    "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "E",
    "+", "-", "neg", "*", "/", "(", ")", "sq", "cube", "inv", "pct", "fact", "^",
  ]);

  class CalcError extends Error {
    constructor(kind, position) {
      super(kind === "syntax" ? "Syntax ERROR" : "Math ERROR");
      this.kind = kind;
      this.position = position;
    }
  }

  const OVERFLOW = 1e100;

  function checkValue(v, position) {
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) >= OVERFLOW) {
      throw new CalcError("math", position);
    }
    return v;
  }

  // Remove floating noise around nice values (sin 180° -> 0, cos 60° -> 0.5).
  function snap(v) {
    if (Math.abs(v) < 1e-13) {
      return 0;
    }
    const half = Math.round(v * 2) / 2;
    if (Math.abs(v - half) < 1e-13) {
      return half;
    }
    return v;
  }

  // ------------------------------------------------------------- math helpers
  function toRadians(x, mode) {
    if (mode === "DEG") {
      return (x * Math.PI) / 180;
    }
    if (mode === "GRA") {
      return (x * Math.PI) / 200;
    }
    return x;
  }

  function fromRadians(x, mode) {
    if (mode === "DEG") {
      return (x * 180) / Math.PI;
    }
    if (mode === "GRA") {
      return (x * 200) / Math.PI;
    }
    return x;
  }

  function fullTurn(mode) {
    return mode === "DEG" ? 360 : mode === "GRA" ? 400 : 2 * Math.PI;
  }

  function trig(name, x, mode, position) {
    if (mode !== "RAD") {
      const quarter = fullTurn(mode) / 4;
      const r = ((x % fullTurn(mode)) + fullTurn(mode)) % fullTurn(mode);
      if (name === "tan" && Math.abs((r % (2 * quarter)) - quarter) < 1e-12) {
        throw new CalcError("math", position);
      }
    }
    const a = toRadians(x, mode);
    const v = name === "sin" ? Math.sin(a) : name === "cos" ? Math.cos(a) : Math.tan(a);
    return snap(v);
  }

  // Lanczos approximation of the gamma function, for non-integer factorials.
  const LANCZOS = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];

  function gamma(z) {
    if (z < 0.5) {
      return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    }
    z -= 1;
    let x = 0.99999999999980993;
    for (let i = 0; i < LANCZOS.length; i++) {
      x += LANCZOS[i] / (z + i + 1);
    }
    const t = z + LANCZOS.length - 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function factorial(n, position) {
    if (Number.isInteger(n)) {
      if (n < 0 || n > 69) {
        throw new CalcError("math", position);
      }
      let r = 1;
      for (let i = 2; i <= n; i++) {
        r *= i;
      }
      return r;
    }
    return gamma(n + 1);
  }

  function combinations(n, r, position) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
      throw new CalcError("math", position);
    }
    r = Math.min(r, n - r);
    let v = 1;
    for (let i = 1; i <= r; i++) {
      v = (v * (n - r + i)) / i;
    }
    return Math.round(v);
  }

  function permutations(n, r, position) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
      throw new CalcError("math", position);
    }
    let v = 1;
    for (let i = 0; i < r; i++) {
      v *= n - i;
    }
    return v;
  }

  function power(base, exponent, position) {
    if (base < 0 && !Number.isInteger(exponent)) {
      // Allow odd roots of negative numbers: (-8)^(1/3) = -2
      const inverse = 1 / exponent;
      if (Number.isInteger(Math.round(inverse)) && Math.abs(inverse - Math.round(inverse)) < 1e-12 && Math.round(inverse) % 2 !== 0) {
        return -Math.pow(-base, exponent);
      }
      throw new CalcError("math", position);
    }
    if (base === 0 && exponent < 0) {
      throw new CalcError("math", position);
    }
    return Math.pow(base, exponent);
  }

  function nthRoot(index, radicand, position) {
    if (index === 0) {
      throw new CalcError("math", position);
    }
    if (radicand < 0) {
      if (Number.isInteger(index) && Math.abs(index) % 2 === 1) {
        return -Math.pow(-radicand, 1 / index);
      }
      throw new CalcError("math", position);
    }
    return Math.pow(radicand, 1 / index);
  }

  // ------------------------------------------------------------------ parser
  function evaluate(tokens, ctx) {
    const env = Object.assign({ mode: "DEG", ans: 0, memory: 0, random: Math.random }, ctx || {});
    let pos = 0;

    const peek = () => tokens[pos];
    const atEnd = () => pos >= tokens.length;
    const fail = () => {
      throw new CalcError("syntax", pos);
    };

    function startsOperand(t) {
      return t !== undefined && (DIGITS.has(t) || t === "E" || t === "(" || t === "neg" ||
        CONSTANTS.has(t) || FUNCTIONS.has(t));
    }

    function parseNumber() {
      let text = "";
      while (!atEnd() && DIGITS.has(peek())) {
        text += tokens[pos++];
      }
      if (text === "" && peek() === "E") {
        text = "1";
      }
      if ((text.match(/\./g) || []).length > 1 || text === ".") {
        fail();
      }
      let value = parseFloat(text);
      if (peek() === "E") {
        pos++;
        let sign = 1;
        if (peek() === "neg" || peek() === "-") {
          sign = -1;
          pos++;
        } else if (peek() === "+") {
          pos++;
        }
        let exponent = "";
        while (!atEnd() && DIGITS.has(peek()) && peek() !== ".") {
          exponent += tokens[pos++];
        }
        if (exponent === "") {
          fail();
        }
        value = value * Math.pow(10, sign * parseInt(exponent, 10));
      }
      return value;
    }

    function closeParen() {
      if (peek() === ")") {
        pos++;
      } else if (!atEnd()) {
        fail();
      }
      // a missing ")" at the very end is closed automatically, like on a Casio
    }

    function parsePrimary() {
      const t = peek();
      const here = pos;
      if (t === undefined) {
        fail();
      }
      if (DIGITS.has(t) || t === "E") {
        return parseNumber();
      }
      if (t === "(") {
        pos++;
        const v = parseExpression();
        closeParen();
        return v;
      }
      if (CONSTANTS.has(t)) {
        pos++;
        if (t === "pi") return Math.PI;
        if (t === "e") return Math.E;
        if (t === "Ans") return env.ans;
        if (t === "M") return env.memory;
        if (t === "ran") return Math.round(env.random() * 1000) / 1000;
      }
      if (FUNCTIONS.has(t)) {
        pos++;
        const x = parseExpression();
        closeParen();
        return applyFunction(t, x, here);
      }
      fail();
    }

    function applyFunction(name, x, position) {
      const mode = env.mode;
      switch (name) {
        case "sin(": return trig("sin", x, mode, position);
        case "cos(": return trig("cos", x, mode, position);
        case "tan(": return trig("tan", x, mode, position);
        case "asin(":
          if (x < -1 || x > 1) throw new CalcError("math", position);
          return fromRadians(Math.asin(x), mode);
        case "acos(":
          if (x < -1 || x > 1) throw new CalcError("math", position);
          return fromRadians(Math.acos(x), mode);
        case "atan(": return fromRadians(Math.atan(x), mode);
        case "log(":
          if (x <= 0) throw new CalcError("math", position);
          return Math.log10(x);
        case "ln(":
          if (x <= 0) throw new CalcError("math", position);
          return Math.log(x);
        case "sqrt(":
          if (x < 0) throw new CalcError("math", position);
          return Math.sqrt(x);
        case "cbrt(": return Math.cbrt(x);
        case "abs(": return Math.abs(x);
        case "pow10(": return Math.pow(10, x);
        case "exp(": return Math.exp(x);
        default: return fail();
      }
    }

    function parsePostfix() {
      let v = parsePrimary();
      while (POSTFIX.has(peek())) {
        const t = tokens[pos++];
        if (t === "sq") v = v * v;
        else if (t === "cube") v = v * v * v;
        else if (t === "inv") {
          if (v === 0) throw new CalcError("math", pos - 1);
          v = 1 / v;
        } else if (t === "fact") v = factorial(v, pos - 1);
        else if (t === "pct") v = v / 100;
      }
      return v;
    }

    function parsePower() {
      const base = parsePostfix();
      if (peek() === "^") {
        const here = pos++;
        const exponent = parseUnary();
        return power(base, exponent, here);
      }
      if (peek() === "xroot(") {
        const here = pos++;
        const radicand = parseExpression();
        closeParen();
        return nthRoot(base, radicand, here);
      }
      return base;
    }

    function parseUnary() {
      const t = peek();
      if (t === "neg" || t === "-") {
        pos++;
        return -parseUnary();
      }
      if (t === "+") {
        pos++;
        return parseUnary();
      }
      return parsePower();
    }

    function parseCombination() {
      let v = parseUnary();
      while (peek() === "nCr" || peek() === "nPr") {
        const t = tokens[pos];
        const here = pos++;
        const r = parseUnary();
        v = t === "nCr" ? combinations(v, r, here) : permutations(v, r, here);
      }
      return v;
    }

    // Implicit multiplication (2π, 3(4), 2sin(30)) binds tighter than × and ÷, as on Casio.
    function parseImplicit() {
      let v = parseCombination();
      while (startsOperand(peek()) && peek() !== "neg") {
        v = v * parseCombination();
      }
      return v;
    }

    function parseTerm() {
      let v = parseImplicit();
      while (peek() === "*" || peek() === "/") {
        const t = tokens[pos];
        const here = pos++;
        const rhs = parseImplicit();
        if (t === "*") {
          v = v * rhs;
        } else {
          if (rhs === 0) throw new CalcError("math", here);
          v = v / rhs;
        }
      }
      return v;
    }

    function parseExpression() {
      let v = parseTerm();
      while (peek() === "+" || peek() === "-") {
        const t = tokens[pos++];
        const rhs = parseTerm();
        v = t === "+" ? v + rhs : v - rhs;
      }
      return v;
    }

    if (!tokens || tokens.length === 0) {
      throw new CalcError("syntax", 0);
    }
    const value = parseExpression();
    if (!atEnd()) {
      fail();
    }
    return checkValue(value, tokens.length);
  }

  // -------------------------------------------------------------- formatting
  const SUPERSCRIPT = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };

  function superscript(n) {
    return String(n).split("").map((c) => SUPERSCRIPT[c] || c).join("");
  }

  function stripZeros(s) {
    if (s.indexOf(".") < 0) return s;
    return s.replace(/0+$/, "").replace(/\.$/, "");
  }

  // Returns {mantissa, exponent} strings, or {plain} for normal display.
  function formatParts(v, digits, eng) {
    digits = digits || 10;
    if (v === 0 || Object.is(v, -0)) {
      return { plain: "0" };
    }
    const abs = Math.abs(v);
    let exp = Math.floor(Math.log10(abs));
    let mant = v / Math.pow(10, exp);
    let rounded = parseFloat(mant.toPrecision(digits));
    if (Math.abs(rounded) >= 10) {
      exp += 1;
      rounded = rounded / 10;
    }
    if (eng) {
      const shift = ((exp % 3) + 3) % 3;
      exp -= shift;
      rounded = parseFloat((rounded * Math.pow(10, shift)).toPrecision(digits));
      return { mantissa: stripZeros(String(rounded)), exponent: exp };
    }
    const value = parseFloat(v.toPrecision(digits));
    if (Math.abs(value) >= 1e10 || abs < 1e-9) {
      return { mantissa: stripZeros(rounded.toFixed(digits - 1)), exponent: exp };
    }
    let text = String(value);
    if (text.indexOf("e") >= 0) {
      const decimals = Math.min(20, Math.max(0, digits - 1 - exp));
      text = stripZeros(value.toFixed(decimals));
    }
    return { plain: text };
  }

  function formatNumber(v, options) {
    const parts = formatParts(v, (options && options.digits) || 10, options && options.eng);
    if (parts.plain !== undefined) {
      return parts.plain;
    }
    return parts.mantissa + "×10" + superscript(parts.exponent);
  }

  // Best rational approximation p/q with q <= maxDen, or null when the value is not (close to) rational.
  function toFraction(v, maxDen) {
    maxDen = maxDen || 100000;
    if (!Number.isFinite(v) || Math.abs(v) >= 1e10 || Number.isInteger(v)) {
      return null;
    }
    const sign = v < 0 ? -1 : 1;
    let x = Math.abs(v);
    let h0 = 0, h1 = 1, k0 = 1, k1 = 0;
    let rest = x;
    for (let i = 0; i < 40; i++) {
      const a = Math.floor(rest);
      const h2 = a * h1 + h0;
      const k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(x - h1 / k1) <= 1e-10 * Math.max(1, x)) {
        if (k1 === 1) return null;
        if (String(h1).length + String(k1).length > 10) return null;
        return { numerator: sign * h1, denominator: k1 };
      }
      const frac = rest - a;
      if (frac < 1e-15) break;
      rest = 1 / frac;
    }
    return null;
  }

  function isExact(tokens) {
    return tokens.length > 0 && tokens.every((t) => EXACT_TOKENS.has(t));
  }

  function tokensToText(tokens) {
    return tokens.map((t) => TOKENS[t] || t).join("");
  }

  const api = {
    TOKENS, FUNCTIONS, CONSTANTS, POSTFIX, CalcError,
    evaluate, formatNumber, formatParts, toFraction, isExact, tokensToText, superscript,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.CalcEngine = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
