(() => {
const M = window.META, C = window.CONFIG, N = C.names, main = document.getElementById('main');
const fmt = n => n.toLocaleString('en-US');
const h = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
};
const dayDate = d => new Date(d + 'T12:00:00Z');
const nice = (d, o) => dayDate(d).toLocaleDateString('en-GB', { timeZone: 'UTC', ...(o || { day: 'numeric', month: 'long', year: 'numeric' }) });
const monthName = k => nice(k + '-15', { month: 'long', year: 'numeric' });
const clock = m => new Date(m * 6e4).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });

const days = Object.keys(M.days).sort(), perMonth = {};
for (const d of days) perMonth[d.slice(0, 7)] = (perMonth[d.slice(0, 7)] || 0) + M.days[d];
const monthKeys = Object.keys(perMonth).sort();

// ---- month files, loaded only when needed ----
const store = {}, waiting = {};
window.addMonth = (k, rows) => { store[k] = rows; };
const load = k => store[k] ? Promise.resolve(store[k]) : waiting[k] = waiting[k] || new Promise((ok, no) => {
  if (window.openMonth) return window.openMonth(k).then(rows => ok(store[k] = rows), () => { delete waiting[k]; no(new Error('Could not open ' + monthName(k))); });
  const s = h('script', { src: `data/${k}.js` });
  s.onload = () => ok(store[k]);
  s.onerror = () => { delete waiting[k]; s.remove(); no(new Error('Could not open ' + monthName(k))); };
  document.head.append(s);
});
const parts = id => { const [k, i] = id.split(':'); return [k, +i]; };
const dayOf = (k, r) => `${k}-${String(r[1]).padStart(2, '0')}`;

