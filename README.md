# Crypto Dojo 暗号道場

A tiny CTF trainer that runs entirely in the browser. Seven cipher dojos, three ranks each, and a fresh puzzle generated on every solve — flags, hints and explanations included. Progress is saved in `localStorage`.

**Play:** https://hashmapr.github.io/crypto-dojo/

## Tracks

| Dojo | Rank 1 | Rank 2 | Rank 3 |
|---|---|---|---|
| Base64 | single encode | double encode | encode + reverse |
| Hex | spaced bytes | no spaces, uppercase | hex over a Caesar shift |
| Caesar | shift given | shift unknown (brute force) | reversed before shifting |
| Atbash | straight mirror | Atbash + Caesar | mirror + reverse |
| Morse | `/` word gaps | wide-gap words | dots and dashes swapped |
| Vigenère | key given | key hidden among 4 candidates | hidden key + reversed plaintext |
| Layers | Base64 over Hex | Hex over Caesar | Base64 → Atbash → Caesar |

Every flag has the form `flag{word_word_NN}`. Each dojo unlocks Rank 2 after 2 solves at Rank 1, and Rank 3 after 2 solves at Rank 2.

## Features

- **Deterministic puzzle generator** — puzzles are derived from a stored per-rank seed, so a reload keeps the same puzzle and "Next puzzle" just picks a new seed.
- **Workbench** — built-in decoder tools (Base64, Hex, all 25 Caesar shifts, Atbash, Morse with a dot/dash swap, Vigenère) so every puzzle is solvable on a phone with no terminal.
- **Scoring** — Rank 1/2/3 award 10/20/30 points; revealing a hint halves the award. Wrong answers reset the streak.
- **No build step, no dependencies** — plain HTML/CSS/JS, hash routing, safe to host on any static host.

## Files

```
index.html        app shell (topbar, view, tab bar, toast)
css/style.css     all styling
js/ciphers.js     pure cipher primitives (also loaded by tests.html)
js/challenges.js  seeded generators for 7 tracks × 3 ranks
js/app.js         hash router, views, state, events
tests.html        browser test runner (open it directly)
```

## Tests

Open `tests.html` in a browser. It checks the cipher primitives against known vectors and round-trips, sweeps all 7 × 3 × 40 generated challenges for validity, and proves each generator is solvable using only the tools the Workbench provides.

## Run locally

Just open `index.html` — it works from `file://` as well as over HTTP.
