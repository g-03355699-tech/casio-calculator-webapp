# fx-Web Calculator (gaya Casio ClassWiz)

Kalkulator saintifik web yang boleh **dipasang ke skrin utama iOS dan Android** dan dibuka seperti app native:
skrin penuh tanpa bar pelayar, ikon sendiri, dan **berfungsi luar talian** (PWA).

**Buka / pasang:** https://g-03355699-tech.github.io/casio-calculator-webapp/

| Pecahan | Edit + SHIFT | Saintifik | Ralat |
|---|---|---|---|
| ![](docs/screenshot-fraction.png) | ![](docs/screenshot-editing.png) | ![](docs/screenshot-sci.png) | ![](docs/screenshot-error.png) |

## Cara pasang di telefon
- **Android (Chrome):** buka pautan di atas → tekan butang **Pasang** di bahagian atas app, atau menu ⋮ → *Install app / Tambah ke skrin utama*.
- **iPhone/iPad (Safari):** buka pautan → butang **Kongsi** ⬆︎ → **Tambah ke Skrin Utama**.

## Ciri
- Paparan LCD dua baris: ungkapan + jawapan, kursor ◀ ▶, DEL/INS, AC.
- SHIFT (label kuning) seperti Casio: x!, ³√, x³, ʸ√x, 10ˣ, eˣ, Abs, e, sin⁻¹/cos⁻¹/tan⁻¹, Ran#, M−, MC, nPr, ≈.
- Fungsi: sin/cos/tan, log, ln, √, xʸ, x², x⁻¹, %, nCr, π, ×10ˣ, Ans, pendaraban tersirat (2π, 3(4)).
- Mod sudut DEG/RAD/GRA, jawapan pecahan automatik (S⇔D), notasi ENG.
- Memori M+/M−/MR/MC, sejarah 50 pengiraan (disimpan dalam peranti).
- Math ERROR / Syntax ERROR, tutup kurungan automatik di hujung.
- Getaran kekunci (Android), papan kekunci fizikal (desktop), sokongan notch/safe-area iPhone.

## Struktur
| Fail | Fungsi |
|---|---|
| `index.html` | Halaman app + meta iOS/Android |
| `css/style.css` | Reka bentuk kalkulator |
| `js/engine.js` | Enjin matematik (parser sendiri, tanpa `eval`) + format paparan |
| `js/app.js` | Kekunci, kursor, SHIFT, memori, sejarah, pemasangan PWA |
| `manifest.webmanifest`, `sw.js` | PWA: ikon, mod standalone, cache luar talian |
| `icons/` | Ikon app (iOS, Android, maskable) |
| `tests/engine.test.js` | Ujian enjin: `node tests/engine.test.js` |
| `tests/harness.html` | Pratonton saiz telefon + main semula kekunci (pembangunan) |

## Pembangunan
```bash
python -m http.server 8000      # kemudian buka http://localhost:8000
node tests/engine.test.js       # ujian enjin matematik
```
Setiap kali mengemas kini app, naikkan `VERSION` dalam `sw.js` (dan `APP_VERSION` dalam `js/app.js`)
supaya telefon yang telah memasang app menerima versi baharu.

Reka bentuk diilhamkan oleh Casio ClassWiz. Projek ini tiada kaitan dengan Casio Computer Co., Ltd.
