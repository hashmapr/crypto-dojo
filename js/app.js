/*
 * app.js — Crypto Dojo single-page app (hash router + views).
 * No framework, no build step. State lives in localStorage under KEY.
 */
(function () {
  'use strict';

  const C = window.Ciphers;
  const Ch = window.Challenges;
  const KEY = 'crypto-dojo-v1';
  const UNLOCK_NEED = 2; // solves at rank N to unlock rank N+1

  const view = document.getElementById('view');
  const toastEl = document.getElementById('toast');

  // ---------- state ----------
  function freshState() {
    const tracks = {};
    for (const id of Ch.TRACK_ORDER) {
      tracks[id] = { levels: { 1: { solved: 0, seed: 0 }, 2: { solved: 0, seed: 0 }, 3: { solved: 0, seed: 0 } } };
    }
    return { score: 0, solved: 0, streak: 0, bestStreak: 0, tracks };
  }

  function loadState() {
    const base = freshState();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return base;
      const s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return base;
      base.score = Math.max(0, Number(s.score) || 0);
      base.solved = Math.max(0, Number(s.solved) || 0);
      base.streak = Math.max(0, Number(s.streak) || 0);
      base.bestStreak = Math.max(0, Number(s.bestStreak) || 0);
      if (s.tracks && typeof s.tracks === 'object') {
        for (const id of Ch.TRACK_ORDER) {
          const t = s.tracks[id];
          if (!t || !t.levels) continue;
          for (const lv of [1, 2, 3]) {
            const x = t.levels[lv] || t.levels[String(lv)];
            if (!x) continue;
            const dst = base.tracks[id].levels[lv];
            dst.solved = Math.max(0, Number(x.solved) || 0);
            dst.seed = (Number(x.seed) || 0) >>> 0;
          }
        }
      }
      return base;
    } catch (e) {
      return base;
    }
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode etc. */ }
  }

  const ui = {
    lastSolved: null, // { track, level, flag, award, explain, streak }
    hints: new Set(), // "track:level:seed" keys whose hint was revealed
    workbench: { tool: 'base64', input: '', key: '', swap: false },
    toastTimer: 0,
  };

  // ---------- helpers ----------
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const randomSeed = () => {
    let s = 0;
    do { s = (Date.now() ^ Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0; } while (!s);
    return s;
  };
  const hintKey = (track, level, seed) => `${track}:${level}:${seed}`;
  const awardFor = (points, hinted) => (hinted ? Math.max(5, Math.floor(points / 2)) : points);

  function unlocked(id, level) {
    if (level <= 1) return true;
    return state.tracks[id].levels[level - 1].solved >= UNLOCK_NEED;
  }
  function defaultLevel(id) {
    for (let lv = 1; lv <= 3; lv++) {
      if (unlocked(id, lv) && state.tracks[id].levels[lv].solved === 0) return lv;
    }
    let best = 1;
    for (let lv = 1; lv <= 3; lv++) if (unlocked(id, lv)) best = lv;
    return best;
  }
  function totalSolved(id) {
    let n = 0;
    for (let lv = 1; lv <= 3; lv++) n += state.tracks[id].levels[lv].solved;
    return n;
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
  }
  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      done();
    } catch (e) {
      toast('Copy failed');
    }
  }
  function copyText(text, okMsg) {
    const done = () => toast(okMsg || 'Copied');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  // ---------- router ----------
  function parseRoute() {
    const h = location.hash.replace(/^#\/?/, '');
    const p = h.split('/').filter(Boolean);
    if (p[0] === 'workbench') return { name: 'workbench' };
    if (p[0] === 'dojo' && Ch.TRACKS[p[1]] && ['1', '2', '3'].indexOf(p[2]) !== -1) {
      return { name: 'dojo', track: p[1], level: p[2] };
    }
    return { name: 'home' };
  }

  function render() {
    const route = parseRoute();

    if (ui.lastSolved && (route.name !== 'dojo' || ui.lastSolved.track !== route.track || String(ui.lastSolved.level) !== route.level)) {
      ui.lastSolved = null;
    }

    $$('#tabbar .tab').forEach((el) => {
      const active = (el.dataset.tab === 'home' && route.name !== 'workbench') || (el.dataset.tab === 'workbench' && route.name === 'workbench');
      el.classList.toggle('active', active);
    });

    if (route.name === 'home') renderHome();
    else if (route.name === 'dojo') renderDojo(route.track, route.level);
    else renderWorkbench();

    window.scrollTo(0, 0);
  }

  // ---------- home ----------
  function renderHome() {
    const stats = `
      <section class="stats" aria-label="Your progress">
        <div class="stat"><span class="k">SCORE</span><span class="v">${state.score}</span></div>
        <div class="stat"><span class="k">STREAK</span><span class="v">${state.streak}<small>best ${state.bestStreak}</small></span></div>
        <div class="stat"><span class="k">SOLVED</span><span class="v">${state.solved}</span></div>
      </section>`;

    const cards = Ch.TRACK_ORDER.map((id) => {
      const t = Ch.TRACKS[id];
      const chips = [1, 2, 3].map((lv) => {
        const solved = state.tracks[id].levels[lv].solved;
        if (!unlocked(id, lv)) {
          return `<span class="chip locked" title="Solve ${UNLOCK_NEED} puzzles at Rank ${lv - 1} to unlock">🔒 Rank ${lv}</span>`;
        }
        return `<button class="chip ${solved > 0 ? 'done' : ''}" type="button" data-action="level" data-track="${id}" data-level="${lv}">Rank ${lv}${solved ? ` <span class="chip-n">×${solved}</span>` : ''}</button>`;
      }).join('');

      return `
      <article class="track" data-track="${id}" tabindex="0" role="button" aria-label="${esc(t.name)} dojo">
        <div class="seal" aria-hidden="true">${t.kanji}</div>
        <div class="track-info">
          <div class="track-row">
            <h3>${esc(t.name)}</h3>
            <span class="track-progress">${totalSolved(id) ? totalSolved(id) + ' solved' : 'not started'}</span>
          </div>
          <p class="track-tag">${esc(t.tagline)}</p>
          <div class="chips">${chips}</div>
        </div>
      </article>`;
    }).join('');

    view.innerHTML = `
      <section class="hero">
        <p class="kicker">TRAINING GROUNDS</p>
        <h1>Pick a cipher.<br><em>Break it open.</em></h1>
        <p class="lede">Seven dojos, three ranks each. Every puzzle is generated fresh in your browser — flags, hints and all. Progress is saved on this device.</p>
      </section>
      ${stats}
      <section class="tracks">${cards}</section>`;
  }

  // ---------- dojo ----------
  function renderDojo(trackId, levelStr) {
    const t = Ch.TRACKS[trackId];
    const level = Number(levelStr);
    const st = state.tracks[trackId].levels[level];

    const tabs = [1, 2, 3].map((lv) => {
      const solved = state.tracks[trackId].levels[lv].solved;
      const n = solved ? `<span class="ltab-n">×${solved}</span>` : '';
      if (!unlocked(trackId, lv)) {
        return `<span class="ltab locked" aria-disabled="true">🔒 ${lv}</span>`;
      }
      return `<a class="ltab ${lv === level ? 'active' : ''}" href="#/dojo/${trackId}/${lv}">Rank ${lv}${n}</a>`;
    }).join('');

    const head = `
      <div class="dojo-top">
        <a class="back" href="#/">← ALL DOJOS</a>
        <div class="dojo-title">
          <span class="seal sm" aria-hidden="true">${t.kanji}</span>
          <h2>${esc(t.name)}</h2>
        </div>
        <div class="ltabs" role="navigation" aria-label="Ranks">${tabs}</div>
      </div>`;

    // Locked rank
    if (!unlocked(trackId, level)) {
      view.innerHTML = head + `
        <div class="card locked-card">
          <div class="lock-seal" aria-hidden="true">鎖</div>
          <h2>Rank ${level} is sealed</h2>
          <p>Solve ${UNLOCK_NEED} puzzles at Rank ${level - 1} to open this rank.</p>
          <a class="btn primary" href="#/dojo/${trackId}/${level - 1}">Go to Rank ${level - 1}</a>
        </div>`;
      return;
    }

    // Success screen
    const ls = ui.lastSolved;
    if (ls && ls.track === trackId && ls.level === level) {
      view.innerHTML = head + `
        <div class="card solved-card">
          <div class="solved-kicker">SOLVED</div>
          <div class="solved-row">
            <span class="solved-pts">+${ls.award}</span>
            <span class="solved-streak">streak ×${ls.streak}</span>
          </div>
          <div class="flag-line"><code>${esc(ls.flag)}</code></div>
          <p class="explain">${esc(ls.explain)}</p>
          <div class="btn-row">
            <button class="btn primary" type="button" data-action="next">Next puzzle</button>
            <a class="btn ghost" href="#/">All dojos</a>
          </div>
        </div>`;
      return;
    }

    // Fresh puzzle
    if (!st.seed) {
      st.seed = randomSeed();
      saveState();
    }
    const seed = st.seed >>> 0;
    const ch = Ch.getChallenge(trackId, level, seed);
    const hinted = ui.hints.has(hintKey(trackId, level, seed));
    const award = awardFor(ch.points, hinted);

    view.innerHTML = head + `
      <div class="card cipher-card">
        <div class="cipher-head">
          <span class="mono-label">INTERCEPTED TRANSMISSION</span>
          <button class="chip-btn" type="button" data-action="copy" data-copy="${esc(ch.ciphertext)}">COPY</button>
        </div>
        <pre class="cipher" id="cipherText">${esc(ch.ciphertext)}</pre>
        <p class="brief">${esc(ch.brief)}</p>
        <div class="hint-zone" id="hintZone">
          ${hinted
            ? `<div class="hint-box"><span class="hint-label">HINT</span><span>${esc(ch.hint)}</span></div>`
            : `<button class="btn small ghost" type="button" data-action="hint">Reveal hint · −50% pts</button>`}
        </div>
        <form class="answer" id="answerForm" autocomplete="off">
          <input class="answer-input" id="answerInput" type="text" name="answer" placeholder="flag{...}" spellcheck="false" autocapitalize="off" autocorrect="off" aria-label="Your answer" />
          <button class="btn primary" type="submit">Submit</button>
        </form>
        <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
        <div class="puzzle-foot" id="puzzleFoot">Rank ${level} · ${award} pts${hinted ? ' (hint used)' : ''} · solved here ×${st.solved}</div>
      </div>`;
  }

  // ---------- workbench ----------
  const WB_TOOLS = [
    { id: 'base64', name: 'Base64', desc: 'Decodes Base64 — tolerates whitespace, URL-safe characters and missing padding.' },
    { id: 'hex', name: 'Hex', desc: 'Decodes hex bytes to text. Case and spaces are ignored; digits are read in pairs.' },
    { id: 'caesar', name: 'Caesar', desc: 'Shows the text decoded with every shift from 1 to 25. Find the readable row.' },
    { id: 'atbash', name: 'Atbash', desc: 'Mirrors the alphabet (a↔z). It is its own inverse.' },
    { id: 'morse', name: 'Morse', desc: 'Decodes Morse. "/" or 2+ spaces separate words; a single space separates letters.' },
    { id: 'vigenere', name: 'Vigenère', desc: 'Decodes Vigenère with the key you supply. Non-letters pass through untouched.' },
  ];

  function wbExtraHtml() {
    const wb = ui.workbench;
    if (wb.tool === 'vigenere') {
      return `<label class="field-label" for="wbKey">KEY</label>
        <input id="wbKey" class="wb-key" type="text" value="${esc(wb.key)}" placeholder="Key, e.g. KATANA" spellcheck="false" autocapitalize="characters" autocorrect="off" />`;
    }
    if (wb.tool === 'morse') {
      return `<label class="check"><input type="checkbox" id="wbSwap" ${wb.swap ? 'checked' : ''} /> Swap dots ⇄ dashes before decoding</label>`;
    }
    return '';
  }

  function renderWorkbench() {
    const wb = ui.workbench;
    const tool = WB_TOOLS.find((x) => x.id === wb.tool) || WB_TOOLS[0];

    view.innerHTML = `
      <section class="wb">
        <p class="kicker">WORKBENCH</p>
        <h2>Decode anything.</h2>
        <p class="lede">Scratchpad tools — everything runs in your browser, nothing leaves the page.</p>
        <div class="wb-tools" role="group" aria-label="Tools">
          ${WB_TOOLS.map((x) => `<button class="wb-tool ${x.id === wb.tool ? 'active' : ''}" type="button" data-action="wb-tool" data-tool="${x.id}">${x.name}</button>`).join('')}
        </div>
        <p class="wb-desc">${esc(tool.desc)}</p>
        <label class="field-label" for="wbInput">INPUT</label>
        <textarea id="wbInput" class="wb-input" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="Paste the ciphertext here…">${esc(wb.input)}</textarea>
        <div id="wbExtra">${wbExtraHtml()}</div>
        <div class="wb-out-head">
          <span class="field-label">OUTPUT</span>
          <button class="chip-btn" type="button" data-action="wb-copy">COPY</button>
        </div>
        <pre id="wbOut" class="wb-out placeholder"></pre>
      </section>`;

    computeWorkbench();
  }

  function computeWorkbench() {
    const out = $('#wbOut');
    if (!out) return;
    const wb = ui.workbench;
    const input = wb.input;

    if (!input.trim()) {
      out.textContent = 'Output appears here…';
      out.classList.add('placeholder');
      return;
    }

    let text = '';
    try {
      if (wb.tool === 'base64') {
        text = C.fromBase64(input);
      } else if (wb.tool === 'hex') {
        text = C.fromHex(input);
      } else if (wb.tool === 'caesar') {
        const lines = [];
        for (let k = 1; k <= 25; k++) lines.push(`${String(k).padStart(2, ' ')}  ${C.caesarDecrypt(input, k)}`);
        text = lines.join('\n');
      } else if (wb.tool === 'atbash') {
        text = C.atbash(input);
      } else if (wb.tool === 'morse') {
        let code = input;
        if (wb.swap) code = code.replace(/[.-]/g, (c) => (c === '.' ? '-' : '.'));
        text = C.fromMorse(code);
      } else if (wb.tool === 'vigenere') {
        if (!wb.key.trim()) {
          out.textContent = 'Enter the key above to decode.';
          out.classList.add('placeholder');
          return;
        }
        text = C.vigenereDecrypt(input, wb.key);
      }
    } catch (err) {
      out.classList.remove('placeholder');
      out.textContent = '⚠ ' + (err && err.message ? err.message : 'Could not decode that.');
      return;
    }
    out.classList.remove('placeholder');
    out.textContent = text;
  }

  // ---------- events ----------
  function revealHint() {
    const route = parseRoute();
    if (route.name !== 'dojo') return;
    const level = Number(route.level);
    const st = state.tracks[route.track].levels[level];
    const seed = st.seed >>> 0;
    if (!seed) return;
    ui.hints.add(hintKey(route.track, level, seed));
    const ch = Ch.getChallenge(route.track, level, seed);
    const zone = $('#hintZone');
    if (zone) zone.innerHTML = `<div class="hint-box"><span class="hint-label">HINT</span><span>${esc(ch.hint)}</span></div>`;
    const foot = $('#puzzleFoot');
    if (foot) foot.textContent = `Rank ${level} · ${awardFor(ch.points, true)} pts (hint used) · solved here ×${st.solved}`;
  }

  function showFeedback(text, kind) {
    const fb = $('#feedback');
    if (!fb) return;
    fb.textContent = text;
    fb.className = 'feedback' + (kind ? ' ' + kind : '');
  }

  function onSubmit(e) {
    if (!e.target || e.target.id !== 'answerForm') return;
    e.preventDefault();
    const route = parseRoute();
    if (route.name !== 'dojo') return;
    const input = $('#answerInput');
    const val = (input && input.value ? input.value : '').trim().toLowerCase();
    if (!val) {
      showFeedback('Type the flag first — it looks like flag{...}.', 'err');
      return;
    }
    const trackId = route.track;
    const level = Number(route.level);
    const st = state.tracks[trackId].levels[level];
    const seed = st.seed >>> 0;
    const ch = Ch.getChallenge(trackId, level, seed);
    const hinted = ui.hints.has(hintKey(trackId, level, seed));

    if (val === ch.flag.toLowerCase()) {
      const award = awardFor(ch.points, hinted);
      state.score += award;
      state.solved += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      st.solved += 1;
      ui.lastSolved = {
        track: trackId, level, flag: ch.flag, award,
        explain: ch.explain, streak: state.streak,
      };
      st.seed = randomSeed();
      saveState();
      render();
    } else {
      const hadStreak = state.streak > 0;
      state.streak = 0;
      saveState();
      showFeedback(
        hadStreak
          ? 'Not quite — streak reset. Check spelling, braces and the number.'
          : 'Not quite. Check spelling, braces and the number.',
        'err'
      );
      const card = $('.cipher-card');
      if (card) {
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      }
      if (input) { input.focus(); }
    }
  }

  function onClick(e) {
    const actEl = e.target.closest ? e.target.closest('[data-action]') : null;
    if (actEl) {
      const action = actEl.dataset.action;
      if (action === 'level') {
        location.hash = `#/dojo/${actEl.dataset.track}/${actEl.dataset.level}`;
        return;
      }
      if (action === 'copy') {
        copyText(actEl.dataset.copy || '', 'Ciphertext copied');
        return;
      }
      if (action === 'hint') {
        revealHint();
        return;
      }
      if (action === 'next') {
        ui.lastSolved = null;
        render();
        return;
      }
      if (action === 'wb-tool') {
        ui.workbench.tool = actEl.dataset.tool;
        render();
        return;
      }
      if (action === 'wb-copy') {
        const out = $('#wbOut');
        const text = out ? out.textContent : '';
        copyText(text || '', 'Output copied');
        return;
      }
    }

    const track = e.target.closest ? e.target.closest('.track') : null;
    if (track && track.dataset.track) {
      location.hash = `#/dojo/${track.dataset.track}/${defaultLevel(track.dataset.track)}`;
    }
  }

  function onInput(e) {
    const t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'wbInput') {
      ui.workbench.input = t.value;
      computeWorkbench();
    } else if (t.id === 'wbKey') {
      ui.workbench.key = t.value;
      computeWorkbench();
    } else if (t.id === 'wbSwap') {
      ui.workbench.swap = !!t.checked;
      computeWorkbench();
    }
  }

  // ---------- init ----------
  view.addEventListener('click', onClick);
  view.addEventListener('submit', onSubmit);
  view.addEventListener('input', onInput);
  view.addEventListener('change', onInput);
  window.addEventListener('hashchange', render);

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target;
    if (!target || !target.closest) return;
    if (target.closest('button, a, input, textarea, select')) return;
    const track = target.closest('.track');
    if (!track || !track.dataset.track) return;
    e.preventDefault();
    location.hash = `#/dojo/${track.dataset.track}/${defaultLevel(track.dataset.track)}`;
  });

  render();

  // Small hook for automated checks (harmless in production)
  window.__dojo = {
    getState: () => state,
    current: () => {
      const r = parseRoute();
      if (r.name !== 'dojo') return null;
      const st = state.tracks[r.track].levels[Number(r.level)];
      return Ch.getChallenge(r.track, Number(r.level), st.seed >>> 0);
    },
    reset: () => { state = freshState(); ui.lastSolved = null; ui.hints.clear(); saveState(); render(); },
  };
})();
