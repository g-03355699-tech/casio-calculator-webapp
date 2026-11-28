# fx-Web CW — kalkulator saintifik gaya fx-991CW (v2.0.0)

Kalkulator saintifik web yang meniru susun atur dan cara kerja **fx-991CW (ClassWiz CW)**: skrin HOME dengan app,
kekunci SETTINGS / VARIABLE / FUNCTION / CATALOG / TOOLS / FORMAT, D-pad dengan OK, dan paparan Natural Textbook.
Boleh **dipasang ke skrin utama iOS dan Android** dan dibuka seperti app native (PWA, berfungsi luar talian).

**Buka / pasang:** https://g-03355699-tech.github.io/casio-calculator-webapp/

| Calculate | HOME | Equation | Statistics |
|---|---|---|---|
| ![](docs/screenshot-calc.png) | ![](docs/screenshot-home.png) | ![](docs/screenshot-equation.png) | ![](docs/screenshot-stat.png) |

## Cara pasang di telefon
- **Android (Chrome):** buka pautan → butang **Pasang**, atau menu ⋮ → *Install app*.
- **iPhone/iPad (Safari):** buka pautan → **Kongsi** ⬆︎ → **Tambah ke Skrin Utama**.

## Ciri (berdasarkan manual fx-570CW/fx-991CW)
**Kekunci & paparan**
- Susun atur kekunci fx-991CW: ON, HOME, SETTINGS, BACK, D-pad + OK, ⇈/⇊, SHIFT emas, VARIABLE, FUNCTION, CATALOG, TOOLS,
  label SHIFT emas (QR, ■⁻¹, log, ln, sin⁻¹…, =, ",", π, e, i, INS, OFF, A–F, x, y, z, °′″, (−), ≈).
- Input Natural Textbook: pecahan (7 ■/□ 3 → nombor masuk ke pengangka), pecahan bercampur, √, ˣ√, kuasa, log<sub>a</sub>b,
  ×10ˣ, d/dx, ∫, Σ, |x|; INS membalut nilai sebelumnya; ◀▶ melompat keluar/masuk templat.
- Hasil tepat: pecahan, surd (21−14√2), π; FORMAT → Standard, Decimal, Prime Factor, Improper/Mixed, ENG (◀▶), Sexagesimal,
  Rectangular/Polar; SHIFT EXE = ≈ perpuluhan.
- Sejarah ▲▼, edit semula ◀▶, Ans automatik selepas EXE, Math/Syntax/Argument/Dimension ERROR dengan [◀][▶] Goto.

**SETTINGS** — Input/Output (MathI/MathO, MathI/DecimalO, LineI/LineO, LineI/DecimalO), Angle Unit, Number Format
(Fix 0–9, Sci 1–10, Norm 1/2), Engineer Symbol, Fraction Result, Complex Result, Decimal Mark, Digit Separator,
Contrast, getaran kekunci, Reset (Settings & Data, Variable Memory, Initialize All).

**VARIABLE** A–F, x, y, z (Recall/Store/Edit) · **FUNCTION** f(x), g(x) dengan Define (komposit, Circular ERROR) ·
**CATALOG** Func Analysis, Probability, Numeric Calc, Angle/Coord/Sexa, Hyperbolic/Trig, Engineer Symbol,
47 Sci Constants (CODATA 2018), Unit Conversions, + kategori khusus app · **TOOLS** Undo + item khusus app.

**App HOME**
| App | Fungsi |
|---|---|
| Calculate | Pengiraan penuh dengan semua fungsi di atas |
| Statistics | 1-Variable + 7 jenis regresi, editor data (Freq On/Off), keputusan statistik & regresi |
| Distribution | Normal PD/CD, Inverse Normal, Binomial PD/CD, Poisson PD/CD |
| Spreadsheet | Grid 5×45 (nilai/ungkapan), jumlah/purata lajur |
| Table | Jadual f(x)/g(x) dengan Table Range (maks 45/30 baris) |
| Equation | Persamaan serentak 2–4 anu, polinomial darjah 2–4 (min/maks, ekstremum setempat), Solver |
| Inequality | Ketaksamaan polinomial darjah 2–4 |
| Complex | Nombor kompleks a+bi / r∠θ, Arg, Conjg, ReP, ImP |
| Base-N | DEC/HEX/BIN/OCT 32-bit, and/or/xor/xnor/Not/Neg |
| Matrix / Vector | MatA–D, VctA–D: Det, Trn, Identity, Ref, Rref, songsang, hasil darab titik/silang, UnitV, Angle |
| Ratio | A:B = X:D dan A:B = C:X |
| Math Box | Simulasi Dice Roll dan Coin Toss |

**Belum disokong:** QR (hasil bahagi & baki), rujukan sel dalam Spreadsheet, pemboleh ubah statistik dalam CATALOG,
Number Line/Circle dalam Math Box, kod QR ClassWiz.

## Struktur
| Fail | Fungsi |
|---|---|
| `index.html` | Halaman app + meta iOS/Android |
| `css/style.css` | Badan, LCD dan kekunci gaya fx-991CW |
| `js/cw-math.js` | Enjin matematik: parser keutamaan CW, kompleks, matriks/vektor, kalkulus, statistik, taburan, persamaan, Base-N |
| `js/cw-format.js` | Format hasil: pecahan, surd, π, Norm/Fix/Sci, ENG, sexagesimal, faktor perdana, kompleks |
| `js/cw-editor.js` | Editor Natural Textbook (templat, kursor, INS, undo, lokasi ralat) |
| `js/cw-ui.js` | Kekunci, LCD, timbunan skrin, skrin generik (menu, borang, grid), simpanan, PWA |
| `js/cw-apps.js` | HOME, SETTINGS, VARIABLE, FUNCTION, CATALOG, TOOLS, FORMAT dan semua app |
| `manifest.webmanifest`, `sw.js` | PWA: ikon, mod standalone, cache luar talian |
| `tests/cw-math.test.js`, `tests/cw-editor.test.js` | Ujian unit: `node tests/cw-math.test.js` |
| `tests/harness.html` | Pratonton saiz telefon + main semula kekunci (`#7,frac,3,exe`) |

## Pembangunan
```bash
python -m http.server 8000      # kemudian buka http://localhost:8000
node tests/cw-math.test.js      # 94 ujian enjin
node tests/cw-editor.test.js    # 21 ujian editor
```
Setiap keluaran: naikkan `VERSION` dalam `sw.js` dan `APP_VERSION` dalam `js/cw-ui.js`.

Reka bentuk diilhamkan oleh Casio fx-991CW. Projek ini tiada kaitan dengan Casio Computer Co., Ltd.
