/*
 * challenges.js — deterministic puzzle generators for Crypto Dojo.
 *
 * Every track/level is a pure function of (seed) -> challenge object:
 *   { ciphertext, flag, brief, hint, explain }
 * The app persists a seed per level, so reloading keeps the same puzzle.
 */
(function (root) {
  'use strict';

  const C = root.Ciphers;

  // ---------- seeded RNG (mulberry32) ----------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function shuffle(r, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
  const reverse = (s) => s.split('').reverse().join('');

  // ---------- vocabulary ----------
  const WORDS = [
    'tiger', 'ninja', 'panda', 'cipher', 'koi', 'lotus', 'crane', 'ember', 'frost', 'onyx',
    'raven', 'sakura', 'storm', 'zen', 'bamboo', 'maple', 'tide', 'spark', 'ghost', 'orbit',
    'pixel', 'quartz', 'river', 'stone', 'vapor', 'winter', 'yuzu', 'zephyr', 'anchor', 'bishop',
    'cobalt', 'dynamo', 'falcon', 'glacier', 'harbor', 'island', 'jasper', 'kernel', 'lantern', 'mosaic',
    'nebula', 'opal', 'phoenix', 'quill', 'ripple', 'signal', 'tundra', 'umbra', 'voyage', 'whisper',
  ];
  const VIG_KEYS = ['SENSEI', 'KATANA', 'SHOGUN', 'SAKURA', 'TORII', 'RONIN', 'KITSUNE', 'TATAMI', 'BONSAI', 'KOI', 'ZEN', 'SUMI'];

  const LEVEL_POINTS = { 1: 10, 2: 20, 3: 30 };
  const TRACK_ORDER = ['base64', 'hex', 'caesar', 'atbash', 'morse', 'vigenere', 'layers'];

  // ---------- shared flag builder ----------
  function baseFlag(r) {
    const w1 = pick(r, WORDS);
    let w2 = pick(r, WORDS);
    if (w2 === w1) w2 = WORDS[(WORDS.indexOf(w1) + 7) % WORDS.length];
    const n = int(r, 10, 99);
    return {
      w1, w2, n,
      flag: `flag{${w1}_${w2}_${n}}`,
      words: `FLAG ${w1.toUpperCase()} ${w2.toUpperCase()} ${n}`,
    };
  }

  // ---------- tracks ----------
  const TRACKS = {
    base64: {
      id: 'base64', name: 'Base64', kanji: '符',
      tagline: 'Three bytes in, four characters out.',
      levels: {
        1: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toBase64(f.flag),
            flag: f.flag,
            brief: 'Our radar caught this transmission. Decode it.',
            hint: 'Base64 is encoding, not encryption. Paste it into Workbench → Base64.',
            explain: 'Base64 packs every 3 bytes into 4 characters, padding the end with "=". It hides nothing — any Base64 decoder reverses it instantly.',
          };
        },
        2: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toBase64(C.toBase64(f.flag)),
            flag: f.flag,
            brief: 'This one was wrapped twice before it left the dojo.',
            hint: 'Decode it once, then take the output and decode it again.',
            explain: 'Layered encodings are the same tool applied twice. Peel them from the outside in.',
          };
        },
        3: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toBase64(reverse(f.flag)),
            flag: f.flag,
            brief: 'Decode it — but what comes out will look wrong.',
            hint: 'One layer of Base64. The decoded text is backwards.',
            explain: 'You had to reverse the decoded string before submitting. Always read your output before assuming you are done.',
          };
        },
      },
    },

    hex: {
      id: 'hex', name: 'Hex', kanji: '六',
      tagline: 'Every byte, written in sixteen.',
      levels: {
        1: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toHex(f.flag),
            flag: f.flag,
            brief: 'The bytes were dumped as hexadecimal pairs.',
            hint: '66 6c 61 67 spells "flag". Use Workbench → Hex.',
            explain: 'Each pair of hex digits is one byte: 66 = 102 = "f", 6c = "l".',
          };
        },
        2: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toHex(f.flag).replace(/ /g, '').toUpperCase(),
            flag: f.flag,
            brief: 'No spaces this time. Just a wall of hex.',
            hint: 'Read it in pairs — 66 6C 61 67 … Workbench → Hex accepts it without spaces.',
            explain: 'Whitespace is for humans. The bytes are the same either way — the decoder just needs pairs of digits.',
          };
        },
        3: (r) => {
          const f = baseFlag(r);
          const k = int(r, 3, 12);
          return {
            ciphertext: C.toHex(C.caesarEncrypt(f.flag, k)),
            flag: f.flag,
            brief: 'Two layers: hex on the outside, a Caesar shift underneath.',
            hint: 'Hex-decode in the Workbench, then paste the result into the Caesar tool and scan the 25 shifts.',
            explain: `Hex wrapped a Caesar shift of ${k}. Decode hex first, then brute-force the shift.`,
          };
        },
      },
    },

    caesar: {
      id: 'caesar', name: 'Caesar', kanji: '帝',
      tagline: 'A shift of the alphabet, old as Rome.',
      levels: {
        1: (r) => {
          const f = baseFlag(r);
          const k = int(r, 1, 25);
          return {
            ciphertext: C.caesarEncrypt(f.flag, k),
            flag: f.flag,
            brief: `Every letter was shifted the same amount. The shift is ${k}.`,
            hint: `Shift each letter back by ${k} — or paste it into Workbench → Caesar and read the row for ${k}.`,
            explain: `The shift was ${k}. Braces, digits and underscores never move — only letters.`,
          };
        },
        2: (r) => {
          const f = baseFlag(r);
          const k = int(r, 1, 25);
          return {
            ciphertext: C.caesarEncrypt(f.flag, k),
            flag: f.flag,
            brief: 'The shift is unknown. Only 25 possibilities.',
            hint: 'Brute force: Workbench → Caesar prints all 25 shifts. Find the readable one.',
            explain: `The shift was ${k}. Brute force beats cleverness when the whole keyspace is 25.`,
          };
        },
        3: (r) => {
          const f = baseFlag(r);
          const k = int(r, 8, 16);
          return {
            ciphertext: C.caesarEncrypt(reverse(f.flag), k),
            flag: f.flag,
            brief: 'Shift unknown, and the message was flipped before shifting.',
            hint: 'Find the readable shift in the Workbench — then read the output backwards.',
            explain: `The plaintext was reversed, then shifted by ${k}. Undo in reverse order: unshift, then unflip.`,
          };
        },
      },
    },

    atbash: {
      id: 'atbash', name: 'Atbash', kanji: '鏡',
      tagline: 'The alphabet, seen in a mirror.',
      levels: {
        1: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.atbash(f.flag),
            flag: f.flag,
            brief: 'The oldest substitution: the alphabet reversed.',
            hint: 'Mirror the alphabet: a↔z, b↔y, c↔x. Workbench → Atbash does it.',
            explain: 'Atbash maps a→z, b→y, … z→a. It is its own inverse: applying it twice returns the original.',
          };
        },
        2: (r) => {
          const f = baseFlag(r);
          const k = int(r, 2, 24);
          return {
            ciphertext: C.caesarEncrypt(C.atbash(f.flag), k),
            flag: f.flag,
            brief: 'Two layers: a mirror, then a shift.',
            hint: 'Atbash-decode first in the Workbench, then brute-force the Caesar shift on the result.',
            explain: `Atbash followed by a Caesar shift of ${k}. Because Atbash is symmetric, atbash-decoding first turns the rest back into a plain Caesar puzzle.`,
          };
        },
        3: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.atbash(reverse(f.flag)),
            flag: f.flag,
            brief: 'Mirror the alphabet — and then read it backwards.',
            hint: 'Workbench → Atbash, then reverse the output.',
            explain: 'The flag was reversed before being mirrored. Undo one layer at a time.',
          };
        },
      },
    },

    morse: {
      id: 'morse', name: 'Morse', kanji: '音',
      tagline: 'Dots, dashes, and the gaps between them.',
      levels: {
        1: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toMorse(f.words),
            flag: f.flag,
            brief: 'Intercepted over an old wire. Words are split by "/".',
            hint: 'Decode it in Workbench → Morse. You will get "FLAG W1 W2 NN" — the answer is flag{w1_w2_nn} in lowercase.',
            explain: `Decoding gives "${f.words}" → flag{${f.w1}_${f.w2}_${f.n}}. Morse has no braces, so you rebuild the format yourself.`,
          };
        },
        2: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toMorse(f.words).replace(/ \/ /g, '   '),
            flag: f.flag,
            brief: 'No "/" separators this time — just wider gaps.',
            hint: 'A wide gap (3 spaces) separates words; a single space separates letters. Workbench → Morse handles both.',
            explain: `Three spaces mark word breaks. Decoding gives "${f.words}" → flag{${f.w1}_${f.w2}_${f.n}}.`,
          };
        },
        3: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toMorse(f.words).replace(/[.-]/g, (c) => (c === '.' ? '-' : '.')),
            flag: f.flag,
            brief: 'The signal came through inverted. Every dot is a dash.',
            hint: 'Flip dots and dashes, then decode. Workbench → Morse has a "swap" toggle.',
            explain: `With dots and dashes swapped back, it reads "${f.words}" → flag{${f.w1}_${f.w2}_${f.n}}.`,
          };
        },
      },
    },

    vigenere: {
      id: 'vigenere', name: 'Vigenère', kanji: '鍵',
      tagline: 'The unbreakable cipher, for three hundred years.',
      levels: {
        1: (r) => {
          const f = baseFlag(r);
          const key = pick(r, VIG_KEYS);
          return {
            ciphertext: C.vigenereEncrypt(f.flag, key),
            flag: f.flag,
            brief: `Encrypted with the Vigenère cipher. Key: ${key}.`,
            hint: `Paste it into Workbench → Vigenère and enter the key ${key}.`,
            explain: `Vigenère shifts each letter by a repeating keyword — here ${key}. ${key.length} different shifts, cycling.`,
          };
        },
        2: (r) => {
          const f = baseFlag(r);
          const key = pick(r, VIG_KEYS);
          const cands = shuffle(r, [key].concat(shuffle(r, VIG_KEYS.filter((k) => k !== key)).slice(0, 3)));
          return {
            ciphertext: C.vigenereEncrypt(f.flag, key),
            flag: f.flag,
            brief: `Vigenère with an unknown key. It is one of: ${cands.join(', ')}.`,
            hint: 'Try each candidate in Workbench → Vigenère. Only one produces readable text.',
            explain: `The key was ${key}. With a short candidate list, testing beats cryptanalysis.`,
          };
        },
        3: (r) => {
          const f = baseFlag(r);
          const key = pick(r, VIG_KEYS);
          const cands = shuffle(r, [key].concat(shuffle(r, VIG_KEYS.filter((k) => k !== key)).slice(0, 4)));
          return {
            ciphertext: C.vigenereEncrypt(reverse(f.flag), key),
            flag: f.flag,
            brief: `Vigenère, key unknown (one of: ${cands.join(', ')}), and the message was reversed before encryption.`,
            hint: 'Find the readable key in the Workbench, then reverse the output.',
            explain: `The key was ${key}, and the plaintext was reversed first. Two layers: undo the key, then undo the flip.`,
          };
        },
      },
    },

    layers: {
      id: 'layers', name: 'Layers', kanji: '重',
      tagline: 'Real flags hide behind more than one door.',
      levels: {
        1: (r) => {
          const f = baseFlag(r);
          return {
            ciphertext: C.toBase64(C.toHex(f.flag)),
            flag: f.flag,
            brief: 'Two layers. Work out what is on the outside.',
            hint: 'Outer layer: Base64. Inner layer: Hex. Decode Base64, then run the result through Hex.',
            explain: 'Base64 on the outside, hex on the inside. Peel from the outside in.',
          };
        },
        2: (r) => {
          const f = baseFlag(r);
          const k = int(r, 4, 15);
          return {
            ciphertext: C.toHex(C.caesarEncrypt(f.flag, k)),
            flag: f.flag,
            brief: 'Hex on the outside. Something shifted underneath.',
            hint: 'Hex-decode first, then scan Caesar shifts on the result.',
            explain: `Hex wrapped a Caesar shift of ${k}. Decode hex, then brute-force the shift.`,
          };
        },
        3: (r) => {
          const f = baseFlag(r);
          const k = int(r, 3, 20);
          return {
            ciphertext: C.toBase64(C.atbash(C.caesarEncrypt(f.flag, k))),
            flag: f.flag,
            brief: 'Three layers deep. Take your time.',
            hint: 'Peel Base64 first, then Atbash, then brute-force the Caesar shift.',
            explain: `Base64 → Atbash → Caesar (${k}). Because Atbash is symmetric, undoing it turns the last layer back into a plain shift.`,
          };
        },
      },
    },
  };

  function getChallenge(trackId, level, seed) {
    const t = TRACKS[trackId];
    if (!t) throw new Error('Unknown track: ' + trackId);
    const lv = Number(level);
    const gen = t.levels[lv];
    if (!gen) throw new Error('Unknown level: ' + level);
    const r = mulberry32((seed >>> 0) || 1);
    const out = gen(r);
    return {
      track: trackId,
      trackName: t.name,
      kanji: t.kanji,
      level: lv,
      points: LEVEL_POINTS[lv],
      ciphertext: out.ciphertext,
      flag: out.flag,
      brief: out.brief,
      hint: out.hint,
      explain: out.explain,
    };
  }

  root.Challenges = { TRACKS, TRACK_ORDER, LEVEL_POINTS, WORDS, VIG_KEYS, getChallenge };
})(typeof window !== 'undefined' ? window : globalThis);
