'use strict';
const REPO = 'MrBruhhhhhh/phone-chat';
const $ = i => document.getElementById(i), enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
// The key stays after the # in the link: browsers never send that part to any server.
let raw = (/#k=([\w-]{43})/.exec(location.hash) || [])[1] || store.get('pc-key'); if (raw) { store.set('pc-key', raw); if (!location.hash) history.replaceState(null, '', '#k=' + raw); }
let box, topic, where = store.get('pc-url'), skew = 0, S = { chat: null, off: null, sig: '', from: 0, busy: false, chats: [] }, pend = [], pics = [], run = 0, abort, group;

async function keys() {
  const k = await crypto.subtle.importKey('raw', un64(raw.replace(/-/g, '+').replace(/_/g, '/') + '='), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), sub = async n => new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(n)));
  box = await crypto.subtle.importKey('raw', await sub('box'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  topic = 'pc' + [...await sub('topic')].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}
const seal = async (o, aad) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, box, enc.encode(JSON.stringify(o)))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return b64(u); };
const unseal = async (s, aad) => { const u = un64(s); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: enc.encode(aad) }, box, u.subarray(12)))); };
const okUrl = u => /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(u);
async function find() {   // the PC leaves its newest address, encrypted, in two places
  const grab = async (u, o) => { const r = await fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(12000), ...o }); return r.ok ? r.text() : ''; }; let best = null;
  const take = async s => { try { const w = await unseal(s.trim(), 'where'); if (okUrl(w.url) && (!best || w.t > best.t)) best = w; } catch {} };
  try { for (const l of (await grab('https://ntfy.sh/' + topic + '/json?poll=1&since=12h')).split('\n')) if (l) { const m = JSON.parse(l); if (m.event === 'message') await take(m.message); } } catch {}
  if (!best || best.url === where) try { await take(await grab('https://api.github.com/repos/' + REPO + '/contents/where.txt?ref=where', { headers: { accept: 'application/vnd.github.raw' } })); } catch {}
  if (best) { where = best.url; store.set('pc-url', where); } return best;
}
async function call(op, args, signal, ms = 40000) {
  if (!where) await find(); if (!where) throw Error('no address');
  for (let n = 0; n < 2; n++) {
    const id = crypto.randomUUID(), c = new AbortController(), t = setTimeout(() => c.abort(), ms), stop = () => c.abort(); signal?.addEventListener('abort', stop);
    try {
      const r = await fetch(where + '/', { method: 'POST', body: await seal({ id, t: Date.now() + skew, op, args, ua: navigator.userAgent }, 'ask'), signal: c.signal, cache: 'no-store' }); if (!r.ok) throw Error('http ' + r.status);
      const a = await unseal(await r.text(), 'answer:' + id); if (!a.clock) return a; skew = a.now - Date.now();
    } finally { clearTimeout(t); signal?.removeEventListener('abort', stop); }
  }
  throw Error('clock');
}