// ---- favorites ----
let favs;
try { favs = new Set(JSON.parse(localStorage.getItem('our-favorites')) || window.SAVED_FAVORITES || []); }
catch { favs = new Set(window.SAVED_FAVORITES || []); }
const toast = t => { const e = document.getElementById('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); };
const star = (id, after) => {
  const b = h('button', { class: 'star', type: 'button', 'aria-label': 'Favorite', 'aria-pressed': String(favs.has(id)), onclick: () => {
    favs.has(id) ? favs.delete(id) : favs.add(id);
    b.setAttribute('aria-pressed', String(favs.has(id))); b.textContent = favs.has(id) ? '♥' : '♡';
    let ok = true; try { localStorage.setItem('our-favorites', JSON.stringify([...favs])); } catch { ok = false; }
    toast(!ok ? 'This browser could not save it. Use “Save favorites file”.' : favs.has(id) ? 'Added to favorites' : 'Removed from favorites');
    if (after) after();
  } }, favs.has(id) ? '♥' : '♡');
  return b;
};

// ---- string lights: one bulb per month ----
const g = (tag, props, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; };
function lights() {
  const cw = innerWidth, W = cw < 700 ? 390 : cw < 1200 ? 1100 : 1700, small = W < 640, rows = W > 1200 ? 2 : small ? 4 : 3, per = Math.ceil(monthKeys.length / rows), gap = small ? 46 : W > 1200 ? 84 : 58, sag = small ? 20 : W > 1200 ? 60 : 38;
  const max = Math.max(...Object.values(perMonth)), svg = g('svg', { viewBox: `0 0 ${W} ${gap * rows + sag + 14}`, class: 'lights', 'aria-hidden': 'true' });
  for (let s = 0; s < rows; s++) {
    const top = 8 + s * gap, y = t => top + sag * 4 * t * (1 - t);
    svg.append(g('path', { d: `M0 ${top} Q${W / 2} ${top + sag * 2} ${W} ${top}`, class: 'wire' }));
    monthKeys.slice(s * per, s * per + per).forEach((k, i) => {
      const t = (i + .5) / per, x = t * W, on = .12 + .88 * Math.sqrt(perMonth[k] / max), b = small ? 5 : W > 1200 ? 8.5 : 6.5, cy = y(t) + b + 5;
      const title = g('title', {}); title.textContent = `${monthName(k)}: ${fmt(perMonth[k])} messages`;
      svg.append(g('a', { href: '#chat/' + days.find(d => d.startsWith(k)), tabindex: '-1', class: 'bulb', style: `--on:${on.toFixed(2)};--wait:${(i * 7 + s * 3) % 11 * -.6}s` }, title,
        g('circle', { cx: x, cy, r: b * 3, class: 'glow' }), g('rect', { x: x - 1.5, y: y(t), width: 3, height: 5, class: 'cap' }), g('ellipse', { cx: x, cy, rx: b * .8, ry: b, class: 'glass' })));
    });
  }
  return svg;
}
function memory() {
  if (!M.loved.length) return null;
  const box = h('a', { class: 'note' }), again = h('button', { class: 'btn', type: 'button', onclick: () => pick() }, 'Another one');
  const pick = async () => {
    try {
      let id, k, r; // skip very short messages and empty attachments
      for (let n = 0; n < 40; n++) { let i; id = M.loved[Math.floor(Math.random() * M.loved.length)]; [k, i] = parts(id); r = (await load(k))[i]; if (r[4].length >= 16 && !/sent an attachment/.test(r[4])) break; }
      box.href = `#chat/${dayOf(k, r)}/${id}`; box.replaceChildren(h('q', {}, r[4]), h('small', {}, `${N[r[0]]}, ${nice(dayOf(k, r))}  ${r[6]}`)); }
    catch { box.textContent = 'This memory could not be opened.'; }
  };
  pick();
  return h('section', { class: 'memory' }, h('div', {}, h('h2', {}, 'A little memory'), h('p', { class: 'soft' }, 'A message one of you reacted to.'), again), box);
}

// ---- story ----
function monthBars(keys) {
  const max = Math.max(...keys.map(k => perMonth[k] || 0), 1);
  return h('div', { class: 'bars', style: `max-width:${Math.max(keys.length * 4, 14)}rem` }, h('div', { class: 'months' }, keys.map(k => perMonth[k]
    ? h('a', { href: '#chat/' + days.find(d => d.startsWith(k)), title: `${monthName(k)}: ${fmt(perMonth[k])} messages`, 'aria-label': `${monthName(k)}, ${fmt(perMonth[k])} messages` }, h('i', { style: `height:${perMonth[k] / max * 100}%` }))
    : h('a', {}))), h('div', { class: 'ends' }, h('span', {}, monthName(keys[0])), keys.length > 1 && h('span', {}, monthName(keys.at(-1)))));
}
function story() {
  const now = new Date(), since = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.parse(days[0])) / 864e5);
  main.append(h('section', { class: 'hero' }, lights(), h('h1', {}, C.title),
    h('p', {}, `${fmt(M.total)} messages on ${fmt(days.length)} days, and ${fmt(since)} days since the first “${M.milestones[0].text}”.`),
    h('small', {}, 'One light for each month. The brighter it glows, the more we talked.')), memory() || '');
  const list = h('div', { class: 'chapters' }); main.append(list);
  for (const c of C.chapters) {
    const ds = days.filter(d => d.slice(0, 7) >= c.from && d.slice(0, 7) <= c.to); if (!ds.length) continue;
    const ms = M.milestones.filter(m => m.day.slice(0, 7) >= c.from && m.day.slice(0, 7) <= c.to);
    list.append(h('section', { class: 'chapter' },
      h('div', {}, h('h2', {}, c.title),
        h('div', { class: 'soft' }, `${fmt(ds.reduce((n, d) => n + M.days[d], 0))} messages on ${fmt(ds.length)} days`),
        c.note && h('p', {}, c.note), h('a', { class: 'btn', href: '#chat/' + ds[0] }, 'Read from here')),
      h('div', {}, monthBars(monthKeys.filter(k => k >= c.from && k <= c.to)),
        h('ul', { class: 'ml' }, ms.map(m => h('li', {}, h('a', { href: `#chat/${m.day}/${m.id}` },
          h('span', { class: 'soft' }, nice(m.day, { day: 'numeric', month: 'short', year: 'numeric' })),
          h('span', {}, m.label, m.text.trim() && (/^(Busiest|Longest)/.test(m.label) ? h('span', { class: 'soft' }, ' · ' + m.text) : h('q', {}, m.text))))))))));
  }
}

