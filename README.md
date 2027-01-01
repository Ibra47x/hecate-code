![Hecate Code](docs/banner.png)

# Hecate Code

**A machine-readable image where the geometry *is* the data.**
A stack of cubes, seen along its diagonal, is a tiling of a hexagon by rhombi. Which stack it is carries the information — and the very same number is the key that unlocks a second, hidden message drawn in vesica-piscis lenses on the cube faces.

![One message woven into four different piles, each morphing into the next](docs/gifs/morph-many-piles.gif)
*The same message, four different piles. Every shape is a different number.*

![three palettes](examples/stack_sheet.png)

| | |
|---|---|
| **What it is** | an open data-art code with a 3D, metamorphosing viewer; a research prototype and an art medium |
| **What it is not** | a QR replacement. QR is smaller, faster and natively supported by every phone. See [COMPARISON.md](COMPARISON.md) |
| **Licence** | MIT ([LICENSE](LICENSE)); bundled libraries in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) |
| **What is new, and what is not** | [NOVELTY.md](NOVELTY.md) |
| **What is proved, tested, observed** | [CLAIMS.md](CLAIMS.md), [formal/](formal/) |
| **What changed** | [CHANGELOG.md](CHANGELOG.md) |

## Quick start

**[Open the live web demo](https://hecatecode.pages.dev/)** — create, scan and explore Hecate Codes directly in your browser; no installation required. The code and vault stay on your device (see [SECURITY.md](SECURITY.md)); camera access requires permission, and 3D rendering needs a WebGL-capable browser.

You need Node 18 or newer. Nothing to install for the web app: three.js and OpenCV.js are vendored.

```bash
git clone https://github.com/Ibra47x/hecate-code.git
cd hecate-code
node app/web/serve.mjs        # then open http://localhost:8123/web/
```

Type a message, press **Weave the code**, and the pile in the middle is your message. Press **Center & scan** and point a second phone at the screen, or download the PNG and scan it on the **Scan** tab. The app works offline once it has loaded.

For the Python tool (encode and decode from the command line), see [I write code](#pick-your-way-in) below.

## Pick your way in

<details open>
<summary><b>I just want to use it</b></summary>

1. Open the web app (`node app/web/serve.mjs`, then <http://localhost:8123/web/>), or install the Windows or Android build from the Releases page.
2. **Create**: type a message or a link, pick a palette, press *Weave the code*. Download SVG or PNG.
3. **Weave a set**: the same message in many different piles (pyramid, staircase, terraces, random, mirror-symmetric). Save them all to the **Vault**, name them, reorder them, then **Metamorphose through all** and watch one pile flow into the next. Style, order, transition time and hold time are adjustable, and there is always a Stop button.

   ![Spiral, rise and dissolve morphs between three piles](docs/gifs/morph-styles.gif)

4. **Center & scan**: puts the live 3D model into an exact, centred, scannable pose. Point another phone at it.
5. **Scan**: choose or take a photo of a Hecate Code; the 3D pile rebuilds itself, symbols and all, and the message appears. Locked codes ask for their passphrase.

   ![Scanning a printed code: the 3D pile builds itself back up and the message appears](docs/gifs/scan-rebuild.gif)

Tips: keep the whole outer ring in the photo, hold the phone flat-on, and use good light. Hecate Codes need to be physically larger than QR codes at the same read distance (about 5–6× the linear size in our simulated-camera model).
</details>

<details>
<summary><b>I make art</b></summary>

* Colour and decoration carry **no data**. The decoder only trusts brightness ordering, so palettes (`pearl`, `night`, `plum` ship), ornament and flower-of-life / Metatron overlays can change freely without touching decodability.
* Every code is exported as clean **SVG** (and PNG). The lenses, rings and rim are plain vector geometry.
* The 3D viewer is built on three.js: iridescent cube faces, symbols that travel with the cubes, a flower-of-life floor that ripples on every metamorphosis, seven animation styles (ripple, wave, rise, fall, spiral, scatter, dissolve-and-rebuild).
* **Hecate** is the keeper of crossroads, thresholds and keys, and that is the structure: a picture with two doors. Anyone can read the stack; the shells open only with the key. The vesica piscis and the flower of life are among the most widely shared symbols across traditions, and the Rosetta rim spells the picture's own number so it can be checked by eye. We make **no claim** that the code carries or measures any energy; what is claimed is mathematics, and it is labelled in [CLAIMS.md](CLAIMS.md). Meaning is yours to bring.
</details>

<details>
<summary><b>I am a mathematician or scientist</b></summary>

* A stack of unit cubes in an n×n×n box is a **plane partition**; seen isometrically it is a **lozenge tiling** of the hexagon. We number every stack exactly with an enumerative (rank/unrank) code, a bijection with `0 … M(n)−1`, where `M(n)` is MacMahon's product.
* Capacity of the geometry layer is `log2 M(n)` bits: 40.4 at n=6, 55.1 at n=7, 72.1 at n=8, converging to **0.3774 bits per lozenge**, the maximum-entropy bound for lozenge tilings (checked numerically to n=128; consistent with Cohn–Larsen–Propp).
* Reading a noisy photo is a **minimum-cost perfect matching** (Hungarian algorithm); on a noise-free image the zero-cost assignment is the true tiling.
* Three nested-ring "eyes" with 1, 2, 3 rings give the anchor triple a trivial dihedral stabiliser (certified with Z3), so rotation, mirror and perspective are unambiguous.
* **Lean 4 proofs (core library only, no Mathlib)** in [formal/StackCode.lean](formal/StackCode.lean), including, for every n: rank/unrank are inverse bijections on any tree; the codec's tree has exactly one leaf per plane partition; and the picture of the top faces determines the stack. What is *not* proved (tiling coverage, MacMahon's closed formula, equality of the Python/JS table with the Lean model) is listed as open in [formal/README.md](formal/README.md).
* Every number in the repo is reproduced by a script: `python tests/run_all.py`. Claims are tagged proved / exhaustively verified / statistically tested / observed.
</details>

<details>
<summary><b>I write code</b></summary>

```bash
pip install -r requirements.txt
python src/stackcode.py encode "https://example.org" -o code --style pearl --n 7 --seed 1234 --passphrase lotus
python src/stackcode.py decode code.png --passphrase lotus
python tests/run_all.py                 # reproduce every number in CLAIMS.md
pytest -q tests/test_core.py            # fast checks
lean formal/StackCode.lean              # machine-check the Lean proofs (Lean 4.36)

node app/web/serve.mjs                  # web app at http://localhost:8123/web/  (Node 18 or newer)
node app/test/core.test.mjs             # JS core vs Python reference vectors
node app/test/layers.test.mjs           # multi-layer checks
```
Python API: `stackcode.build(payload, N=None, n=7, passphrase='')`, `stackcode.style(code, 'pearl'|'night'|'plum')`, `stackcode.decode_image(img, passphrase='')`, `stackcode.named_stack(n, 'pyramid'|'steps'|'terraces')`.
The JS core (`app/core`) is bit-identical to the Python reference on shared vectors and is used by the web app, the Windows/Linux/macOS (Electron) shell and the Android WebView shell. The browser decoder runs on OpenCV.js.
</details>

## A look around

<table>
<tr>
<td width="50%"><img src="docs/screenshots/create-two-layers.png" alt="Create screen: a message, a passphrase and a hidden second layer, with the 3D pile they make"></td>
<td width="50%"><img src="docs/screenshots/create-printed-code.png" alt="The printed code next to the 3D pile it was drawn from"></td>
</tr>
<tr>
<td><b>Two messages, one picture.</b> The first message opens with <code>lotus</code>, the hidden second layer with <code>moon</code>. A wrong passphrase still shows the pile, never the other layer.</td>
<td><b>The print is the pile.</b> The flat code is the same 3D stack seen along its diagonal, with the eyes, beacons and gold Rosetta rim around it. Download it as SVG or PNG.</td>
</tr>
<tr>
<td><img src="docs/screenshots/vault-metamorphosis.png" alt="Vault with six saved piles, mid-way through a spiral morph"></td>
<td><img src="docs/screenshots/center-and-scan.png" alt="Center and scan: the live 3D model turned into an exact, scannable pose"></td>
</tr>
<tr>
<td><b>Vault and metamorphosis.</b> Six piles of the same message, saved on this device, mid-way through a spiral morph. Rename, reorder, then play them as a loop.</td>
<td><b>Center &amp; scan.</b> The live 3D model glides into the exact pose the decoder expects, so a second phone can read it straight off the screen.</td>
</tr>
<tr>
<td><img src="docs/screenshots/scan-result.png" alt="Scan result: code found, its number, the message, and the rebuilt pile"></td>
<td>
<img src="docs/screenshots/phone-create.png" alt="The create screen on a phone" width="48%">
<img src="docs/screenshots/phone-scan.png" alt="The scan screen on a phone" width="48%">
</td>
</tr>
<tr>
<td><b>Scan.</b> A photo of a printed code reads back its number and message (about 1.5 s in our browser tests), and the pile rebuilds itself in 3D.</td>
<td><b>On a phone.</b> The same app, laid out for a narrow screen. Add it to the home screen and it runs offline.</td>
</tr>
</table>

## How it works

1. **Tier 0, the geometry.** The pile is drawn as a lozenge tiling. Its number `N` is public: anyone with a camera can read it. A **Rosetta rim** of 72 ticks (73 at n=8) spells `N` in binary a second time, which rescues smudged tilings.
2. **Tier 1, the shells.** Each lens carries up to three nested "shells" (rings). Your message is Reed–Solomon-protected, then whitened with a SHA-256 keystream derived from `N` (plus an optional passphrase), and written into those shells. A wrong passphrase still reveals the stack, but the shells stay noise.
3. **Layers.** One code can hold up to four independent layers with their own passphrases; a wrong passphrase does not reveal that other layers exist (capacity is divided between layers).
4. **Anchors.** Three beacons and three eyes with 1, 2 and 3 rings fix orientation under rotation, mirroring and perspective.

Capacity per layer at n=7: 45 bytes with one layer, 18 with two, 9 with three, 4 with four. The format is specified in [SPEC.md](SPEC.md).

## Platforms

| target | status |
|---|---|
| Web app | works in desktop and mobile browsers; create, weave sets, vault, metamorphosis tour, 3D, centre-and-scan, scan from a photo or camera |
| Windows (Electron 45) | built by CI for release tags or by hand, and its CI build passed on Dec 17, 2026; unsigned. The 0.1.0 build (Electron 33) was launched by the author; the Electron 45 build has not been launched by hand yet |
| Android | debug APK builds and runs on an Android 14 emulator; unsigned for distribution |
| Linux / macOS | build from source with `app/desktop` (`npm ci && npm run pack:linux` or `pack:mac`); CI builds both for release tags. **Not run by the author on those systems**; treat as unverified until you confirm |

## Honest limits

* Capacity per area is **lower than QR**; phones do not scan Hecate Codes natively, so this repo's decoder runs in the app or in Python.
* The minimum readable size is large: in simulation about 675 px across for n=7 (n=6: 600 px, n=5: 525 px), and the three-ring anchor eye is the limiting feature.
* Extreme tilt (about 45° and beyond), heavy occlusion at n=7 and very small captures fail.
* The keystream gives obfuscation and keying, **not audited cryptography** (see [SECURITY.md](SECURITY.md)). The number `N` is visible to everybody; security of the shells rests on the passphrase.
* Robustness figures come from simulated camera distortions. Details: [COMPARISON.md](COMPARISON.md).
* The desktop shell turns off Electron's `webSecurity` so the app can load its own files from disk. It opens only the bundled app files, the app contains no links, and decoded messages are shown as plain text.

## Testing

| what | command | where it runs |
|---|---|---|
| Python core: counting, rank/unrank, encode/decode round trips | `python -m pytest tests/test_core.py -q` | CI |
| JS core matches the Python reference bit for bit | `node app/test/core.test.mjs` | CI |
| Shells, layout and multi-layer codes | `node app/test/shells.test.mjs && node app/test/layout.test.mjs && node app/test/layers.test.mjs` | CI |
| Lean proofs, with no `sorry` or `native_decide` | `lean formal/StackCode.lean` (Lean 4.36) | CI |
| Desktop builds for Windows, Linux and macOS | `cd app/desktop && npm ci && npm run pack:win` (or `pack:linux`, `pack:mac`; Node 22.12 or newer) | CI, for release tags or by hand |
| JS-made codes decoded by Python | `node app/test/render.mjs out/`, render the SVGs to PNG, then `python app/test/e2e_js_to_python.py out/` | by hand |
| JS decoder on simulated photos (rotation, tilt, blur, smudge, mirror) | `python app/test/dump_gray.py gray/ out/`, then `node app/test/decoder.test.mjs gray/` | by hand |
| Every number in [CLAIMS.md](CLAIMS.md) | `python tests/run_all.py` | by hand, slow |

Please run these locally before you push: CI runs only the rows marked CI, and only when the files they cover change.

The decoder test reads 8 of 9 images. The ninth, blur 1.5 at 1100×820, fails in the Python reference as well, as [CLAIMS.md](CLAIMS.md) records.

## Repository map

| path | what |
|---|---|
| `src/cubestack.py` | counting, rank/unrank bijection, isometric picture ↔ stack |
| `src/stackcode.py` | the Stack Code: encoder, renderer, camera-style decoder |
| `src/vesica.py`, `vesica2.py`, `hexcode.py` | earlier fixed-tiling experiments and shared primitives |
| `formal/StackCode.lean` | Lean 4 proofs |
| `app/core` | JS codec, renderer, camera decoder |
| `app/web`, `app/desktop`, `app/android` | web app, Electron shell, Android WebView shell |
| `tests/`, `app/test/` | proof harnesses, photo-distortion stress tests, JS checks |
| `docs/` | README pictures: banner, screenshots, GIFs |
| `CLAIMS.md`, `COMPARISON.md`, `PRIOR_ART.md`, `NOVELTY.md`, `SPEC.md`, `ROADMAP.md` | the written record |

## Contributing

Bug reports, test images from different devices, decoder improvements, new palettes and proofs are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). If you use Hecate Code in research or art, please cite it ([CITATION.cff](CITATION.cff)).

Please report security problems privately, as [SECURITY.md](SECURITY.md) describes. Everyone taking part agrees to the [code of conduct](CODE_OF_CONDUCT.md).

## Licence

MIT, see [LICENSE](LICENSE). Bundled libraries keep their own licences: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
