# Hecate Code 0.1.0

**Hecate Code** is a visual code whose data is *which* stack of cubes you see. A cube stack, viewed isometrically, is a lozenge tiling of a hexagon (a plane partition). We number every possible stack exactly, so the picture *is* the number `N`. The same `N` then seeds the key of a second, hidden layer drawn as vesica-piscis lenses, so one image carries an open geometry layer and a locked message layer. Colour and ornament carry no data, so they are free for art.

## Downloads (attach to the release)
| file | what | notes |
|---|---|---|
| `HecateCode-win32-x64.zip` | Windows desktop app | unsigned; SmartScreen will warn. SHA-256 in CLAIMS.md |
| `HecateCode-debug.apk` | Android app | debug-signed; enable "install unknown apps" |
| source | web app, Python reference codec, JS core, Lean proofs | `node app/web/serve.mjs` runs the web app |

Linux and macOS: build from source with the CI workflow; not run by the author, treat as unverified.

## Try it
1. Open the app, type a message, optionally a passphrase, choose **Weave the code**.
2. **Weave a set** makes the same message in many different piles; **Vault** keeps and names them; the metamorphosis tour morphs between them.
3. **Center & scan** shows the exact pose a scanner reads. **Scan** reads a code from an image or camera.

## What is new, narrowly
Using the plane-partition / tiling correspondence itself as a camera-readable data channel, and using that number as the key of a second layer. What is *not* new, including the closest relative (TLcube), is spelled out in [NOVELTY.md](NOVELTY.md).

## Honest limits
Less dense and bigger than QR; not a QR replacement; the keyed layer is obfuscation, not audited cryptography; some proofs are open (see formal/README.md).

## For researchers
Cite via `CITATION.cff`. Claims are tagged proved / tested / observed in [CLAIMS.md](CLAIMS.md). Counter-examples, scan reports and prior-art pointers are very welcome.