// ---- chat ----
const safeLink = u => /^https?:\/\//i.test(u || '');
function callText(r) {
  const secs = +r[5] || 0, who = r[4].startsWith('You') ? N[0] : r[4].includes('ended') ? '' : N[1];
  const len = secs >= 3600 ? `${Math.floor(secs / 3600)} h ${Math.round(secs % 3600 / 60)} min` : secs >= 60 ? `${Math.round(secs / 60)} min` : secs ? `${secs} sec` : '';
  return (who ? who + r[4].slice(r[4].indexOf(' ')) : r[4]) + (len ? ` · ${len}` : '');
}
function message(k, i, r, target) {
  const id = k + ':' + i, cls = id === target ? ' target' : '';
  if (r[3] === 'c') return h('div', { class: 'sys' + cls, id }, callText(r) + ' · ' + clock(r[2]));
  if (r[3] === 'n') return h('div', { class: 'sys' + cls, id }, (r[4].startsWith('Message') ? '' : N[r[0]] + ': ') + r[4]);
  return h('div', { class: 'msg' + (r[0] ? '' : ' me') + cls, id },
    h('div', { class: 'bub' + (r[3] === 'm' && !r[5] ? ' media' : ''), title: clock(r[2]) }, r[4],
      safeLink(r[5]) ? h('a', { href: r[5], target: '_blank', rel: 'noopener noreferrer' }, 'Open link') : r[5] ? h('span', { class: 're' }, `\n[${r[5]}]`) : null),
    r[6] && h('span', { class: 're' }, r[6]), star(id));
}
async function chat(day, target, live) {
  if (!M.days[day]) day = days.at(-1);
  const k = day.slice(0, 7), rows = await load(k); if (!live()) return;
  const go = d => { location.hash = '#chat/' + d; };
  const sel = h('select', { 'aria-label': 'Month', onchange: e => go(days.find(d => d.startsWith(e.target.value))) });
  for (const y of [...new Set(monthKeys.map(m => m.slice(0, 4)))].reverse())
    sel.append(h('optgroup', { label: y }, monthKeys.filter(m => m.startsWith(y)).reverse().map(m => h('option', { value: m, selected: m === k }, `${monthName(m)} (${fmt(perMonth[m])})`))));
  const cal = h('div', { class: 'cal' }, 'MTWTFSS'.split('').map(x => h('span', { 'aria-hidden': 'true' }, x)));
  const lead = (dayDate(k + '-01').getUTCDay() + 6) % 7, count = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5), 0)).getUTCDate();
  for (let i = 0; i < lead; i++) cal.append(h('span'));
  const max = Math.max(...days.filter(d => d.startsWith(k)).map(d => M.days[d]));
  for (let i = 1; i <= count; i++) {
    const d = `${k}-${String(i).padStart(2, '0')}`, n = M.days[d] || 0;
    cal.append(h('button', { type: 'button', disabled: !n, 'aria-pressed': String(d === day), 'aria-label': `${nice(d)}, ${n} messages`, title: n ? `${n} messages` : null, style: `--h:${n ? 15 + n / max * 85 : 0}`, onclick: () => go(d) }, String(i)));
  }
  const at = days.indexOf(day), step = () => h('div', { class: 'row' },
    h('button', { class: 'btn', type: 'button', disabled: at === 0, onclick: () => go(days[at - 1]) }, 'Previous day'),
    h('button', { class: 'btn', type: 'button', disabled: at === days.length - 1, onclick: () => go(days[at + 1]) }, 'Next day'));
  const log = h('div'); let last = null;
  rows.forEach((r, i) => {
    if (dayOf(k, r) !== day) return;
    const bubble = r[3] !== 'c' && r[3] !== 'n';
    if (bubble && (!last || last[0] !== r[0] || r[2] - last[2] > 15)) log.append(h('div', { class: 'stamp' + (r[0] ? '' : ' me') }, `${N[r[0]]}, ${clock(r[2])}`));
    log.append(message(k, i, r, target)); last = bubble ? r : null;
  });
  main.append(h('div', { class: 'chat' }, h('details', { class: 'side', open: innerWidth > 760 }, h('summary', {}, 'Choose another day'), sel, cal),
    h('section', {}, h('div', { class: 'dayhead' }, h('div', {}, h('h1', {}, nice(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), h('span', { class: 'soft' }, `${fmt(M.days[day])} messages in ${M.daily[day][0]} ${M.daily[day][0] === 1 ? 'conversation' : 'conversations'}`)), step()),
      log, h('div', { style: 'margin-top:28px' }, step()))));
  if (target) document.getElementById(target)?.scrollIntoView({ block: 'center' });
}

