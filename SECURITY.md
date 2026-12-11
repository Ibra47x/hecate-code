# Security notes

Hecate Code is a research prototype and an art medium. **It is not audited cryptography.** Please read this before putting anything sensitive in a code.

## What the keyed layer is

The message (the "shells") is Reed–Solomon coded, then XOR-whitened with a keystream: SHA-256 in counter mode over the string `"<N>|<passphrase>"`, where `N` is the public stack number.

* **`N` is visible to anyone who can read the picture.** The first door of the code is open by design.
* Without a passphrase the keystream depends only on the public `N`, so an *unlocked* code is **obfuscation, not secrecy**: anyone with the software can read it.
* With a passphrase the secrecy of the message rests entirely on the passphrase. There is **no key-stretching** (no PBKDF2/scrypt/Argon2) and one SHA-256 per block, so a weak passphrase can be guessed offline very quickly from a photo of the code. Use a long random passphrase if you rely on it at all.
* There is no authenticated encryption. Reed–Solomon plus CRC16 detect accidental damage; they do not stop deliberate tampering.
* Multi-layer codes hide the *existence* of other layers only as far as the whitening hides it; capacity and layout are public.
* Do not use Hecate Code for passwords, keys, payment data or anything whose disclosure would hurt.

## The apps

* The vault is stored in the browser's `localStorage` on your device, **unencrypted**, including passphrases you saved with an item.
* Scanning, creating and decoding run locally; the app makes no network requests for your messages. Check `app/web/` yourself: it is small and readable.
* Builds on the Releases page are unsigned.

## Reporting a vulnerability

Please open a GitHub issue for ordinary bugs. For a problem that you think should not be public yet, use GitHub's private vulnerability reporting on this repository (Security tab → "Report a vulnerability"). We will answer as time allows; this is a volunteer project.
