# Contributing

Thank you for looking. Hecate Code is small, so a few rules go a long way.

## Ground rules

* **Be honest in the ledger.** Every claim in `CLAIMS.md` is tagged proved / exhaustively verified / statistically tested / observed. New claims need the tag and a script that reproduces the number. Please do not write "first" or "novel" without evidence; if you know of prior art, add it to `PRIOR_ART.md`.
* **Python and JS must agree.** `src/` is the reference; `app/core` must give bit-identical results on the shared vectors (`node app/test/core.test.mjs`).
* **Colour carries no data.** Any decoder change must keep palettes and decoration free.
* Keep the proofs honest: no `sorry`, no `native_decide`, no new axioms in `formal/`.

## Useful contributions

* Test images: photos of Hecate Codes shown on screens or made by you in your own way, with device, distance and light noted. Failure cases are as valuable as passes.
* Decoder improvements (smaller minimum size, faster eye finding, better blur tolerance).
* New palettes and renderers; accessibility and translation of the app.
* Lean proofs: see the open challenges in `formal/README.md` (tiling coverage, DP-table equality, MacMahon's formula).
* Checking the Linux and macOS desktop builds, which the author has not run.

## Before you open a pull request

```bash
pip install -r requirements.txt pytest
python -m pytest tests/test_core.py -q
node app/test/core.test.mjs && node app/test/shells.test.mjs && node app/test/layout.test.mjs && node app/test/layers.test.mjs
lean formal/StackCode.lean        # only if you touched formal/
```

By contributing you agree that your contribution is licensed under the MIT licence of this repository.

## Conduct

Be kind and specific. Criticise code and claims, not people. Harassment is not tolerated; maintainers may remove comments and block accounts.
