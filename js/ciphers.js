/*
 * ciphers.js — pure encode / decode primitives for Crypto Dojo.
 * No DOM access, no dependencies: loaded by the app and by tests.html.
 */
(function (root) {
  'use strict';

  // ---------- Caesar ----------
  function caesarShift(text, shift) {
    shift = ((shift % 26) + 26) % 26;
    return text.replace(/[a-z]/gi, (c) => {
      const base = c >= 'a' && c <= 'z' ? 97 : 65;
      return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26) + base);
    });
  }
  const caesarEncrypt = (text, shift) => caesarShift(text, shift);
  const caesarDecrypt = (text, shift) => caesarShift(text, -shift);

  // ---------- Atbash (alphabet mirror) ----------
  function atbash(text) {
    return text.replace(/[a-z]/gi, (c) => {
      const base = c >= 'a' && c <= 'z' ? 97 : 65;
      return String.fromCharCode(base + 25 - (c.charCodeAt(0) - base));
    });
  }

  // ---------- Vigenere ----------
  function vigenere(text, key, decrypt) {
    const k = String(key || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (!k) return text;
    let ki = 0;
    return text.replace(/[a-z]/gi, (c) => {
      const shift = k.charCodeAt(ki % k.length) - 65;
      ki++;
      const upper = c <= 'Z';
      const base = upper ? 65 : 97;
      const off = decrypt ? -shift : shift;
      return String.fromCharCode(((((c.charCodeAt(0) - base + off) % 26) + 26) % 26) + base);
    });
  }
  const vigenereEncrypt = (text, key) => vigenere(text, key, false);
  const vigenereDecrypt = (text, key) => vigenere(text, key, true);

  // ---------- Hex ----------
  function toHex(text) {
    const bytes = new TextEncoder().encode(text);
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      if (i) out += ' ';
      out += bytes[i].toString(16).padStart(2, '0');
    }
    return out;
  }
  function fromHex(hex) {
    const clean = String(hex).replace(/[^0-9a-fA-F]/g, '');
    if (clean.length % 2 !== 0) throw new Error('Hex needs pairs of digits (two per character).');
    let out = '';
    for (let i = 0; i < clean.length; i += 2) {
      out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16));
    }
    return out;
  }

  // ---------- Base64 ----------
  function toBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function fromBase64(b64) {
    let s = String(b64).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (s.length % 4 === 1) throw new Error('Not valid Base64.');
    while (s.length % 4) s += '=';
    let bin;
    try {
      bin = atob(s);
    } catch (e) {
      throw new Error('Not valid Base64.');
    }
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  // ---------- Morse ----------
  const MORSE = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
    K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
    U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
    0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  };
  const MORSE_REV = {};
  for (const key of Object.keys(MORSE)) MORSE_REV[MORSE[key]] = key;

  function toMorse(text) {
    return String(text).toUpperCase().split(/\s+/).filter(Boolean)
      .map((word) => word.split('').map((ch) => MORSE[ch] || '').filter(Boolean).join(' '))
      .join(' / ');
  }
  function fromMorse(code) {
    // Accepts "/" word separators, or two-or-more spaces between words.
    const norm = String(code).trim().replace(/\s{2,}/g, ' / ');
    return norm.split('/')
      .map((w) => w.trim())
      .filter((w) => w.length)
      .map((w) => w.split(/\s+/).map((sym) => MORSE_REV[sym] || '?').join(''))
      .join(' ');
  }

  root.Ciphers = {
    caesarEncrypt, caesarDecrypt, atbash,
    vigenereEncrypt, vigenereDecrypt,
    toHex, fromHex, toBase64, fromBase64,
    toMorse, fromMorse,
  };
})(typeof window !== 'undefined' ? window : globalThis);