// ---- lists ----
function lit(text, q) {
  if (!q) return [text];
  const out = [], re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'); let p = 0;
  for (const m of text.matchAll(re)) { out.push(text.slice(p, m.index), h('mark', {}, m[0])); p = m.index + m[0].length; }
  return [...out, text.slice(p)];
}
const hit = (id, r, q, after) => { const [k] = parts(id), d = dayOf(k, r);
  return h('div', { class: 'hit' }, h('a', { href: `#chat/${d}/${id}` }, h('div', { class: 'tx' }, lit(r[4], q)), h('small', {}, `${N[r[0]]}, ${nice(d)}, ${clock(r[2])}${r[6] ? '  ' + r[6] : ''}`)), star(id, after)); };
function paged(box, items, make, size = 60) {
  let n = 0; const more = h('button', { class: 'btn', type: 'button', onclick: () => add() }, 'Show more');
  const add = () => { more.remove(); box.append(...items.slice(n, n + size).map(make)); n += size; if (n < items.length) box.append(more); };
  add();
}
let lastSearch = { q: '', who: '', order: 'new' };
async function search(live) {
  const s = lastSearch, box = h('div'), info = h('p', { class: 'soft', role: 'status' }, 'Opening all messages…');
  const input = h('input', { type: 'search', 'aria-label': 'Search messages', placeholder: 'A word, a name, an emoji', value: s.q });
  const who = h('select', { 'aria-label': 'Sent by' }, h('option', { value: '' }, 'Both of us'), N.map((n, i) => h('option', { value: i, selected: s.who === String(i) }, n)));
  const order = h('select', { 'aria-label': 'Order' }, h('option', { value: 'new' }, 'Newest first'), h('option', { value: 'old', selected: s.order === 'old' }, 'Oldest first'));
  main.append(h('section', { class: 'page' }, h('h1', {}, 'Search'), h('div', { class: 'find' }, input, who, order), info, box));
  input.focus();
  await Promise.all(monthKeys.map(load)); if (!live()) return;
  const run = () => {
    Object.assign(s, { q: input.value.trim(), who: who.value, order: order.value }); box.replaceChildren();
    if (!s.q) { info.textContent = 'Type at least one character. Amharic script and Latin letters are searched exactly as written.'; return; }
    const q = s.q.toLowerCase(), found = [];
    for (const k of monthKeys) store[k].forEach((r, i) => { if (r[3] !== 'c' && r[3] !== 'n' && (s.who === '' || r[0] === +s.who) && r[4].toLowerCase().includes(q)) found.push([k + ':' + i, r]); });
    if (s.order === 'new') found.reverse();
    info.textContent = found.length ? `${fmt(found.length)} ${found.length === 1 ? 'message' : 'messages'} found` : 'No messages found. Try a shorter word or another spelling.';
    paged(box, found, ([id, r]) => hit(id, r, s.q));
  };
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 200); });
  who.addEventListener('change', run); order.addEventListener('change', run); run();
}
async function favorites(live) {
  await Promise.all([...new Set([...favs, ...M.loved].map(id => parts(id)[0]))].filter(k => perMonth[k]).map(load)); if (!live()) return;
  const get = id => { const [k, i] = parts(id); return store[k]?.[i]; };
  const list = h('div'), count = h('p', { class: 'soft', role: 'status' });
  const save = h('button', { class: 'btn', type: 'button', onclick: () => {
    const a = h('a', { href: URL.createObjectURL(new Blob([`window.SAVED_FAVORITES = ${JSON.stringify([...favs])};\n`], { type: 'text/javascript' })), download: 'favorites.js' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } }, 'Save favorites file');
  const draw = () => {
    const ids = [...favs].filter(get).sort((a, b) => { const [x, i] = parts(a), [y, j] = parts(b); return x < y ? -1 : x > y ? 1 : i - j; });
    count.textContent = ids.length ? `${fmt(ids.length)} chosen` : 'Nothing chosen yet. Press ♡ next to any message in Chat, Search or the list below.';
    save.disabled = !ids.length; list.replaceChildren(); paged(list, ids, id => hit(id, get(id), '', draw));
  };
  draw();
  const ideas = h('div'); paged(ideas, M.loved.filter(get), id => hit(id, get(id), '', draw), 30);
  main.append(h('section', { class: 'page' }, h('h1', {}, 'Favorites'), h('div', { class: 'row' }, count, save), list,
    h('div', { class: 'sec' }, h('h2', {}, 'Messages one of you reacted to'), h('p', { class: 'soft' }, `${fmt(M.loved.length)} messages, oldest first. A good place to start choosing.`), ideas)));
}

// ---- every day ----
function everyDay() {
  const sum = days.reduce((n, d) => n + M.daily[d][0], 0), most = days.reduce((a, b) => M.daily[b][0] > M.daily[a][0] ? b : a);
  const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;
  const box = h('div', { class: 'daybox' }), sel = h('select', { 'aria-label': 'Month', onchange: () => draw(sel.value) });
  for (const y of [...new Set(monthKeys.map(m => m.slice(0, 4)))].reverse())
    sel.append(h('optgroup', { label: y }, monthKeys.filter(m => m.startsWith(y)).reverse().map(m => h('option', { value: m }, monthName(m)))));
  const chart = (title, list, val, word) => {
    const max = Math.max(...list.map(val), 1);
    return h('div', { class: 'dayc' }, h('h3', {}, title), h('div', { class: 'soft num' }, `Highest: ${plural(max, word)}`),
      h('div', { class: 'months' }, list.map(d => { const n = val(d), t = `${nice(d)}: ${plural(n, word)}`;
        return n ? h('a', { href: '#chat/' + d, title: t, 'aria-label': t }, h('i', { style: `height:${n / max * 100}%` })) : h('span', { title: t }); })),
      h('div', { class: 'ends' }, h('span', {}, '1'), h('span', {}, String(list.length))));
  };
  const draw = k => {
    const len = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5), 0)).getUTCDate();
    const list = Array.from({ length: len }, (_, i) => `${k}-${String(i + 1).padStart(2, '0')}`).filter(d => d >= days[0] && d <= days.at(-1));
    const talked = list.filter(d => M.days[d]), c = talked.reduce((n, d) => n + M.daily[d][0], 0);
    const all = Array.from({ length: len }, (_, i) => `${k}-${String(i + 1).padStart(2, '0')}`);
    box.replaceChildren(
      h('p', {}, `You talked on ${plural(talked.length, 'day')}, with ${(c / talked.length).toFixed(1)} conversations and ${fmt(Math.round(perMonth[k] / talked.length))} messages on average.`),
      h('div', { class: 'two' }, chart('Conversations', all, d => M.daily[d]?.[0] || 0, 'conversation'), chart('Messages', all, d => M.days[d] || 0, 'message')),
      h('div', { class: 'tbl' }, h('table', {}, h('thead', {}, h('tr', {}, ['Day', 'Conversations', 'Messages', N[0], N[1]].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, list.map(d => { const r = M.daily[d] || [0, 0, 0];
          return h('tr', { class: M.days[d] ? null : 'soft' }, h('th', { scope: 'row' }, M.days[d] ? h('a', { href: '#chat/' + d }, nice(d, { weekday: 'short', day: 'numeric', month: 'short' })) : nice(d, { weekday: 'short', day: 'numeric', month: 'short' })), [r[0], M.days[d] || 0, r[1], r[2]].map(n => h('td', {}, fmt(n)))); })))));
  };
  sel.value = monthKeys.at(-1); draw(sel.value);
  return h('div', { class: 'sec' }, h('h2', {}, 'Every day'),
    h('p', { class: 'soft', style: 'max-width:62ch' }, `A new conversation starts after ${M.gap} quiet minutes. One that runs past midnight counts on both days.`),
    h('div', { class: 'facts', style: 'margin:20px 0 28px' }, [[(sum / days.length).toFixed(1), 'conversations on average, on days we talked'], [fmt(M.talks), 'conversations in total'], [fmt(Math.round(M.total / M.talks)), 'messages in an average conversation'], [fmt(M.daily[most][0]), `most conversations in one day, ${nice(most)}`]]
      .map(([n, t]) => h('div', {}, h('b', { class: 'num' }, n), h('span', { class: 'soft' }, t)))),
    h('div', { class: 'find' }, sel), box);
}