// ---- drawing: text only ever goes in as text, never as HTML
function inline(p, s) {
  const re = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|\[([^\]\n]+)\]\(([^)\s]+)\)|(https:\/\/[^\s<>)"']+)/g; let i = 0, m;
  while ((m = re.exec(s))) { p.append(s.slice(i, m.index)); if (m[1]) p.append(el('code', '', m[1].slice(1, -1))); else if (m[2]) { const b = el('b'); inline(b, m[2].slice(2, -2)); p.append(b); } else { const u = m[4] || m[5]; if (/^https:\/\//.test(u)) { const a = el('a', '', m[3] || u); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a); } else p.append(m[3]); } i = re.lastIndex; }
  p.append(s.slice(i));
}
function md(text) {
  const d = el('div', 'ai'), L = text.split('\n'); let para = [], listEl;
  const flush = () => { if (para.length) { const p = el('p'); inline(p, para.join('\n')); d.append(p); para = []; } };
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m;
    if (/^\s*```/.test(l)) { flush(); listEl = null; const c = []; while (++i < L.length && !/^\s*```/.test(L[i])) c.push(L[i]); const p = el('pre'); p.append(el('code', '', c.join('\n'))); d.append(p); }
    else if (/^\s*\|.*\|\s*$/.test(l)) { flush(); listEl = null; const c = [l]; while (/^\s*\|/.test(L[i + 1] || '')) c.push(L[++i]); d.append(el('pre', '', c.filter(x => !/^[\s|:-]+$/.test(x)).join('\n'))); }
    else if ((m = /^#{1,6}\s+(.*)/.exec(l))) { flush(); listEl = null; const h = el('h3'); inline(h, m[1]); d.append(h); }
    else if ((m = /^\s*([-*•]|\d+[.)])\s+(.*)/.exec(l))) { flush(); const o = /\d/.test(m[1]); if (!listEl || (listEl.tagName === 'OL') !== o) { listEl = el(o ? 'ol' : 'ul'); if (o) listEl.start = parseInt(m[1]); d.append(listEl); } const li = el('li'); inline(li, m[2]); listEl.append(li); }
    else if (!l.trim()) { flush(); if (!/^\s*([-*•]|\d+[.)])\s/.test(L[i + 1] || '')) listEl = null; }
    else if (listEl && /^\s+/.test(l)) { listEl.lastChild.append(' '); inline(listEl.lastChild, l.trim()); }
    else { listEl = null; para.push(l); }
  }
  flush(); return d;
}
const flat = s => s.replace(/\s+/g, ' ').trim().slice(0, 3000);
function draw(items, into) {
  let g = into === $('msgs') ? group : null;
  for (const x of items) {
    if (into === $('msgs')) S.ask = x.k === 'ask' && x.one ? { choices: x.options, labels: x.options.map((o, i) => o + (x.more?.[i] ? '\n' + x.more[i] : '')), words: [x.text] } : null;   // a plain question shows its buttons at once
    if (x.k === 'act') { if (!g) { g = el('details'); g.append(el('summary')); g.n = 0; into.append(g); } g.append(el('div', '', x.text)); g.firstChild.textContent = ++g.n === 1 ? x.text.slice(0, 70) : g.n + ' steps · ' + x.text.slice(0, 50); continue; }
    g = null;
    if (x.k === 'me') { { const p = pend.find(p => p.mid === x.mid) || (into === $('msgs') && !x.mid && pend.find(p => p.chat === S.chat && p.text && flat(x.text).startsWith(flat(p.text)))); if (p) { p.node.remove(); p.sub.remove(); pend = pend.filter(q => q !== p); saveP(); } } into.append(el('div', 'me', x.text)); }
    else if (x.k === 'ai') into.append(md(x.text));
    else if (x.k === 'note') { const d = el('details'); d.append(el('summary', '', 'Message from ' + x.from), el('div', '', x.text)); into.append(d); }
    else if (x.k === 'ask') { const d = el('div', 'ask'); d.append(el('b', '', x.text)); for (const o of x.options) d.append(el('div', '', '• ' + o)); into.append(d); }
  }
  if (into === $('msgs')) group = g;
}
const log = $('log'), near = () => log.scrollHeight - log.scrollTop - log.clientHeight < 140, bottom = () => { log.scrollTop = log.scrollHeight; };
log.addEventListener('scroll', () => { $('down').hidden = near(); }, { passive: true }); $('down').onclick = bottom;
const say = (t, c) => { $('state').textContent = t; $('state').className = c || ''; };
const saveP = () => store.set('pc-pend', JSON.stringify(pend.map(({ mid, chat, text }) => ({ mid, chat, text }))));
function showP(p) { p.node = el('div', 'me', p.text + (p.n ? (p.text ? '\n' : '') + `[${p.n} picture${p.n > 1 ? 's' : ''}]` : '')); p.sub = el('div', 'sub', p.state || 'Sending…'); $('msgs').append(p.node, p.sub); group = null; }
function header() {
  const c = S.chats.find(c => c.id === S.chat); if (!c) return; $('title').textContent = c.title;
  say(S.busy ? 'Connected · working' : 'Connected · ready', 'ok'); $('busy').hidden = !S.busy;
}
function choices(a) {   // the buttons the chat waits on, as the app shows them
  if (S.ask) a = S.ask;
  const box = $('ask'), key = JSON.stringify([a.choices, a.words]); if (box.key === key) return; box.key = key; box.textContent = ''; box.hidden = !a.choices?.length; document.body.classList.toggle('asking', !box.hidden); if (box.hidden) return;
  for (const w of (a.words || []).slice(-4)) box.append(el('p', '', w));
  for (const [i, n] of a.choices.entries()) { const [main, more] = (a.labels?.[i] || n).split('\n'), b = el('button'), t = el('span', '', main); b.append(t); if (more) b.append(el('small', '', more)); b.onclick = async () => { for (const x of box.querySelectorAll('button')) x.disabled = true; t.textContent = main + ' …'; let r; try { r = await call('press', { chat: S.chat, name: n }, null, 90000); } catch { r = { error: 'No answer from the PC. Check the chat before trying again.' }; } box.key = ''; if (r.error) { box.append(el('p', '', r.error)); for (const x of box.querySelectorAll('button')) x.disabled = false; t.textContent = main; } else { S.ask = null; choices(r); } }; box.append(b); }
}
$('stop').onclick = async () => { const b = $('stop'); b.disabled = true; b.textContent = 'Stopping…'; try { await call('press', { chat: S.chat, name: 'Stop' }, null, 90000); } catch {} b.disabled = false; b.textContent = 'Stop'; };
function fresh() { run++; abort?.abort(); S = { ...S, chat: 'new', off: null, sig: '', busy: false, ask: null }; $('msgs').textContent = ''; group = null; choices({}); $('older').hidden = true; $('busy').hidden = true; $('sheet').hidden = true; $('title').textContent = 'New chat'; say('Starts in the folder the app used last'); T.focus(); }
async function loop() {
  if (S.chat === 'new') return;
  const me = ++run; abort?.abort(); let fails = 0;
  while (me === run) {
    abort = new AbortController();
    try {
      const a = await call('poll', { chat: S.chat, off: S.off, sig: S.sig, busy: S.busy, see: !document.hidden && !S.ask, pend: pend.map(p => p.mid) }, abort.signal); if (me !== run) return; fails = 0;
      const stick = near() || a.fresh; S.chats = a.chats || []; S.sig = a.sig;
      if (a.fresh) { $('msgs').textContent = ''; group = null; S.chat = a.chat; S.from = a.from; $('older').hidden = !a.from; }
      S.off = a.off; if (a.busy != null) S.busy = a.busy; draw(a.items || [], $('msgs'));
      if (a.fresh) for (const p of pend.filter(p => p.chat === S.chat)) showP(p);
      for (const m of a.took || []) { const p = pend.find(p => p.mid === m); if (p?.sub) { p.state = 'Delivered'; p.sub.textContent = p.state; } }
      choices(a); header(); if (stick) bottom();
    } catch (e) {
      if (me !== run) return; fails++; if (fails > 1) say(navigator.onLine === false ? 'Your phone is offline' : 'Can’t reach the PC, trying again…', 'bad');
      try { await find(); } catch {} await new Promise(r => setTimeout(r, Math.min(1000 * fails, 8000)));
    }
  }
}
function open(id) { S = { ...S, chat: id, off: null, sig: '', from: 0, busy: false, ask: null }; choices({}); store.set('pc-chat', id); $('msgs').textContent = ''; group = null; $('sheet').hidden = true; say('Opening…'); loop(); }
$('older').onclick = async () => { const b = $('older'); b.disabled = true; try { const a = await call('older', { chat: S.chat, from: S.from }), f = el('div'), h = log.scrollHeight; f.style.display = 'contents'; draw(a.items, f); $('msgs').prepend(f); S.from = a.from; b.hidden = !a.from; log.scrollTop += log.scrollHeight - h; } catch {} b.disabled = false; };
$('pick').onclick = () => {
  const box = $('chats'); box.textContent = ''; const sec = (t, f) => { const l = S.chats.filter(f); if (!l.length) return; box.append(el('h4', '', t)); for (const c of l) { const b = el('button', c.id === S.chat ? 'on' : '', c.title); b.append(el('small', '', ago(c.last))); b.onclick = () => open(c.id); box.append(b); } };
  const n = el('button', 'new', '+ New chat'); n.onclick = fresh; box.append(n);
  sec('Pinned', c => c.group === 2); sec('Opened lately', c => c.group === 1); sec('Other chats', c => !c.group); $('sheet').hidden = false;
};
const ago = t => { const m = Math.round((Date.now() + skew - t) / 6e4); return m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago'; };
$('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').hidden = true; };
const T = $('text'), fit = () => { T.style.height = 'auto'; T.style.height = T.scrollHeight + 2 + 'px'; $('send').disabled = !T.value.trim() && !pics.length; }; T.oninput = () => { fit(); store.set('pc-draft', T.value); };
async function begin(p) {   // a new chat is sent once: trying again could start two
  p.sub.textContent = 'Starting the chat, about 15 seconds…'; let a; try { a = await call('start', { text: p.text, mid: p.mid, pics: p.pics }, null, 120000); } catch { a = { error: 'No answer from the PC. Look in the chat list before trying again.' }; }
  pend = pend.filter(q => q !== p); saveP(); if (a.error) { p.sub.className = 'sub bad'; p.sub.textContent = a.error; T.value = T.value || p.text; fit(); } else if (a.chat) open(a.chat); else { p.sub.textContent = 'Started. It shows in the chat list shortly.'; loop(); }
}
async function push(p) {
  for (let n = 0; ; n++) try { const a = await call('send', { chat: p.chat, mid: p.mid, text: p.text, pics: p.pics }, null, 120000); if (a.error) { p.state = a.error; p.sub.className = 'sub bad'; pend = pend.filter(q => q !== p); saveP(); } else { p.state = a.late ? 'On the PC. The app could not take it now; it goes in when the chat next runs' : 'Delivered'; p.pics = null; if (a.live) S.busy = true, $('busy').hidden = false; } p.sub.textContent = p.state; return; }
  catch { p.sub.textContent = 'Not sent yet, trying again…'; try { await find(); } catch {} await new Promise(r => setTimeout(r, Math.min(2000 * (n + 1), 10000))); }
}
$('send').onclick = () => { const text = T.value.trim(); if ((!text && !pics.length) || !S.chat) return; const p = { mid: crypto.randomUUID(), chat: S.chat, text, pics: pics.map(x => x.data), n: pics.length }; pend.push(p); saveP(); showP(p); bottom(); T.value = ''; store.set('pc-draft', ''); pics = []; $('pics').textContent = ''; fit(); p.chat === 'new' ? begin(p) : push(p); };
T.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('send').click(); });
$('file').onchange = async e => { for (const f of [...e.target.files].slice(0, 4 - pics.length)) try { const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = el('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); const u = c.toDataURL('image/jpeg', .85); pics.push({ data: u.split(',')[1] }); const i = el('img'); i.src = u; i.alt = 'Picture to send'; $('pics').append(i); } catch {} e.target.value = ''; fit(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && box) loop(); else if (document.hidden) { run++; abort?.abort(); } }); addEventListener('online', () => box && loop());
(async () => {
  if (!raw) { say('This link is missing its key. Scan the code on the PC again.', 'bad'); return; }
  T.value = store.get('pc-draft') || ''; fit(); await keys(); try { pend = JSON.parse(store.get('pc-pend') || '[]'); } catch {}
  for (const p of pend) p.state = 'Delivered'; const last = store.get('pc-chat'); if (last) S.chat = last; loop();
})();
