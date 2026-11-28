/*
 * fx-Web CW — result formatting
 * Standard form (fraction / √ / π), Norm 1/2, Fix, Sci, ENG notation, engineering symbols,
 * sexagesimal, prime factorisation and complex output. Produces HTML for the LCD.
 */
(function (root) {
  "use strict";
  const W = typeof module !== "undefined" && module.exports ? require("./cw-math.js") : root.CWMath;

  const DEFAULT_SETTINGS = {
    io: "MathI/MathO", // MathI/MathO | MathI/DecimalO | LineI/LineO | LineI/DecimalO
    angle: "DEG",
    numFormat: { t: "norm", n: 1 },
    engSymbol: false,
    fraction: "improper", // improper | mixed
    complex: "rect", // rect | polar
    decimalComma: false,
    digitSep: false,
  };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  const sup = (n) => String(n).split("").map((ch) => SUP[ch] || ch).join("");

  function stripZeros(s) {
    if (s.indexOf(".") < 0) return s;
    return s.replace(/0+$/, "").replace(/\.$/, "");
  }

  function groupDigits(intPart, sep) {
    return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  }

  function decorate(s, settings) {
    // decimal comma and digit separator applied to a plain number string
    const neg = s.startsWith("-");
    let body = neg ? s.slice(1) : s;
    let [ip, fp] = body.split(".");
    if (settings.digitSep) ip = groupDigits(ip, settings.decimalComma ? "." : ",");
    body = fp !== undefined ? ip + (settings.decimalComma ? "," : ".") + fp : ip;
    return (neg ? "-" : "") + body;
  }

  // Decimal number -> {mant, exp|null}
  function decimalParts(v, settings, opts) {
    const nf = (opts && opts.numFormat) || settings.numFormat;
    if (v === 0 || Object.is(v, -0)) {
      if (nf.t === "fix") return { mant: (0).toFixed(nf.n), exp: null };
      if (nf.t === "sci") return { mant: (0).toFixed(nf.n - 1), exp: 0 };
      return { mant: "0", exp: null };
    }
    const abs = Math.abs(v);
    const sciParts = (digits, strip) => {
      let e = Math.floor(Math.log10(abs));
      let m = v / Math.pow(10, e);
      let ms = m.toFixed(digits - 1);
      if (Math.abs(parseFloat(ms)) >= 10) {
        e += 1;
        m = v / Math.pow(10, e);
        ms = m.toFixed(digits - 1);
      }
      return { mant: strip ? stripZeros(ms) : ms, exp: e };
    };
    if (nf.t === "sci") return sciParts(nf.n, false);
    if (nf.t === "fix") {
      if (abs >= 1e10) return sciParts(10, true);
      const s = v.toFixed(nf.n);
      if (parseFloat(s) === 0 && abs > 0 && abs < 1) {
        return { mant: s, exp: null };
      }
      return { mant: s, exp: null };
    }
    const rounded = parseFloat(v.toPrecision(10));
    const lowLimit = nf.n === 2 ? 1e-9 : 1e-2;
    if (Math.abs(rounded) >= 1e10 || abs < lowLimit) return sciParts(10, true);
    let s = String(rounded);
    if (s.indexOf("e") >= 0) {
      const e = Math.floor(Math.log10(abs));
      s = stripZeros(rounded.toFixed(Math.min(20, Math.max(0, 9 - e))));
    }
    return { mant: s, exp: null };
  }

  function engParts(v, shift) {
    if (v === 0) return { mant: "0", exp: 0 };
    const abs = Math.abs(v);
    let e = Math.floor(Math.log10(abs));
    let m = parseFloat((v / Math.pow(10, e)).toPrecision(10));
    if (Math.abs(m) >= 10) {
      e += 1;
      m /= 10;
    }
    let e3 = e - (((e % 3) + 3) % 3) + 3 * (shift || 0);
    const mant = parseFloat((v / Math.pow(10, e3)).toPrecision(10));
    return { mant: stripZeros(String(mant).indexOf("e") >= 0 ? mant.toFixed(12) : String(mant)), exp: e3 };
  }

  const ENG_SYM_BY_EXP = { "-15": "f", "-12": "p", "-9": "n", "-6": "μ", "-3": "m", "3": "k", "6": "M", "9": "G", "12": "T", "15": "P", "18": "E" };

  function decimalHTML(v, settings, opts) {
    opts = opts || {};
    if (opts.eng || settings.engSymbol) {
      const p = engParts(v, opts.engShift || 0);
      if (settings.engSymbol && !opts.eng) {
        if (p.exp === 0) return esc(decorate(p.mant, settings));
        const sym = ENG_SYM_BY_EXP[p.exp];
        if (sym) return esc(decorate(p.mant, settings)) + `<span class="esym">${sym}</span>`;
      }
      return `${esc(decorate(p.mant, settings))}<span class="x10">×10</span><sup>${p.exp}</sup>`;
    }
    const p = decimalParts(v, settings, opts);
    const m = esc(decorate(p.mant, settings));
    if (p.exp === null) return m;
    return `${m}<span class="x10">×10</span><sup>${p.exp}</sup>`;
  }

  function decimalText(v, settings, opts) {
    const p = decimalParts(v, settings, opts);
    return decorate(p.mant, settings) + (p.exp === null ? "" : "×10" + sup(p.exp));
  }

  // --------------------------------------------------- rational / symbolic
  function toFraction(v, maxDen, tol) {
    maxDen = maxDen || 1e9;
    if (!Number.isFinite(v)) return null;
    if (Number.isInteger(v)) return { n: v, d: 1 };
    const sign = v < 0 ? -1 : 1;
    const x = Math.abs(v);
    let h0 = 0, h1 = 1, k0 = 1, k1 = 0;
    let rest = x;
    for (let i = 0; i < 64; i++) {
      const a = Math.floor(rest);
      const h2 = a * h1 + h0;
      const k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(x - h1 / k1) <= (tol || 1e-10) * Math.max(1, x)) return { n: sign * h1, d: k1 };
      const f = rest - a;
      if (f < 1e-16) break;
      rest = 1 / f;
    }
    return null;
  }

  function fractionFits(n, d) {
    // manual p.31: the mixed-fraction form (integer, numerator, denominator and separators) must fit in 10 digits
    const an = Math.abs(n);
    const w = Math.floor(an / d);
    const r = an - w * d;
    if (w === 0) return String(r).length + String(d).length + 1 <= 10;
    return String(w).length + String(r).length + String(d).length + 2 <= 10;
  }

  const SQUAREFREE = [];
  for (let b = 2; b < 1000; b++) {
    let ok = true;
    for (let p = 2; p * p <= b; p++) {
      if (b % (p * p) === 0) {
        ok = false;
        break;
      }
    }
    if (ok) SQUAREFREE.push(b);
  }
  const SQRT = SQUAREFREE.map((b) => Math.sqrt(b));

  function close(a, b) {
    return Math.abs(a - b) <= 1e-11 * Math.max(1, Math.abs(b));
  }

  // Search for v = (d + a√b) / c with small integers (fx-991CW ranges, manual p.33)
  function surdForm(v) {
    if (!Number.isFinite(v) || Math.abs(v) >= 1e6 || v === 0) return null;
    // a√b / c
    for (let c = 1; c < 100; c++) {
      for (let i = 0; i < SQUAREFREE.length; i++) {
        const a = (v * c) / SQRT[i];
        const ar = Math.round(a);
        if (ar !== 0 && Math.abs(ar) < 100 && Math.abs(a - ar) < 1e-10 * Math.max(1, Math.abs(a))) {
          const g = gcd(Math.abs(ar), c);
          return { a: ar / g, b: SQUAREFREE[i], c: c / g, d: 0 };
        }
      }
    }
    // (d + a√b) / c
    for (let c = 1; c <= 12; c++) {
      for (let i = 0; i < SQUAREFREE.length && SQUAREFREE[i] < 200; i++) {
        for (let a = -99; a < 100; a++) {
          if (a === 0) continue;
          const d = v * c - a * SQRT[i];
          const dr = Math.round(d);
          if (dr !== 0 && Math.abs(dr) < 100 && Math.abs(d - dr) < 1e-10 * Math.max(1, Math.abs(v * c))) {
            const g = gcd(gcd(Math.abs(a), Math.abs(dr)), c);
            return { a: a / g, b: SQUAREFREE[i], c: c / g, d: dr / g };
          }
        }
      }
    }
    return null;
  }

  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a;
  }

  // Standard (MathO) representation descriptor of a real value
  function standardForm(v, info, settings) {
    if (!Number.isFinite(v)) return { k: "dec", v };
    if (Number.isInteger(v) && Math.abs(v) < 1e10) return { k: "int", v };
    const mixed = settings.fraction === "mixed";
    const exact = info && info.exact;
    let f = exact ? toFraction(v, 1e9, 1e-13) : toFraction(v, 1000, 1e-12);
    if (f && f.d !== 1 && fractionFits(f.n, f.d)) return mixed ? toMixed(f) : { k: "frac", n: f.n, d: f.d };
    if (exact || !(info && info.symbolic) || settings.io !== "MathI/MathO") return { k: "dec", v };
    if (Math.abs(v) < 1e6) {
      const p = toFraction(v / Math.PI, 1000, 1e-12);
      if (p && Math.abs(p.n) < 1000) return { k: "pi", n: p.n, d: p.d };
    }
    const s = surdForm(v);
    if (s) return Object.assign({ k: "surd" }, s);
    return { k: "dec", v };
  }

  function toMixed(f) {
    const an = Math.abs(f.n);
    const w = Math.floor(an / f.d);
    if (w === 0) return { k: "frac", n: f.n, d: f.d };
    return { k: "mixed", s: f.n < 0 ? -1 : 1, w, n: an - w * f.d, d: f.d };
  }

  const fracHTML = (n, d) => `<span class="m-frac"><span class="m-num">${n}</span><span class="m-den">${d}</span></span>`;
  const sqrtHTML = (b) => `<span class="m-sqrt"><span class="m-rad">√</span><span class="m-arg">${b}</span></span>`;

  function descHTML(desc, settings, opts) {
    const line = settings.io.startsWith("LineI") || (opts && opts.line);
    switch (desc.k) {
      case "int": return esc(decorate(String(desc.v), settings));
      case "dec": return decimalHTML(desc.v, settings, opts);
      case "frac": {
        const sign = desc.n < 0 ? "-" : "";
        if (line) return `${sign}${Math.abs(desc.n)}<span class="lfrac">⌟</span>${desc.d}`;
        return sign + fracHTML(Math.abs(desc.n), desc.d);
      }
      case "mixed": {
        const sign = desc.s < 0 ? "-" : "";
        if (line) return `${sign}${desc.w}<span class="lfrac">⌟</span>${desc.n}<span class="lfrac">⌟</span>${desc.d}`;
        return `${sign}${desc.w}${fracHTML(desc.n, desc.d)}`;
      }
      case "pi": {
        const sign = desc.n < 0 ? "-" : "";
        const n = Math.abs(desc.n);
        if (desc.d === 1) return `${sign}${n === 1 ? "" : n}π`;
        return sign + fracHTML(`${n === 1 ? "" : n}π`, desc.d);
      }
      case "surd": {
        // (d + a√b)/c
        const aa = Math.abs(desc.a);
        const rootPart = `${aa === 1 ? "" : aa}${sqrtHTML(desc.b)}`;
        let numer;
        if (desc.d === 0) {
          numer = rootPart;
          const sign = desc.a < 0 ? "-" : "";
          return desc.c === 1 ? sign + numer : sign + fracHTML(numer, desc.c);
        }
        numer = `${desc.d}${desc.a < 0 ? "−" : "+"}${rootPart}`;
        if (desc.c === 1) return numer.replace(/^-/, "-");
        return fracHTML(numer, desc.c);
      }
      default: return "";
    }
  }

  // Complex number output
  function complexHTML(z, settings, opts) {
    const fmt = (opts && opts.complexFormat) || settings.complex;
    const part = (v) => {
      const d = opts && opts.decimal ? { k: "dec", v } : standardForm(v, { exact: opts && opts.exact, symbolic: true }, settings);
      return descHTML(d, settings, opts);
    };
    if (fmt === "polar") {
      const r = Math.hypot(z.re, z.im);
      const t = W.snapReal(W.radToAngle(Math.atan2(z.im, z.re), settings.angle));
      return `${part(r)}<span class="op">∠</span>${part(t)}`;
    }
    const re = W.snapReal(z.re);
    const im = W.snapReal(z.im);
    if (im === 0) return part(re);
    const imAbs = Math.abs(im);
    const imStr = imAbs === 1 ? "" : part(imAbs);
    if (re === 0) return `${im < 0 ? "-" : ""}${imStr}<i>i</i>`;
    return `${part(re)}${im < 0 ? "−" : "+"}${imStr}<i>i</i>`;
  }

  function sexagesimalHTML(v) {
    const sign = v < 0 ? "-" : "";
    let a = Math.abs(v);
    let d = Math.floor(a);
    let m = Math.floor((a - d) * 60);
    let s = (a - d - m / 60) * 3600;
    s = Math.round(s * 100) / 100;
    if (s >= 60) {
      s -= 60;
      m += 1;
    }
    if (m >= 60) {
      m -= 60;
      d += 1;
    }
    return `${sign}${d}°${m}°${stripZeros(s.toFixed(2))}°`;
  }

  function primeHTML(n) {
    const r = W.primeFactor(n);
    if (!r) return null;
    const parts = r.factors.map(([p, k]) => (k > 1 ? `${p}<sup>${k}</sup>` : String(p)));
    if (r.rest) parts.push(`(${r.rest})`);
    return parts.join("×");
  }

  function matrixHTML(m, settings) {
    const cell = (v) => decimalHTML(W.snapReal(v), settings, { numFormat: settings.numFormat });
    return `<table class="m-mat"><tbody>${m.a.map((row) => `<tr>${row.map((v) => `<td>${cell(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  function vectorHTML(v, settings) {
    return `<span class="m-vct">[${v.a.map((x) => decimalHTML(W.snapReal(x), settings)).join("  ")}]</span>`;
  }

  // Full value -> HTML according to settings and a chosen format
  // format: "standard" | "decimal" | "improper" | "mixed" | "eng" | "sexa" | "prime" | "rect" | "polar"
  function valueHTML(value, settings, opts) {
    opts = opts || {};
    if (value instanceof W.Mat) return matrixHTML(value, settings);
    if (value instanceof W.Vct) return vectorHTML(value, settings);
    const z = value;
    const fmt = opts.format || "standard";
    if (!z.isReal || fmt === "rect" || fmt === "polar") {
      return complexHTML(z, settings, {
        complexFormat: fmt === "rect" ? "rect" : fmt === "polar" ? "polar" : undefined,
        exact: opts.exact, decimal: settings.io.endsWith("DecimalO"),
      });
    }
    const v = W.snapReal(z.re);
    const decimalOut = settings.io.endsWith("DecimalO");
    switch (fmt) {
      case "decimal": return decimalHTML(v, settings);
      case "eng": return decimalHTML(v, settings, { eng: true, engShift: opts.engShift });
      case "sexa": return sexagesimalHTML(v);
      case "prime": return primeHTML(v) || decimalHTML(v, settings);
      case "improper": case "mixed": {
        const f = toFraction(v, 1e9, opts.exact ? 1e-13 : 1e-12);
        if (!f || f.d === 1) return decimalHTML(v, settings);
        return descHTML(fmt === "mixed" ? toMixed(f) : { k: "frac", n: f.n, d: f.d }, settings);
      }
      default: {
        if (decimalOut && !(Number.isInteger(v) && Math.abs(v) < 1e10)) return decimalHTML(v, settings);
        if (settings.numFormat.t !== "norm" && !opts.exact) return decimalHTML(v, settings);
        const desc = standardForm(v, { exact: opts.exact, symbolic: opts.symbolic }, settings);
        if (desc.k === "dec" || desc.k === "int") {
          if (settings.numFormat.t !== "norm") return decimalHTML(v, settings);
        }
        return descHTML(desc, settings, opts);
      }
    }
  }

  // Which FORMAT menu items apply to a value?
  function formatOptions(value, info) {
    if (value instanceof W.Mat || value instanceof W.Vct) return [];
    const z = value;
    if (!z.isReal) return ["Standard", "Rectangular Coord", "Polar Coord"];
    const v = W.snapReal(z.re);
    const opts = ["Standard", "Decimal"];
    if (Number.isInteger(v) && v > 1 && v <= 9999999999) opts.push("Prime Factor");
    const f = toFraction(v, 1e9, info && info.exact ? 1e-13 : 1e-12);
    if (f && f.d !== 1) opts.push("Improper Fraction", "Mixed Fraction");
    opts.push("ENG Notation", "Sexagesimal");
    if (info && info.complexApp) opts.push("Rectangular Coord", "Polar Coord");
    return opts;
  }

  function plainText(value, settings) {
    if (value instanceof W.Mat || value instanceof W.Vct) return "[…]";
    if (!value.isReal) return `${decimalText(value.re, settings)}${value.im < 0 ? "−" : "+"}${decimalText(Math.abs(value.im), settings)}i`;
    return decimalText(W.snapReal(value.re), settings, { numFormat: { t: "norm", n: 1 } });
  }

  const api = {
    DEFAULT_SETTINGS, esc, sup, decimalParts, decimalHTML, decimalText, engParts, toFraction, surdForm, standardForm,
    descHTML, complexHTML, sexagesimalHTML, primeHTML, valueHTML, formatOptions, plainText, matrixHTML, vectorHTML,
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.CWFormat = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