// ---- numbers ----
function numbers() {
  const fact = (n, t) => h('div', {}, h('b', { class: 'num' }, n), h('span', { class: 'soft' }, t)), s = M.stats;
  const pct = M.sent.map(x => x / M.total * 100), peak = M.hours.indexOf(Math.max(...M.hours)), hr = x => clock((x % 24) * 60).replace(':00', '');
  main.append(h('section', { class: 'page stats' }, h('h1', {}, 'Our numbers'),
    h('div', { class: 'facts' }, fact(fmt(M.total), 'messages'), fact(fmt(Math.round(M.total / days.length)), 'messages on average, on days we talked'),
      fact(`${fmt(M.streak.n)} days`, `longest run without missing a day, ${nice(M.streak.from)} to ${nice(M.streak.to)}`), fact(fmt(M.busiest[1]), `messages on the busiest day, ${nice(M.busiest[0])}`),
      fact(fmt(s.calls), 'calls started'), fact(`${fmt(Math.round(s.callSeconds / 3600))} hours`, 'on calls that show a length'), fact(fmt(s.photos), 'photos sent'), fact(fmt(s.videos), 'videos sent'), fact(fmt(s.voice), 'voice messages')),
    everyDay(),
    h('div', { class: 'sec' }, h('h2', {}, 'Who wrote more'), h('div', { class: 'split' }, h('div', { style: `width:${pct[0]}%;background:var(--a);color:var(--a-ink)` }, `${N[0]} ${fmt(M.sent[0])}`), h('div', { style: `width:${pct[1]}%;background:var(--b);color:var(--b-ink)` }, `${N[1]} ${fmt(M.sent[1])}`)),
      h('p', { class: 'soft' }, `First message of the day: ${N[0]} ${fmt(M.first[0])} times, ${N[1]} ${fmt(M.first[1])} times.`)),
    h('div', { class: 'sec' }, h('h2', {}, 'Messages each month'), monthBars(monthKeys)),
    h('div', { class: 'sec' }, h('h2', {}, `Most messages come between ${hr(peak)} and ${hr(peak + 1)}`), h('div', { class: 'hours', role: 'img', 'aria-label': 'Messages by hour of day' }, M.hours.map((n, i) => h('i', { style: `height:${n / M.hours[peak] * 100}%`, title: `${hr(i)}: ${fmt(n)} messages` }))),
      h('div', { class: 'ends' }, ['12 AM', '6 AM', '12 PM', '6 PM', '12 AM'].map(x => h('span', {}, x))))));
}

// ---- pages ----
let turn = 0;
async function show() {
  const [page, a, b] = decodeURIComponent(location.hash.slice(1) || 'story').split('/'), mine = ++turn, live = () => mine === turn;
  document.querySelectorAll('nav a').forEach(x => x.getAttribute('href') === '#' + page ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  main.replaceChildren(); scrollTo(0, 0);
  try { await ({ story, numbers, chat: () => chat(a, b, live), search: () => search(live), favorites: () => favorites(live) }[page] || story)(); }
  catch (e) { if (live()) main.replaceChildren(h('p', { role: 'alert' }, e.message + (window.openMonth ? '. Check your internet connection, then reload.' : '. Check that the data folder is next to index.html, then reload.'))); }
}
document.title = C.title; document.getElementById('brand').textContent = C.title;
addEventListener('hashchange', show); show();
const size = () => innerWidth < 700 ? 0 : innerWidth < 1200 ? 1 : 2; let was = size();
addEventListener('resize', () => { if (size() !== was) { was = size(); if (document.querySelector('.hero')) show(); } });
})();
