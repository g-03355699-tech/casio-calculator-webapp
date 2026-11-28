/*
 * fx-Web CW — math core (v2)
 * Complex / matrix / vector values, expression parser + evaluator (no eval()),
 * numeric calculus, statistics, distributions, equation solvers, constants and units.
 * Works in browsers (window.CWMath) and in Node (module.exports) for the tests.
 */
(function (root) {
  "use strict";

  // ------------------------------------------------------------------ errors
  const ERR = {
    syntax: "Syntax ERROR",
    math: "Math ERROR",
    stack: "Stack ERROR",
    arg: "Argument ERROR",
    dim: "Dimension ERROR",
    variable: "Variable ERROR",
    nosolve: "Cannot Solve",
    range: "Range ERROR",
    timeout: "Time Out",
    circular: "Circular ERROR",
    undefined: "Not Defined",
  };

  class CalcError extends Error {
    constructor(kind, position) {
      super(ERR[kind] || kind);
      this.kind = kind;
      this.position = position === undefined ? null : position;
    }
  }

  // ---------------------------------------------------------- complex value
  class Cx {
    constructor(re, im) {
      this.re = re;
      this.im = im || 0;
    }
    get isReal() {
      return Math.abs(this.im) <= 1e-13 * Math.max(1, Math.abs(this.re));
    }
  }
  const cx = (re, im) => new Cx(re, im || 0);
  const isCx = (v) => v instanceof Cx;

  const C = {
    add: (a, b) => cx(a.re + b.re, a.im + b.im),
    sub: (a, b) => cx(a.re - b.re, a.im - b.im),
    mul: (a, b) => (a.im === 0 && b.im === 0 ? cx(a.re * b.re) : cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re)),
    div(a, b) {
      if (b.re === 0 && b.im === 0) throw new CalcError("math");
      if (a.im === 0 && b.im === 0) return cx(a.re / b.re);
      const d = b.re * b.re + b.im * b.im;
      return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
    },
    neg: (a) => cx(-a.re, -a.im),
    abs: (a) => Math.hypot(a.re, a.im),
    arg: (a) => Math.atan2(a.im, a.re),
    exp: (a) => {
      const m = Math.exp(a.re);
      return a.im === 0 ? cx(m) : cx(m * Math.cos(a.im), m * Math.sin(a.im));
    },
    log: (a) => cx(Math.log(Math.hypot(a.re, a.im)), Math.atan2(a.im, a.re)),
    sqrt(a) {
      if (a.im === 0) {
        return a.re >= 0 ? cx(Math.sqrt(a.re)) : cx(0, Math.sqrt(-a.re));
      }
      const m = Math.hypot(a.re, a.im);
      const re = Math.sqrt((m + a.re) / 2);
      const im = Math.sign(a.im) * Math.sqrt((m - a.re) / 2);
      return cx(re, im);
    },
    polar: (r, t) => cx(r * Math.cos(t), r * Math.sin(t)),
  };

  // ----------------------------------------------------- matrix and vector
  class Mat {
    constructor(rows, cols, data) {
      this.rows = rows;
      this.cols = cols;
      this.a = data || Array.from({ length: rows }, () => new Array(cols).fill(0));
    }
    clone() {
      return new Mat(this.rows, this.cols, this.a.map((r) => r.slice()));
    }
  }
  class Vct {
    constructor(n, data) {
      this.n = n;
      this.a = data || new Array(n).fill(0);
    }
    clone() {
      return new Vct(this.n, this.a.slice());
    }
  }

  const M = {
    identity(n) {
      const m = new Mat(n, n);
      for (let i = 0; i < n; i++) m.a[i][i] = 1;
      return m;
    },
    add(a, b, sign) {
      if (a.rows !== b.rows || a.cols !== b.cols) throw new CalcError("dim");
      return new Mat(a.rows, a.cols, a.a.map((r, i) => r.map((v, j) => v + sign * b.a[i][j])));
    },
    scale: (a, k) => new Mat(a.rows, a.cols, a.a.map((r) => r.map((v) => v * k))),
    mul(a, b) {
      if (a.cols !== b.rows) throw new CalcError("dim");
      const m = new Mat(a.rows, b.cols);
      for (let i = 0; i < a.rows; i++) {
        for (let j = 0; j < b.cols; j++) {
          let s = 0;
          for (let k = 0; k < a.cols; k++) s += a.a[i][k] * b.a[k][j];
          m.a[i][j] = s;
        }
      }
      return m;
    },
    transpose(a) {
      const m = new Mat(a.cols, a.rows);
      for (let i = 0; i < a.rows; i++) for (let j = 0; j < a.cols; j++) m.a[j][i] = a.a[i][j];
      return m;
    },
    det(a) {
      if (a.rows !== a.cols) throw new CalcError("dim");
      const n = a.rows;
      const m = a.a.map((r) => r.slice());
      let d = 1;
      for (let c = 0; c < n; c++) {
        let p = c;
        for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
        if (Math.abs(m[p][c]) < 1e-300) return 0;
        if (p !== c) {
          [m[p], m[c]] = [m[c], m[p]];
          d = -d;
        }
        d *= m[c][c];
        for (let r = c + 1; r < n; r++) {
          const f = m[r][c] / m[c][c];
          for (let k = c; k < n; k++) m[r][k] -= f * m[c][k];
        }
      }
      return d;
    },
    inverse(a) {
      if (a.rows !== a.cols) throw new CalcError("dim");
      const n = a.rows;
      const m = a.a.map((r, i) => r.concat(M.identity(n).a[i]));
      for (let c = 0; c < n; c++) {
        let p = c;
        for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
        if (Math.abs(m[p][c]) < 1e-14) throw new CalcError("math");
        [m[p], m[c]] = [m[c], m[p]];
        const pv = m[c][c];
        for (let k = 0; k < 2 * n; k++) m[c][k] /= pv;
        for (let r = 0; r < n; r++) {
          if (r === c) continue;
          const f = m[r][c];
          for (let k = 0; k < 2 * n; k++) m[r][k] -= f * m[c][k];
        }
      }
      return new Mat(n, n, m.map((r) => r.slice(n)));
    },
    ref(a, reduced) {
      const m = a.a.map((r) => r.slice());
      let lead = 0;
      for (let r = 0; r < a.rows && lead < a.cols; r++) {
        let i = r;
        while (Math.abs(m[i][lead]) < 1e-14) {
          i++;
          if (i === a.rows) {
            i = r;
            lead++;
            if (lead === a.cols) return new Mat(a.rows, a.cols, m);
          }
        }
        [m[i], m[r]] = [m[r], m[i]];
        const lv = m[r][lead];
        for (let k = 0; k < a.cols; k++) m[r][k] /= lv;
        for (let j = reduced ? 0 : r + 1; j < a.rows; j++) {
          if (j === r) continue;
          const f = m[j][lead];
          for (let k = 0; k < a.cols; k++) m[j][k] -= f * m[r][k];
        }
        lead++;
      }
      return new Mat(a.rows, a.cols, m.map((r) => r.map((v) => (Math.abs(v) < 1e-13 ? 0 : v))));
    },
  };

  const V = {
    add(a, b, sign) {
      if (a.n !== b.n) throw new CalcError("dim");
      return new Vct(a.n, a.a.map((v, i) => v + sign * b.a[i]));
    },
    scale: (a, k) => new Vct(a.n, a.a.map((v) => v * k)),
    dot(a, b) {
      if (a.n !== b.n) throw new CalcError("dim");
      return a.a.reduce((s, v, i) => s + v * b.a[i], 0);
    },
    cross(a, b) {
      if (a.n !== b.n) throw new CalcError("dim");
      if (a.n === 2) return new Vct(3, [0, 0, a.a[0] * b.a[1] - a.a[1] * b.a[0]]);
      if (a.n !== 3) throw new CalcError("dim");
      const [x1, y1, z1] = a.a;
      const [x2, y2, z2] = b.a;
      return new Vct(3, [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]);
    },
    norm: (a) => Math.hypot(...a.a),
  };

  // ----------------------------------------------------------- token table
  // id -> display (math/natural style). Function tokens end with "(".
  const TOKENS = {
    "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9",
    ".": ".", "E": "ᴇ", "+": "+", "-": "−", neg: "-", "*": "×", "/": "÷", "^": "^", "(": "(", ")": ")",
    ",": ",", "=": "=", sq: "²", cube: "³", inv: "⁻¹", fact: "!", pct: "%", nCr: "C", nPr: "P",
    angle: "∠", dot: "•", dms: "°", udeg: "°", urad: "ʳ", ugra: "ᵍ",
    pi: "π", e: "e", i: "i", Ans: "Ans", ran: "Ran#",
    "sin(": "sin(", "cos(": "cos(", "tan(": "tan(", "asin(": "sin⁻¹(", "acos(": "cos⁻¹(", "atan(": "tan⁻¹(",
    "sinh(": "sinh(", "cosh(": "cosh(", "tanh(": "tanh(", "asinh(": "sinh⁻¹(", "acosh(": "cosh⁻¹(", "atanh(": "tanh⁻¹(",
    "log(": "log(", "ln(": "ln(", "sqrt(": "√(", "abs(": "Abs(", "Rnd(": "Rnd(", "Pol(": "Pol(", "Rec(": "Rec(",
    "RanInt(": "RanInt#(", "f(": "f(", "g(": "g(", "Arg(": "Arg(", "Conjg(": "Conjg(", "Re(": "ReP(", "Im(": "ImP(",
    "det(": "Det(", "Trn(": "Trn(", "Identity(": "Identity(", "Ref(": "Ref(", "Rref(": "Rref(",
    "UnitV(": "UnitV(", "Angle(": "Angle(",
    "frac(": "frac(", "mixed(": "mixed(", "root(": "root(", "logab(": "log(", "deriv(": "d/dx(",
    "integ(": "∫(", "sum(": "Σ(",
    toPolar: "▶r∠θ", toRect: "▶a+bi",
    MatA: "MatA", MatB: "MatB", MatC: "MatC", MatD: "MatD", MatAns: "MatAns",
    VctA: "VctA", VctB: "VctB", VctC: "VctC", VctD: "VctD", VctAns: "VctAns",
  };
  ["A", "B", "C", "D", "E", "F", "x", "y", "z"].forEach((v) => {
    TOKENS["var:" + v] = v;
  });

  // Engineering symbols (postfix multipliers)
  const ENG_SYMBOLS = [
    ["m", "Milli", 1e-3], ["μ", "Micro", 1e-6], ["n", "Nano", 1e-9], ["p", "Pico", 1e-12], ["f", "Femto", 1e-15],
    ["k", "Kilo", 1e3], ["M", "Mega", 1e6], ["G", "Giga", 1e9], ["T", "Tera", 1e12], ["P", "Peta", 1e15], ["E", "Exa", 1e18],
  ];
  ENG_SYMBOLS.forEach(([s]) => {
    TOKENS["eng:" + s] = s;
  });

  // Scientific constants, CODATA 2018 (as the fx-991CW manual states).
  const CONSTANTS = [
    ["Universal", [
      ["h", "Planck constant", 6.62607015e-34], ["ħ", "Reduced Planck const", 1.054571817e-34],
      ["c", "Speed of light", 299792458], ["ε₀", "Electric constant", 8.8541878128e-12],
      ["μ₀", "Magnetic constant", 1.25663706212e-6], ["Z₀", "Impedance of vacuum", 376.730313668],
      ["G", "Gravitational const", 6.6743e-11], ["lP", "Planck length", 1.616255e-35], ["tP", "Planck time", 5.391247e-44],
    ]],
    ["Electromagnetic", [
      ["μN", "Nuclear magneton", 5.0507837461e-27], ["μB", "Bohr magneton", 9.2740100783e-24],
      ["e", "Elementary charge", 1.602176634e-19], ["Φ₀", "Mag. flux quantum", 2.067833848e-15],
      ["G₀", "Conductance quantum", 7.748091729e-5], ["KJ", "Josephson constant", 483597.8484e9],
      ["RK", "von Klitzing const", 25812.80745],
    ]],
    ["Atomic&Nuclear", [
      ["mp", "Proton mass", 1.67262192369e-27], ["mn", "Neutron mass", 1.67492749804e-27],
      ["me", "Electron mass", 9.1093837015e-31], ["mμ", "Muon mass", 1.883531627e-28],
      ["a₀", "Bohr radius", 5.29177210903e-11], ["α", "Fine-structure const", 7.2973525693e-3],
      ["re", "Classical e⁻ radius", 2.8179403262e-15], ["λC", "Compton wavelength", 2.42631023867e-12],
      ["γp", "Proton gyromag. ratio", 2.6752218744e8], ["λCp", "Proton Compton λ", 1.32140985539e-15],
      ["λCn", "Neutron Compton λ", 1.31959090581e-15], ["R∞", "Rydberg constant", 10973731.56816],
      ["μp", "Proton mag. moment", 1.41060679736e-26], ["μe", "Electron mag. moment", -9.2847647043e-24],
      ["μn", "Neutron mag. moment", -9.6623651e-27], ["μμ", "Muon mag. moment", -4.4904483e-26],
      ["mτ", "Tau mass", 3.16754e-27],
    ]],
    ["Physico-Chem", [
      ["mu", "Atomic mass constant", 1.6605390666e-27], ["F", "Faraday constant", 96485.33212],
      ["NA", "Avogadro constant", 6.02214076e23], ["k", "Boltzmann constant", 1.380649e-23],
      ["Vm", "Molar volume (273K)", 22.41396954e-3], ["R", "Molar gas constant", 8.314462618],
      ["c₁", "1st radiation const", 3.741771852e-16], ["c₂", "2nd radiation const", 1.438776877e-2],
      ["σ", "Stefan-Boltzmann", 5.670374419e-8],
    ]],
    ["Adopted Values", [
      ["gn", "Standard gravity", 9.80665], ["atm", "Standard atmosphere", 101325],
      ["RK-90", "von Klitzing (1990)", 25812.807], ["KJ-90", "Josephson (1990)", 483597.9e9],
    ]],
    ["Other", [["t", "Celsius temperature", 273.15]]],
  ];
  const CONST_BY_ID = {};
  CONSTANTS.forEach(([cat, list]) => list.forEach(([sym, name, val]) => {
    const id = "const:" + cat + ":" + sym;
    CONST_BY_ID[id] = { sym, name, val };
    TOKENS[id] = sym;
  }));

  // Unit conversions (NIST SP 811), as listed in the manual.
  const lin = (k) => ({ f: (v) => v * k });
  const UNITS = [
    ["Length", [["in▶cm", lin(2.54)], ["cm▶in", lin(1 / 2.54)], ["ft▶m", lin(0.3048)], ["m▶ft", lin(1 / 0.3048)],
      ["yd▶m", lin(0.9144)], ["m▶yd", lin(1 / 0.9144)], ["mile▶km", lin(1.609344)], ["km▶mile", lin(1 / 1.609344)],
      ["n mile▶m", lin(1852)], ["m▶n mile", lin(1 / 1852)], ["pc▶km", lin(3.0856776e13)], ["km▶pc", lin(1 / 3.0856776e13)]]],
    ["Area", [["acre▶m²", lin(4046.856422)], ["m²▶acre", lin(1 / 4046.856422)]]],
    ["Volume", [["gal(US)▶L", lin(3.785411784)], ["L▶gal(US)", lin(1 / 3.785411784)], ["gal(UK)▶L", lin(4.54609)],
      ["L▶gal(UK)", lin(1 / 4.54609)]]],
    ["Mass", [["oz▶g", lin(28.349523125)], ["g▶oz", lin(1 / 28.349523125)], ["lb▶kg", lin(0.45359237)],
      ["kg▶lb", lin(1 / 0.45359237)]]],
    ["Velocity", [["km/h▶m/s", lin(1 / 3.6)], ["m/s▶km/h", lin(3.6)]]],
    ["Pressure", [["atm▶Pa", lin(101325)], ["Pa▶atm", lin(1 / 101325)], ["mmHg▶Pa", lin(133.322387415)],
      ["Pa▶mmHg", lin(1 / 133.322387415)], ["kgf/cm²▶Pa", lin(98066.5)], ["Pa▶kgf/cm²", lin(1 / 98066.5)],
      ["lbf/in²▶kPa", lin(6.894757293)], ["kPa▶lbf/in²", lin(1 / 6.894757293)]]],
    ["Energy", [["kgf•m▶J", lin(9.80665)], ["J▶kgf•m", lin(1 / 9.80665)], ["J▶cal₁₅", lin(1 / 4.1855)],
      ["cal₁₅▶J", lin(4.1855)]]],
    ["Power", [["hp▶kW", lin(0.745699872)], ["kW▶hp", lin(1 / 0.745699872)]]],
    ["Temperature", [["°F▶°C", { f: (v) => (v - 32) / 1.8 }], ["°C▶°F", { f: (v) => v * 1.8 + 32 }]]],
  ];
  const UNIT_BY_ID = {};
  UNITS.forEach(([cat, list]) => list.forEach(([name, conv]) => {
    const id = "cv:" + name;
    UNIT_BY_ID[id] = conv;
    TOKENS[id] = name;
  }));

  const FN1 = new Set(["sin(", "cos(", "tan(", "asin(", "acos(", "atan(", "sinh(", "cosh(", "tanh(", "asinh(",
    "acosh(", "atanh(", "ln(", "sqrt(", "abs(", "Rnd(", "f(", "g(", "Arg(", "Conjg(", "Re(", "Im(", "det(", "Trn(",
    "Identity(", "Ref(", "Rref(", "UnitV("]);
  const FNN = new Set(["log(", "frac(", "mixed(", "root(", "logab(", "deriv(", "integ(", "sum(", "Pol(", "Rec(",
    "RanInt(", "Angle("]);
  const isFn = (t) => FN1.has(t) || FNN.has(t);
  const POSTFIX = new Set(["sq", "cube", "inv", "fact", "pct", "udeg", "urad", "ugra", "toPolar", "toRect"]);
  const DIGITS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "."]);
  const SIMPLE_ATOMS = new Set(["pi", "e", "i", "Ans", "ran", "MatA", "MatB", "MatC", "MatD", "MatAns", "VctA", "VctB",
    "VctC", "VctD", "VctAns"]);
  const isAtom = (t) => SIMPLE_ATOMS.has(t) || (t && (t.startsWith("var:") || t.startsWith("const:")));

  // ------------------------------------------------------------------ parser
  // tokens -> AST. Grammar follows the fx-991CW priority list (manual p.143).
  function parse(tokens) {
    let pos = 0;
    const peek = () => tokens[pos];
    const fail = (p) => {
      throw new CalcError("syntax", p === undefined ? pos : p);
    };
    const startsOperand = (t) => t !== undefined && (DIGITS.has(t) || t === "E" || t === "(" || isFn(t) || isAtom(t));

    function number() {
      const start = pos;
      let s = "";
      while (DIGITS.has(peek())) s += tokens[pos++];
      if (s === "" && peek() === "E") s = "1";
      if (s === "." || (s.match(/\./g) || []).length > 1) fail(start);
      let v = parseFloat(s);
      if (peek() === "E") {
        pos++;
        let sign = 1;
        if (peek() === "neg" || peek() === "-") {
          sign = -1;
          pos++;
        } else if (peek() === "+") {
          pos++;
        }
        let ex = "";
        while (DIGITS.has(peek()) && peek() !== ".") ex += tokens[pos++];
        if (ex === "") fail();
        v = v * Math.pow(10, sign * parseInt(ex, 10));
      }
      return { k: "num", v, text: s };
    }

    function args() {
      const list = [expr()];
      while (peek() === ",") {
        pos++;
        list.push(expr());
      }
      if (peek() === ")") pos++;
      else if (pos < tokens.length) fail();
      return list;
    }

    function primary() {
      const t = peek();
      const at = pos;
      if (t === undefined) fail();
      if (DIGITS.has(t) || t === "E") return number();
      if (t === "(") {
        pos++;
        const e = expr();
        if (peek() === ")") pos++;
        else if (pos < tokens.length) fail();
        return { k: "paren", a: e };
      }
      if (isAtom(t)) {
        pos++;
        return { k: "atom", name: t, pos: at };
      }
      if (isFn(t)) {
        pos++;
        return { k: "call", f: t, args: args(), pos: at };
      }
      fail();
    }

    function postfix() {
      let n = primary();
      for (;;) {
        const t = peek();
        if (POSTFIX.has(t) || (t && (t.startsWith("eng:")))) {
          pos++;
          n = { k: "post", op: t, a: n, pos: pos - 1 };
        } else if (t === "dms") {
          // a°b°c° sexagesimal input
          pos++;
          const parts = [n];
          for (let i = 0; i < 2 && (DIGITS.has(peek())); i++) {
            parts.push(number());
            if (peek() === "dms") pos++;
            else break;
          }
          n = { k: "dms", parts };
        } else if (t === "^") {
          const at = pos++;
          n = { k: "pow", a: n, b: postfixExponent(), pos: at };
        } else {
          return n;
        }
      }
    }

    // exponent of ^ : a primary (always parenthesised by the editor) with its own postfix ops
    function postfixExponent() {
      if (peek() === "neg" || peek() === "-") {
        pos++;
        return { k: "neg", a: postfixExponent() };
      }
      return primary();
    }

    function unary() {
      const t = peek();
      if (t === "neg" || t === "-") {
        pos++;
        return { k: "neg", a: unary() };
      }
      if (t === "+") {
        pos++;
        return unary();
      }
      return postfix();
    }

    function conv() {
      let n = unary();
      while (peek() && peek().startsWith("cv:")) {
        n = { k: "conv", id: tokens[pos++], a: n };
      }
      return n;
    }

    function implicit() {
      let n = conv();
      while (startsOperand(peek())) {
        n = { k: "bin", op: "imul", a: n, b: conv(), pos };
      }
      return n;
    }

    function comb() {
      let n = implicit();
      while (peek() === "nCr" || peek() === "nPr" || peek() === "angle") {
        const op = tokens[pos];
        const at = pos++;
        n = { k: "bin", op, a: n, b: implicit(), pos: at };
      }
      return n;
    }

    function dot() {
      let n = comb();
      while (peek() === "dot") {
        const at = pos++;
        n = { k: "bin", op: "dot", a: n, b: comb(), pos: at };
      }
      return n;
    }

    function term() {
      let n = dot();
      while (peek() === "*" || peek() === "/") {
        const op = tokens[pos];
        const at = pos++;
        n = { k: "bin", op, a: n, b: dot(), pos: at };
      }
      return n;
    }

    function expr() {
      let n = term();
      while (peek() === "+" || peek() === "-") {
        const op = tokens[pos];
        const at = pos++;
        n = { k: "bin", op, a: n, b: term(), pos: at };
      }
      return n;
    }

    if (!tokens.length) fail(0);
    const ast = expr();
    if (pos < tokens.length) fail();
    return ast;
  }

  // Is the expression a rational computation (so a fraction result is exact)?
  function isExactAst(n, env) {
    switch (n.k) {
      case "num": return true;
      case "paren": return isExactAst(n.a, env);
      case "neg": return isExactAst(n.a, env);
      case "atom":
        if (n.name === "Ans") return !!(env && env.ansExact);
        if (n.name === "ran") return true;
        if (n.name.startsWith("var:")) return !!(env && env.exactVars && env.exactVars[n.name.slice(4)]);
        return false;
      case "post": return ["sq", "cube", "inv", "pct", "fact"].includes(n.op) && isExactAst(n.a, env);
      case "pow": return isExactAst(n.a, env) && n.b.k === "num" && Number.isInteger(n.b.v) ||
        (isExactAst(n.a, env) && n.b.k === "paren" && n.b.a.k === "num" && Number.isInteger(n.b.a.v)) ||
        (isExactAst(n.a, env) && n.b.k === "neg" && isExactAst(n.b, env) && intLiteral(n.b));
      case "bin": return ["+", "-", "*", "/", "imul", "nCr", "nPr"].includes(n.op) && isExactAst(n.a, env) && isExactAst(n.b, env);
      case "call": return ["frac(", "mixed(", "abs("].includes(n.f) && n.args.every((a) => isExactAst(a, env));
      case "dms": return true;
      default: return false;
    }
  }
  function intLiteral(n) {
    if (n.k === "num") return Number.isInteger(n.v);
    if (n.k === "neg" || n.k === "paren") return intLiteral(n.a);
    return false;
  }

  // Does the expression involve √ or π-type values (so √/π forms are worth looking for)?
  function wantsSymbolic(n) {
    if (!n || typeof n !== "object") return false;
    if (n.k === "atom" && n.name === "pi") return true;
    if (n.k === "call" && ["sqrt(", "root(", "sin(", "cos(", "tan(", "asin(", "acos(", "atan(", "Pol(", "Rec("].includes(n.f)) return true;
    if (n.k === "pow") return true;
    return ["a", "b"].some((key) => wantsSymbolic(n[key])) || (n.args || []).some(wantsSymbolic) || (n.parts || []).some(wantsSymbolic);
  }

  // --------------------------------------------------------------- evaluator
  const TINY = 1e-13;

  function snapReal(v) {
    if (Math.abs(v) < 1e-14) return 0;
    const r = Math.round(v);
    if (Math.abs(v - r) < 1e-12 * Math.max(1, Math.abs(v))) return r;
    const h = Math.round(v * 2) / 2;
    if (Math.abs(v - h) < 1e-13) return h;
    return v;
  }

  function angleToRad(x, mode) {
    return mode === "DEG" ? (x * Math.PI) / 180 : mode === "GRA" ? (x * Math.PI) / 200 : x;
  }
  function radToAngle(x, mode) {
    return mode === "DEG" ? (x * 180) / Math.PI : mode === "GRA" ? (x * 200) / Math.PI : x;
  }
  function fullTurn(mode) {
    return mode === "DEG" ? 360 : mode === "GRA" ? 400 : 2 * Math.PI;
  }

  function gamma(z) {
    const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
      12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    z -= 1;
    let x = 0.99999999999980993;
    for (let i = 0; i < g.length; i++) x += g[i] / (z + i + 1);
    const t = z + g.length - 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function makeEnv(opts) {
    return Object.assign({
      mode: "DEG", complex: false, ans: cx(0), vars: {}, mats: {}, vcts: {}, fdefs: {}, random: Math.random,
      numFormat: { t: "norm", n: 1 }, depth: 0, sideEffects: {},
    }, opts || {});
  }

  function toCx(v) {
    if (isCx(v)) return v;
    if (typeof v === "number") return cx(v);
    return v;
  }

  function real(v, pos) {
    if (!isCx(v)) throw new CalcError("math", pos);
    if (!v.isReal) throw new CalcError("math", pos);
    return v.re;
  }

  function checkScalar(v, env, pos) {
    if (!isCx(v)) return v;
    if (!Number.isFinite(v.re) || !Number.isFinite(v.im) || Math.abs(v.re) >= 1e100 || Math.abs(v.im) >= 1e100) {
      throw new CalcError("math", pos);
    }
    if (!env.complex && Math.abs(v.im) > TINY * Math.max(1, Math.abs(v.re))) throw new CalcError("math", pos);
    if (!env.complex && v.im !== 0) return cx(v.re);
    return v;
  }

  function evaluateAst(node, env) {
    env.depth = (env.depth || 0) + 1;
    if (env.depth > 200) throw new CalcError("stack");
    try {
      return checkScalar(ev(node, env), env, node.pos);
    } finally {
      env.depth--;
    }
  }

  function ev(n, env) {
    switch (n.k) {
      case "num": return cx(n.v);
      case "paren": return evaluateAst(n.a, env);
      case "neg": {
        const a = evaluateAst(n.a, env);
        if (a instanceof Mat) return M.scale(a, -1);
        if (a instanceof Vct) return V.scale(a, -1);
        return C.neg(a);
      }
      case "atom": return atom(n, env);
      case "dms": {
        const p = n.parts.map((x) => real(evaluateAst(x, env)));
        const sign = p[0] < 0 ? -1 : 1;
        return cx(sign * (Math.abs(p[0]) + (p[1] || 0) / 60 + (p[2] || 0) / 3600));
      }
      case "post": return postOp(n, env);
      case "pow": return powOp(evaluateAst(n.a, env), evaluateAst(n.b, env), n.pos, env);
      case "conv": {
        const v = real(evaluateAst(n.a, env));
        return cx(UNIT_BY_ID[n.id].f(v));
      }
      case "bin": return binOp(n, env);
      case "call": return call(n, env);
      default: throw new CalcError("syntax");
    }
  }

  function atom(n, env) {
    const t = n.name;
    if (t === "pi") return cx(Math.PI);
    if (t === "e") return cx(Math.E);
    if (t === "i") {
      if (!env.complex) throw new CalcError("math", n.pos);
      return cx(0, 1);
    }
    if (t === "Ans") return env.ans;
    if (t === "ran") return cx(Math.floor(env.random() * 1000) / 1000);
    if (t.startsWith("var:")) {
      const name = t.slice(4);
      if (env.bound && Object.prototype.hasOwnProperty.call(env.bound, name)) return env.bound[name];
      const v = env.vars[name];
      return v === undefined ? cx(0) : v;
    }
    if (t.startsWith("const:")) return cx(CONST_BY_ID[t].val);
    if (t.startsWith("Mat")) {
      const m = t === "MatAns" ? env.matAns : env.mats[t.slice(3)];
      if (!m) throw new CalcError("undefined", n.pos);
      return m.clone();
    }
    if (t.startsWith("Vct")) {
      const v = t === "VctAns" ? env.vctAns : env.vcts[t.slice(3)];
      if (!v) throw new CalcError("undefined", n.pos);
      return v.clone();
    }
    throw new CalcError("syntax", n.pos);
  }

  function postOp(n, env) {
    const a = evaluateAst(n.a, env);
    const op = n.op;
    if (op.startsWith("eng:")) {
      const k = ENG_SYMBOLS.find(([s]) => s === op.slice(4))[2];
      return C.mul(toCx(a), cx(k));
    }
    if (a instanceof Mat) {
      if (op === "sq") return M.mul(a, a);
      if (op === "cube") return M.mul(M.mul(a, a), a);
      if (op === "inv") return M.inverse(a);
      throw new CalcError("syntax", n.pos);
    }
    if (a instanceof Vct) throw new CalcError("syntax", n.pos);
    switch (op) {
      case "sq": return C.mul(a, a);
      case "cube": return C.mul(C.mul(a, a), a);
      case "inv": return C.div(cx(1), a);
      case "pct": return C.div(a, cx(100));
      case "fact": {
        const x = real(a, n.pos);
        if (!Number.isInteger(x) || x < 0 || x > 69) throw new CalcError("math", n.pos);
        let r = 1;
        for (let i = 2; i <= x; i++) r *= i;
        return cx(r);
      }
      case "udeg": return cx(radToAngle(angleToRad(real(a), "DEG"), env.mode));
      case "urad": return cx(radToAngle(real(a), env.mode));
      case "ugra": return cx(radToAngle(angleToRad(real(a), "GRA"), env.mode));
      case "toPolar": case "toRect":
        env.sideEffects.complexFormat = op === "toPolar" ? "polar" : "rect";
        return a;
      default: throw new CalcError("syntax", n.pos);
    }
  }

  function powOp(a, b, pos, env) {
    if (a instanceof Mat) {
      const k = real(b, pos);
      if (!Number.isInteger(k) || k < 0) throw new CalcError("math", pos);
      let r = M.identity(a.rows);
      for (let i = 0; i < k; i++) r = M.mul(r, a);
      return r;
    }
    if (!isCx(a) || !isCx(b)) throw new CalcError("syntax", pos);
    if (b.isReal && a.isReal) {
      const x = a.re;
      const y = b.re;
      if (x === 0) {
        if (y > 0) return cx(0);
        throw new CalcError("math", pos);
      }
      if (x < 0 && !Number.isInteger(y)) {
        // odd roots of negative numbers: (-8)^(1/3) = -2
        const inv = 1 / y;
        const n = Math.round(inv);
        if (Math.abs(inv - n) < 1e-10 && Math.abs(n) % 2 === 1) return cx(-Math.pow(-x, y));
        if (!env.complex) throw new CalcError("math", pos);
        return C.exp(C.mul(b, C.log(a)));
      }
      return cx(Math.pow(x, y));
    }
    if (b.isReal && Number.isInteger(b.re) && Math.abs(b.re) <= 64) {
      let r = cx(1);
      const base = b.re < 0 ? C.div(cx(1), a) : a;
      for (let i = 0; i < Math.abs(b.re); i++) r = C.mul(r, base);
      return r;
    }
    if (a.re === 0 && a.im === 0) return cx(0);
    return C.exp(C.mul(b, C.log(a)));
  }

  function binOp(n, env) {
    const a = evaluateAst(n.a, env);
    const b = evaluateAst(n.b, env);
    const op = n.op;
    if (op === "nCr" || op === "nPr") {
      const nn = real(a, n.pos);
      const r = real(b, n.pos);
      if (!Number.isInteger(nn) || !Number.isInteger(r) || nn < 0 || r < 0 || r > nn) throw new CalcError("math", n.pos);
      let v = 1;
      if (op === "nPr") {
        for (let i = 0; i < r; i++) v *= nn - i;
      } else {
        const k = Math.min(r, nn - r);
        for (let i = 1; i <= k; i++) v = (v * (nn - k + i)) / i;
        v = Math.round(v);
      }
      return cx(v);
    }
    if (op === "angle") {
      if (!env.complex) throw new CalcError("math", n.pos);
      return C.polar(real(a, n.pos), angleToRad(real(b, n.pos), env.mode));
    }
    if (op === "dot") {
      if (a instanceof Vct && b instanceof Vct) return cx(V.dot(a, b));
      throw new CalcError("syntax", n.pos);
    }
    // matrix / vector arithmetic
    if (a instanceof Mat || b instanceof Mat || a instanceof Vct || b instanceof Vct) {
      return tensorOp(op, a, b, n.pos);
    }
    switch (op) {
      case "+": return C.add(a, b);
      case "-": return C.sub(a, b);
      case "*": case "imul": return C.mul(a, b);
      case "/":
        if (b.re === 0 && b.im === 0) throw new CalcError("math", n.pos);
        return C.div(a, b);
      default: throw new CalcError("syntax", n.pos);
    }
  }

  function tensorOp(op, a, b, pos) {
    const mul = op === "*" || op === "imul";
    if (a instanceof Mat && b instanceof Mat) {
      if (op === "+") return M.add(a, b, 1);
      if (op === "-") return M.add(a, b, -1);
      if (mul) return M.mul(a, b);
    }
    if (a instanceof Vct && b instanceof Vct) {
      if (op === "+") return V.add(a, b, 1);
      if (op === "-") return V.add(a, b, -1);
      if (mul) return V.cross(a, b);
    }
    if (a instanceof Mat && b instanceof Vct && mul) {
      if (a.cols !== b.n) throw new CalcError("dim", pos);
      return new Vct(a.rows, a.a.map((row) => row.reduce((s, v, i) => s + v * b.a[i], 0)));
    }
    if (isCx(a) && (b instanceof Mat || b instanceof Vct) && mul) {
      const k = real(a, pos);
      return b instanceof Mat ? M.scale(b, k) : V.scale(b, k);
    }
    if ((a instanceof Mat || a instanceof Vct) && isCx(b)) {
      const k = real(b, pos);
      if (mul) return a instanceof Mat ? M.scale(a, k) : V.scale(a, k);
      if (op === "/") {
        if (k === 0) throw new CalcError("math", pos);
        return a instanceof Mat ? M.scale(a, 1 / k) : V.scale(a, 1 / k);
      }
    }
    throw new CalcError(op === "+" || op === "-" ? "dim" : "syntax", pos);
  }

  function withX(env, value) {
    return Object.assign({}, env, { bound: Object.assign({}, env.bound || {}, { x: value }) });
  }

  function call(n, env) {
    const f = n.f;
    const args = n.args;
    const p = n.pos;
    const need = (k) => {
      if (args.length !== k) throw new CalcError("syntax", p);
    };
    const R = (i) => real(evaluateAst(args[i], env), p);
    const mode = env.mode;
    switch (f) {
      case "sin(": case "cos(": case "tan(": {
        need(1);
        const x = R(0);
        const lim = mode === "DEG" ? 9e9 : mode === "GRA" ? 1e10 : 157079632.7;
        if (Math.abs(x) >= lim) throw new CalcError("math", p);
        if (f === "tan(" && mode !== "RAD") {
          const q = fullTurn(mode) / 4;
          const r = ((x % (2 * q)) + 2 * q) % (2 * q);
          if (Math.abs(r - q) < 1e-12) throw new CalcError("math", p);
        }
        const a = angleToRad(x, mode);
        const v = f === "sin(" ? Math.sin(a) : f === "cos(" ? Math.cos(a) : Math.tan(a);
        return cx(snapReal(v));
      }
      case "asin(": case "acos(": {
        need(1);
        const x = R(0);
        if (x < -1 || x > 1) throw new CalcError("math", p);
        return cx(radToAngle(f === "asin(" ? Math.asin(x) : Math.acos(x), mode));
      }
      case "atan(": need(1); return cx(radToAngle(Math.atan(R(0)), mode));
      case "sinh(": need(1); return cx(Math.sinh(R(0)));
      case "cosh(": need(1); return cx(Math.cosh(R(0)));
      case "tanh(": need(1); return cx(Math.tanh(R(0)));
      case "asinh(": need(1); return cx(Math.asinh(R(0)));
      case "acosh(": {
        need(1);
        const x = R(0);
        if (x < 1) throw new CalcError("math", p);
        return cx(Math.acosh(x));
      }
      case "atanh(": {
        need(1);
        const x = R(0);
        if (Math.abs(x) >= 1) throw new CalcError("math", p);
        return cx(Math.atanh(x));
      }
      case "ln(": {
        need(1);
        const z = evaluateAst(args[0], env);
        if (z.isReal && z.re > 0) return cx(Math.log(z.re));
        if (!env.complex || (z.re === 0 && z.im === 0)) throw new CalcError("math", p);
        return C.log(z);
      }
      case "log(": case "logab(": {
        let base = 10;
        let x;
        if (args.length === 1) {
          if (f === "logab(") throw new CalcError("syntax", p);
          x = R(0);
        } else if (args.length === 2) {
          base = R(0);
          x = R(1);
        } else {
          throw new CalcError("syntax", p);
        }
        if (x <= 0 || base <= 0 || base === 1) throw new CalcError("math", p);
        const v = Math.log(x) / Math.log(base);
        return cx(snapReal(v));
      }
      case "sqrt(": {
        need(1);
        const z = evaluateAst(args[0], env);
        if (!isCx(z)) throw new CalcError("syntax", p);
        if (z.isReal && z.re >= 0) return cx(Math.sqrt(z.re));
        if (!env.complex) throw new CalcError("math", p);
        return C.sqrt(z);
      }
      case "root(": {
        need(2);
        const nIdx = R(0);
        const z = evaluateAst(args[1], env);
        if (nIdx === 0) throw new CalcError("math", p);
        if (z.isReal) {
          const y = z.re;
          if (y >= 0) return cx(Math.pow(y, 1 / nIdx));
          if (Number.isInteger(nIdx) && Math.abs(nIdx) % 2 === 1) return cx(-Math.pow(-y, 1 / nIdx));
        }
        if (!env.complex) throw new CalcError("math", p);
        return C.exp(C.div(C.log(z), cx(nIdx)));
      }
      case "abs(": {
        need(1);
        const z = evaluateAst(args[0], env);
        if (z instanceof Vct) return cx(V.norm(z));
        if (z instanceof Mat) return cx(M.det(z));
        return cx(C.abs(z));
      }
      case "frac(": {
        need(2);
        const a = evaluateAst(args[0], env);
        const b = evaluateAst(args[1], env);
        if (isCx(b) && b.re === 0 && b.im === 0) throw new CalcError("math", p);
        if (!isCx(a) || !isCx(b)) return tensorOp("/", a, b, p);
        return C.div(a, b);
      }
      case "mixed(": {
        need(3);
        const w = R(0);
        const a = R(1);
        const b = R(2);
        if (b === 0) throw new CalcError("math", p);
        const s = w < 0 ? -1 : 1;
        return cx(w + s * (a / b));
      }
      case "Rnd(": {
        need(1);
        return cx(roundForDisplay(R(0), env.numFormat));
      }
      case "Pol(": {
        need(2);
        const x = R(0);
        const y = R(1);
        const r = Math.hypot(x, y);
        let t = radToAngle(Math.atan2(y, x), mode);
        t = snapReal(t);
        env.sideEffects.store = { x: cx(r), y: cx(t) };
        env.sideEffects.multi = [["r", cx(r)], ["θ", cx(t)]];
        return cx(r);
      }
      case "Rec(": {
        need(2);
        const r = R(0);
        const t = angleToRad(R(1), mode);
        const x = snapReal(r * Math.cos(t));
        const y = snapReal(r * Math.sin(t));
        env.sideEffects.store = { x: cx(x), y: cx(y) };
        env.sideEffects.multi = [["x", cx(x)], ["y", cx(y)]];
        return cx(x);
      }
      case "RanInt(": {
        need(2);
        const a = R(0);
        const b = R(1);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a >= b) throw new CalcError("math", p);
        return cx(a + Math.floor(env.random() * (b - a + 1)));
      }
      case "f(": case "g(": {
        need(1);
        const name = f[0];
        const def = env.fdefs[name];
        if (!def) throw new CalcError("undefined", p);
        if ((env.callStack || []).includes(name)) throw new CalcError("circular", p);
        const xv = evaluateAst(args[0], env);
        const sub = withX(env, xv);
        sub.callStack = (env.callStack || []).concat(name);
        return evaluateAst(parse(def), sub);
      }
      case "deriv(": {
        if (args.length < 2 || args.length > 3) throw new CalcError("syntax", p);
        const a = R(1);
        const fx = (x) => real(evaluateAst(args[0], withX(env, cx(x))), p);
        return cx(snapDerivative(derivative(fx, a)));
      }
      case "integ(": {
        if (args.length < 3 || args.length > 4) throw new CalcError("syntax", p);
        const a = R(1);
        const b = R(2);
        const fx = (x) => real(evaluateAst(args[0], withX(env, cx(x))), p);
        return cx(snapReal(integrate(fx, a, b)));
      }
      case "sum(": {
        need(3);
        const a = R(1);
        const b = R(2);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a > b) throw new CalcError("math", p);
        if (b - a > 1e6) throw new CalcError("timeout", p);
        let s = cx(0);
        for (let k = a; k <= b; k++) s = C.add(s, evaluateAst(args[0], withX(env, cx(k))));
        return s;
      }
      case "Arg(": need(1); return cx(radToAngle(C.arg(evaluateAst(args[0], env)), mode));
      case "Conjg(": {
        need(1);
        const z = evaluateAst(args[0], env);
        return cx(z.re, -z.im);
      }
      case "Re(": need(1); return cx(evaluateAst(args[0], env).re);
      case "Im(": need(1); return cx(evaluateAst(args[0], env).im);
      case "det(": {
        need(1);
        const m = evaluateAst(args[0], env);
        if (!(m instanceof Mat)) throw new CalcError("syntax", p);
        return cx(snapReal(M.det(m)));
      }
      case "Trn(": {
        need(1);
        const m = evaluateAst(args[0], env);
        if (!(m instanceof Mat)) throw new CalcError("syntax", p);
        return M.transpose(m);
      }
      case "Identity(": {
        need(1);
        const k = R(0);
        if (!Number.isInteger(k) || k < 1 || k > 4) throw new CalcError("arg", p);
        return M.identity(k);
      }
      case "Ref(": case "Rref(": {
        need(1);
        const m = evaluateAst(args[0], env);
        if (!(m instanceof Mat)) throw new CalcError("syntax", p);
        return M.ref(m, f === "Rref(");
      }
      case "UnitV(": {
        need(1);
        const v = evaluateAst(args[0], env);
        if (!(v instanceof Vct)) throw new CalcError("syntax", p);
        const nn = V.norm(v);
        if (nn === 0) throw new CalcError("math", p);
        return V.scale(v, 1 / nn);
      }
      case "Angle(": {
        need(2);
        const a = evaluateAst(args[0], env);
        const b = evaluateAst(args[1], env);
        if (!(a instanceof Vct) || !(b instanceof Vct)) throw new CalcError("syntax", p);
        const d = V.norm(a) * V.norm(b);
        if (d === 0) throw new CalcError("math", p);
        return cx(snapReal(radToAngle(Math.acos(Math.max(-1, Math.min(1, V.dot(a, b) / d))), mode)));
      }
      default:
        throw new CalcError("syntax", p);
    }
  }

  function roundForDisplay(x, nf) {
    if (x === 0 || !Number.isFinite(x)) return x;
    if (nf && nf.t === "fix") return parseFloat(x.toFixed(nf.n));
    if (nf && nf.t === "sci") return parseFloat(x.toPrecision(nf.n));
    return parseFloat(x.toPrecision(10));
  }

  // --------------------------------------------------- numeric calculus
  function derivative(f, a) {
    // Richardson extrapolation of central differences
    let h = Math.max(1e-3, Math.abs(a) * 1e-3);
    const table = [];
    for (let i = 0; i < 8; i++) {
      table[i] = [(f(a + h) - f(a - h)) / (2 * h)];
      for (let j = 1; j <= i; j++) {
        const k = Math.pow(4, j);
        table[i][j] = (k * table[i][j - 1] - table[i - 1][j - 1]) / (k - 1);
      }
      if (i > 1 && Math.abs(table[i][i] - table[i - 1][i - 1]) < 1e-13 * Math.max(1, Math.abs(table[i][i]))) {
        return table[i][i];
      }
      h /= 2;
    }
    return table[7][7];
  }
  function snapDerivative(v) {
    const r = parseFloat(v.toPrecision(12));
    return snapReal(r);
  }

  // Adaptive Gauss–Kronrod (G7/K15) quadrature
  const GK_X = [0.991455371120813, 0.949107912342759, 0.864864423359769, 0.741531185599394, 0.586087235467691,
    0.405845151377397, 0.207784955007898, 0];
  const GK_WK = [0.022935322010529, 0.063092092629979, 0.104790010322250, 0.140653259715525, 0.169004726639267,
    0.190350578064785, 0.204432940075298, 0.209482141084728];
  const GK_WG = [0, 0.129484966168870, 0, 0.279705391489277, 0, 0.381830050505119, 0, 0.417959183673469];

  function gk15(f, a, b) {
    const c = (a + b) / 2;
    const h = (b - a) / 2;
    let k = 0;
    let g = 0;
    for (let i = 0; i < 8; i++) {
      if (GK_X[i] === 0) {
        const v = f(c);
        k += GK_WK[i] * v;
        g += GK_WG[i] * v;
      } else {
        const v1 = f(c - h * GK_X[i]);
        const v2 = f(c + h * GK_X[i]);
        k += GK_WK[i] * (v1 + v2);
        g += GK_WG[i] * (v1 + v2);
      }
    }
    return { value: k * h, error: Math.abs((k - g) * h) };
  }

  function integrate(f, a, b) {
    if (a === b) return 0;
    let evals = 0;
    const deadline = Date.now() + 4000;
    function rec(lo, hi, depth, tol) {
      const r = gk15(f, lo, hi);
      evals++;
      if (Date.now() > deadline) throw new CalcError("timeout");
      if (r.error <= Math.max(tol, 1e-15 * Math.abs(r.value)) || depth > 30) return r.value;
      const mid = (lo + hi) / 2;
      return rec(lo, mid, depth + 1, tol / 2) + rec(mid, hi, depth + 1, tol / 2);
    }
    return rec(a, b, 0, 1e-11);
  }

  // ---------------------------------------------------------- statistics
  function expand(xs, fs) {
    const out = [];
    xs.forEach((x, i) => {
      const f = fs ? fs[i] : 1;
      if (f < 0 || !Number.isFinite(f)) throw new CalcError("math");
      out.push([x, f]);
    });
    return out;
  }

  function weightedMedian(pairs) {
    // pairs sorted [value, freq]; median of the expanded list (frequencies may be integers)
    const total = pairs.reduce((s, [, f]) => s + f, 0);
    const at = (k) => {
      let c = 0;
      for (const [v, f] of pairs) {
        c += f;
        if (k < c) return v;
      }
      return pairs[pairs.length - 1][0];
    };
    if (total % 2 === 1) return at((total - 1) / 2);
    return (at(total / 2 - 1) + at(total / 2)) / 2;
  }

  function oneVar(xs, fs) {
    const d = expand(xs, fs);
    const n = d.reduce((s, [, f]) => s + f, 0);
    if (n === 0) throw new CalcError("math");
    const sx = d.reduce((s, [x, f]) => s + x * f, 0);
    const sx2 = d.reduce((s, [x, f]) => s + x * x * f, 0);
    const mean = sx / n;
    const pv = Math.max(0, sx2 / n - mean * mean);
    const sorted = d.filter(([, f]) => f > 0).sort((a, b) => a[0] - b[0]);
    // Casio quartiles: median of lower / upper halves (median excluded when n is odd)
    const flat = [];
    sorted.forEach(([v, f]) => {
      for (let i = 0; i < f && flat.length < 100000; i++) flat.push(v);
    });
    const med = (arr) => {
      const m = arr.length;
      if (!m) return NaN;
      return m % 2 ? arr[(m - 1) / 2] : (arr[m / 2 - 1] + arr[m / 2]) / 2;
    };
    const half = Math.floor(flat.length / 2);
    const lower = flat.slice(0, half);
    const upper = flat.slice(flat.length % 2 ? half + 1 : half);
    return {
      n, mean, sum: sx, sum2: sx2,
      sigma: Math.sqrt(pv), s: n > 1 ? Math.sqrt(Math.max(0, (sx2 - n * mean * mean) / (n - 1))) : NaN,
      variance: pv, sampleVariance: n > 1 ? (sx2 - n * mean * mean) / (n - 1) : NaN,
      min: sorted[0][0], max: sorted[sorted.length - 1][0],
      q1: flat.length > 1 ? med(lower) : flat[0], median: weightedMedian(sorted), q3: flat.length > 1 ? med(upper) : flat[0],
    };
  }

  function twoVar(xs, ys, fs) {
    const n = xs.reduce((s, _, i) => s + (fs ? fs[i] : 1), 0);
    if (n === 0) throw new CalcError("math");
    const S = (fn) => xs.reduce((s, x, i) => s + fn(x, ys[i]) * (fs ? fs[i] : 1), 0);
    const sx = S((x) => x);
    const sy = S((x, y) => y);
    const sx2 = S((x) => x * x);
    const sy2 = S((x, y) => y * y);
    const sxy = S((x, y) => x * y);
    const mx = sx / n;
    const my = sy / n;
    return {
      n, meanX: mx, sumX: sx, sumX2: sx2, sigmaX: Math.sqrt(Math.max(0, sx2 / n - mx * mx)),
      sX: n > 1 ? Math.sqrt(Math.max(0, (sx2 - n * mx * mx) / (n - 1))) : NaN,
      meanY: my, sumY: sy, sumY2: sy2, sigmaY: Math.sqrt(Math.max(0, sy2 / n - my * my)),
      sY: n > 1 ? Math.sqrt(Math.max(0, (sy2 - n * my * my) / (n - 1))) : NaN,
      sumXY: sxy, sumX3: S((x) => x * x * x), sumX2Y: S((x, y) => x * x * y), sumX4: S((x) => x * x * x * x),
      minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys),
    };
  }

  function linfit(X, Y, W) {
    const n = W.reduce((s, w) => s + w, 0);
    const sx = X.reduce((s, x, i) => s + x * W[i], 0);
    const sy = Y.reduce((s, y, i) => s + y * W[i], 0);
    const sxx = X.reduce((s, x, i) => s + x * x * W[i], 0);
    const syy = Y.reduce((s, y, i) => s + y * y * W[i], 0);
    const sxy = X.reduce((s, x, i) => s + x * Y[i] * W[i], 0);
    const den = n * sxx - sx * sx;
    if (Math.abs(den) < 1e-300) throw new CalcError("math");
    const b = (n * sxy - sx * sy) / den;
    const a = (sy - b * sx) / n;
    const rden = Math.sqrt(den * (n * syy - sy * sy));
    const r = rden === 0 ? NaN : (n * sxy - sx * sy) / rden;
    return { a, b, r };
  }

  const REG_TYPES = ["y=a+bx", "y=a+bx+cx²", "y=a+b•ln(x)", "y=a•e^(bx)", "y=a•b^x", "y=a•x^b", "y=a+b/x"];

  function regression(type, xs, ys, fs) {
    const W = xs.map((_, i) => (fs ? fs[i] : 1));
    const need = (cond) => {
      if (!xs.every((x, i) => cond(x, ys[i]))) throw new CalcError("math");
    };
    switch (type) {
      case 0: return linfit(xs, ys, W);
      case 1: {
        // least squares a + b x + c x²
        const S = (p, q) => xs.reduce((s, x, i) => s + Math.pow(x, p) * Math.pow(ys[i], q) * W[i], 0);
        const A = [[S(0, 0), S(1, 0), S(2, 0)], [S(1, 0), S(2, 0), S(3, 0)], [S(2, 0), S(3, 0), S(4, 0)]];
        const B = [S(0, 1), S(1, 1), S(2, 1)];
        const sol = solveLinear(A, B);
        if (sol.status !== "unique") throw new CalcError("math");
        return { a: sol.x[0], b: sol.x[1], c: sol.x[2] };
      }
      case 2:
        need((x) => x > 0);
        return linfit(xs.map(Math.log), ys, W);
      case 3: {
        need((x, y) => y > 0);
        const r = linfit(xs, ys.map(Math.log), W);
        return { a: Math.exp(r.a), b: r.b, r: r.r };
      }
      case 4: {
        need((x, y) => y > 0);
        const r = linfit(xs, ys.map(Math.log), W);
        return { a: Math.exp(r.a), b: Math.exp(r.b), r: r.r };
      }
      case 5: {
        need((x, y) => x > 0 && y > 0);
        const r = linfit(xs.map(Math.log), ys.map(Math.log), W);
        return { a: Math.exp(r.a), b: r.b, r: r.r };
      }
      case 6:
        need((x) => x !== 0);
        return linfit(xs.map((x) => 1 / x), ys, W);
      default: throw new CalcError("arg");
    }
  }

  // ------------------------------------------------------- distributions
  function erf(x) {
    const ax = Math.abs(x);
    if (ax < 3) {
      // Maclaurin series, accurate to ~1e-15 here
      let sum = x;
      let term = x;
      for (let n = 1; n < 200; n++) {
        term *= (-x * x) / n;
        const add = term / (2 * n + 1);
        sum += add;
        if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
      }
      return (2 / Math.sqrt(Math.PI)) * sum;
    }
    return Math.sign(x) * (1 - erfc(ax));
  }
  function erfc(x) {
    if (x < 3) return 1 - erf(x);
    // continued fraction (Lentz)
    let f = x;
    let Cc = x;
    let D = 0;
    for (let n = 1; n < 300; n++) {
      const an = n / 2;
      D = x + an * D;
      D = D === 0 ? 1e-300 : 1 / D;
      Cc = x + an / Cc;
      const delta = Cc * D;
      f *= delta;
      if (Math.abs(delta - 1) < 1e-16) break;
    }
    return Math.exp(-x * x) / (f * Math.sqrt(Math.PI));
  }
  const normCdf = (z) => (z < 0 ? 0.5 * erfc(-z / Math.SQRT2) : 0.5 * (1 + erf(z / Math.SQRT2)));
  function normInv(p) {
    if (p <= 0 || p >= 1) throw new CalcError("math");
    // Acklam's approximation + one Newton step
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    let q;
    let x;
    if (p < pl) {
      q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p <= 1 - pl) {
      q = p - 0.5;
      const r = q * q;
      x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    } else {
      q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    for (let i = 0; i < 2; i++) {
      const e = normCdf(x) - p;
      x -= e / (Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI));
    }
    return x;
  }
  function lnFact(n) {
    if (n < 2) return 0;
    if (n < 171) {
      let r = 0;
      for (let i = 2; i <= n; i++) r += Math.log(i);
      return r;
    }
    return Math.log(gamma(n + 1));
  }

  const DIST = {
    normalPD(x, sigma, mu) {
      if (!(sigma > 0)) throw new CalcError("math");
      const z = (x - mu) / sigma;
      return Math.exp(-z * z / 2) / (sigma * Math.sqrt(2 * Math.PI));
    },
    normalCD(lower, upper, sigma, mu) {
      if (!(sigma > 0)) throw new CalcError("math");
      return normCdf((upper - mu) / sigma) - normCdf((lower - mu) / sigma);
    },
    invNormal(area, sigma, mu) {
      if (!(sigma > 0) || area < 0 || area > 1) throw new CalcError("math");
      return mu + sigma * normInv(area);
    },
    binomialPD(x, N, p) {
      if (!Number.isInteger(N) || N < 0 || p < 0 || p > 1 || !Number.isInteger(x)) throw new CalcError("math");
      if (x < 0 || x > N) return 0;
      if (p === 0) return x === 0 ? 1 : 0;
      if (p === 1) return x === N ? 1 : 0;
      return Math.exp(lnFact(N) - lnFact(x) - lnFact(N - x) + x * Math.log(p) + (N - x) * Math.log(1 - p));
    },
    binomialCD(x, N, p) {
      if (!Number.isInteger(x)) throw new CalcError("math");
      let s = 0;
      for (let k = 0; k <= Math.min(x, N); k++) s += DIST.binomialPD(k, N, p);
      return Math.min(1, s);
    },
    poissonPD(x, lambda) {
      if (!(lambda > 0) || !Number.isInteger(x) || x < 0) throw new CalcError("math");
      return Math.exp(-lambda + x * Math.log(lambda) - lnFact(x));
    },
    poissonCD(x, lambda) {
      if (!Number.isInteger(x) || x < 0) throw new CalcError("math");
      let s = 0;
      for (let k = 0; k <= x; k++) s += DIST.poissonPD(k, lambda);
      return Math.min(1, s);
    },
  };

  // ------------------------------------------------------------ equations
  function solveLinear(A, B) {
    const n = A.length;
    const m = A.map((r, i) => r.concat([B[i]]));
    let rank = 0;
    const pivots = [];
    for (let c = 0; c < n && rank < n; c++) {
      let p = rank;
      for (let r = rank + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
      if (Math.abs(m[p][c]) < 1e-12) continue;
      [m[p], m[rank]] = [m[rank], m[p]];
      const pv = m[rank][c];
      for (let k = c; k <= n; k++) m[rank][k] /= pv;
      for (let r = 0; r < n; r++) {
        if (r === rank) continue;
        const f = m[r][c];
        for (let k = c; k <= n; k++) m[r][k] -= f * m[rank][k];
      }
      pivots.push(c);
      rank++;
    }
    if (rank < n) {
      for (let r = rank; r < n; r++) {
        if (Math.abs(m[r][n]) > 1e-9) return { status: "none" };
      }
      return { status: "infinite" };
    }
    const x = new Array(n).fill(0);
    pivots.forEach((c, r) => {
      x[c] = snapReal(m[r][n]);
    });
    return { status: "unique", x };
  }

  // All roots of a polynomial (coefficients highest degree first) by Durand–Kerner, polished by Newton.
  function polyRoots(coef) {
    while (coef.length > 1 && Math.abs(coef[0]) === 0) coef = coef.slice(1);
    const n = coef.length - 1;
    if (n < 1) throw new CalcError("math");
    const a = coef.map((c) => c / coef[0]);
    if (n === 1) return [cx(-a[1])];
    if (n === 2) {
      const b = a[1];
      const c = a[2];
      const disc = b * b - 4 * c;
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        const q = -0.5 * (b + (b >= 0 ? 1 : -1) * sq);
        const r1 = q;
        const r2 = q !== 0 ? c / q : 0;
        return [cx(snapReal(Math.min(r1, r2))), cx(snapReal(Math.max(r1, r2)))];
      }
      const s = Math.sqrt(-disc) / 2;
      return [cx(snapReal(-b / 2), s), cx(snapReal(-b / 2), -s)];
    }
    const evalP = (z) => {
      let r = cx(1);
      for (let i = 1; i <= n; i++) r = C.add(C.mul(r, z), cx(a[i]));
      return r;
    };
    let roots = Array.from({ length: n }, (_, k) => C.mul(cx(Math.pow(0.4, k)), C.polar(1, 0.9 * k + 0.3)));
    for (let iter = 0; iter < 2000; iter++) {
      let delta = 0;
      roots = roots.map((z, i) => {
        let den = cx(1);
        roots.forEach((w, j) => {
          if (j !== i) den = C.mul(den, C.sub(z, w));
        });
        const step = C.div(evalP(z), den);
        delta = Math.max(delta, C.abs(step));
        return C.sub(z, step);
      });
      if (delta < 1e-16) break;
    }
    // polish
    const dcoef = a.slice(0, n).map((c, i) => c * (n - i));
    const evalD = (z) => {
      let r = cx(dcoef[0]);
      for (let i = 1; i < n; i++) r = C.add(C.mul(r, z), cx(dcoef[i]));
      return r;
    };
    roots = roots.map((z) => {
      for (let k = 0; k < 5; k++) {
        const d = evalD(z);
        if (C.abs(d) === 0) break;
        z = C.sub(z, C.div(evalP(z), d));
      }
      const scale = Math.max(1, C.abs(z));
      if (Math.abs(z.im) < 1e-9 * scale) z = cx(z.re);
      return cx(snapReal(z.re), Math.abs(z.im) < 1e-14 ? 0 : z.im);
    });
    roots.sort((p, q) => (Math.abs(p.im) > 0) - (Math.abs(q.im) > 0) || p.re - q.re || q.im - p.im);
    return roots;
  }

  // Find x with f(x)=0 near x0 (Equation app Solver)
  function solve(f, x0) {
    const tryNewton = (start) => {
      let x = start;
      for (let i = 0; i < 200; i++) {
        const fx = f(x);
        if (!Number.isFinite(fx)) return null;
        if (Math.abs(fx) < 1e-15) return x;
        const h = Math.max(1e-7, Math.abs(x) * 1e-7);
        const d = (f(x + h) - f(x - h)) / (2 * h);
        if (!Number.isFinite(d) || d === 0) return null;
        let step = fx / d;
        let nx = x - step;
        // damping
        let k = 0;
        while (Math.abs(f(nx)) > Math.abs(fx) && k < 30) {
          step /= 2;
          nx = x - step;
          k++;
        }
        if (Math.abs(nx - x) < 1e-15 * Math.max(1, Math.abs(x))) return nx;
        x = nx;
      }
      return Math.abs(f(x)) < 1e-9 ? x : null;
    };
    const safe = (x) => {
      try {
        return f(x);
      } catch (e) {
        return NaN;
      }
    };
    let r = null;
    try {
      r = tryNewton(x0);
    } catch (e) {
      r = null;
    }
    if (r === null) {
      // scan outward for a sign change, then bisect
      for (let span = 1; span < 1e8 && r === null; span *= 4) {
        const steps = 64;
        let px = x0 - span;
        let pv = safe(px);
        for (let i = 1; i <= 2 * steps; i++) {
          const nx = x0 - span + (i * span) / steps;
          const nv = safe(nx);
          if (Number.isFinite(pv) && Number.isFinite(nv) && pv * nv <= 0) {
            let lo = px;
            let hi = nx;
            let flo = pv;
            for (let k = 0; k < 200; k++) {
              const mid = (lo + hi) / 2;
              const fm = safe(mid);
              if (flo * fm <= 0) hi = mid;
              else {
                lo = mid;
                flo = fm;
              }
            }
            r = (lo + hi) / 2;
            break;
          }
          px = nx;
          pv = nv;
        }
      }
    }
    if (r === null) throw new CalcError("nosolve");
    return snapReal(r);
  }

  // Polynomial inequality: coef highest first, rel in {">", ">=", "<", "<="}
  function solveInequality(coef, rel) {
    const roots = polyRoots(coef).filter((z) => z.im === 0).map((z) => z.re);
    const uniq = [];
    roots.sort((p, q) => p - q).forEach((r) => {
      if (!uniq.length || Math.abs(r - uniq[uniq.length - 1]) > 1e-9 * Math.max(1, Math.abs(r))) uniq.push(r);
    });
    const P = (x) => coef.reduce((s, c) => s * x + c, 0);
    const want = (v) => (rel === ">" ? v > 0 : rel === ">=" ? v >= 0 : rel === "<" ? v < 0 : v <= 0);
    const strict = rel === ">" || rel === "<";
    // sample sign on each interval
    const pts = [-Infinity].concat(uniq, [Infinity]);
    const intervals = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const lo = pts[i];
      const hi = pts[i + 1];
      const mid = lo === -Infinity ? (hi === Infinity ? 0 : hi - 1) : hi === Infinity ? lo + 1 : (lo + hi) / 2;
      intervals.push({ lo, hi, ok: want(P(mid)) });
    }
    // merge into solution pieces (roots included when not strict)
    const pieces = [];
    let cur = null;
    intervals.forEach((iv, idx) => {
      if (iv.ok) {
        if (!cur) cur = { lo: iv.lo, hi: iv.hi, loIn: !strict && iv.lo !== -Infinity };
        else cur.hi = iv.hi;
        cur.hiIn = !strict && iv.hi !== Infinity;
        const next = intervals[idx + 1];
        if (!(next && next.ok && !strict)) {
          pieces.push(cur);
          cur = null;
        }
      }
    });
    if (cur) pieces.push(cur);
    if (!strict) {
      // isolated roots (touching points) are solutions too
      uniq.forEach((r) => {
        if (!pieces.some((p) => (p.lo < r || (p.lo === r && p.loIn)) && (r < p.hi || (r === p.hi && p.hiIn)))) {
          pieces.push({ lo: r, hi: r, point: true });
        }
      });
      pieces.sort((p, q) => p.lo - q.lo);
    }
    if (!pieces.length) return { type: "none" };
    if (pieces.length === 1 && pieces[0].lo === -Infinity && pieces[0].hi === Infinity) return { type: "all" };
    return { type: "pieces", pieces };
  }

  // --------------------------------------------------------------- Base-N
  // 32-bit signed integers; returns {value} or throws
  const BASE = { DEC: 10, HEX: 16, BIN: 2, OCT: 8 };
  const BASE_DIGITS = { HEX: /^[0-9A-F]+$/, BIN: /^[01]+$/, OCT: /^[0-7]+$/, DEC: /^[0-9]+$/ };

  function baseNEval(tokens, mode) {
    // tokens: digits 0-9, A-F (as "hA".."hF"), + - * / ( ) neg and or xor xnor Not( Neg( and prefixes pd ph pb po
    let pos = 0;
    const peek = () => tokens[pos];
    const fail = () => {
      throw new CalcError("syntax", pos);
    };
    const wrap = (v) => {
      if (!Number.isFinite(v) || Math.abs(v) > 0xffffffff) throw new CalcError("math");
      return v | 0;
    };
    function number() {
      let m = mode;
      const pre = { pd: "DEC", ph: "HEX", pb: "BIN", po: "OCT" }[peek()];
      if (pre) {
        m = pre;
        pos++;
      }
      let s = "";
      while (/^(\d|h[A-F])$/.test(peek() || "")) s += tokens[pos++].replace("h", "");
      if (!s || !BASE_DIGITS[m].test(s)) fail();
      const v = parseInt(s, BASE[m]);
      if (m === "DEC") {
        if (v > 2147483647) throw new CalcError("math");
        return v;
      }
      if (v > 0xffffffff) throw new CalcError("math");
      return v | 0;
    }
    function primary() {
      const t = peek();
      if (t === "(") {
        pos++;
        const v = orExpr();
        if (peek() === ")") pos++;
        return v;
      }
      if (t === "Not(" || t === "Neg(") {
        pos++;
        const v = orExpr();
        if (peek() === ")") pos++;
        return t === "Not(" ? ~v : wrap(-v);
      }
      if (t === "Ans") {
        pos++;
        return baseNEval.ans | 0;
      }
      return number();
    }
    function unary() {
      if (peek() === "neg" || peek() === "-") {
        pos++;
        return wrap(-unary());
      }
      return primary();
    }
    function term() {
      let v = unary();
      while (peek() === "*" || peek() === "/") {
        const op = tokens[pos++];
        const b = unary();
        if (op === "*") v = wrap(Math.imul(v, b) === v * b ? v * b : v * b);
        else {
          if (b === 0) throw new CalcError("math");
          v = wrap(Math.trunc(v / b));
        }
      }
      return v;
    }
    function add() {
      let v = term();
      while (peek() === "+" || peek() === "-") {
        const op = tokens[pos++];
        const b = term();
        v = wrap(op === "+" ? v + b : v - b);
      }
      return v;
    }
    function andExpr() {
      let v = add();
      while (peek() === "and") {
        pos++;
        v = v & add();
      }
      return v;
    }
    function orExpr() {
      let v = andExpr();
      while (["or", "xor", "xnor"].includes(peek())) {
        const op = tokens[pos++];
        const b = andExpr();
        v = op === "or" ? v | b : op === "xor" ? v ^ b : ~(v ^ b);
      }
      return v;
    }
    if (!tokens.length) fail();
    const v = orExpr();
    if (pos < tokens.length) fail();
    return v;
  }

  function baseNFormat(v, mode) {
    if (mode === "DEC") return String(v | 0);
    const u = v >>> 0;
    const s = u.toString(BASE[mode]).toUpperCase();
    const width = mode === "BIN" ? 16 : mode === "OCT" ? 11 : 8;
    if (mode === "BIN" && u > 0xffff) return s.padStart(32, "0");
    return s.padStart(width, "0");
  }

  // ------------------------------------------------------- prime factors
  function primeFactor(n) {
    if (!Number.isInteger(n) || n < 2 || n > 9999999999) return null;
    const out = [];
    let m = n;
    for (let p = 2; p * p <= m && p < 1018081; p += p === 2 ? 1 : 2) {
      let k = 0;
      while (m % p === 0) {
        m /= p;
        k++;
      }
      if (k) out.push([p, k]);
    }
    let rest = null;
    if (m > 1) {
      if (m < 1018081 * 1018081 && isPrime(m)) out.push([m, 1]);
      else rest = m;
    }
    return { factors: out, rest };
  }
  function isPrime(n) {
    if (n < 2) return false;
    for (let p = 2; p * p <= n; p++) if (n % p === 0) return false;
    return true;
  }

  // --------------------------------------------------------------- exports
  function evaluate(tokens, envOpts) {
    const env = makeEnv(envOpts);
    const ast = parse(tokens);
    const value = evaluateAst(ast, env);
    return { value, ast, env, exact: isExactAst(ast, env), symbolic: wantsSymbolic(ast), side: env.sideEffects };
  }

  const api = {
    ERR, CalcError, Cx, cx, C, Mat, Vct, M, V,
    TOKENS, ENG_SYMBOLS, CONSTANTS, CONST_BY_ID, UNITS, UNIT_BY_ID, REG_TYPES, FN1, FNN, isFn,
    parse, evaluate, evaluateAst, makeEnv, isExactAst, wantsSymbolic, snapReal, roundForDisplay,
    angleToRad, radToAngle, derivative, integrate, gamma,
    oneVar, twoVar, regression, DIST, normCdf, normInv,
    solveLinear, polyRoots, solve, solveInequality,
    baseNEval, baseNFormat, BASE, primeFactor,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.CWMath = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
