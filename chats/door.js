// Opens the locked chats in the browser. The PIN and the private link never leave this device.
(() => {
const $ = i => document.getElementById(i), KEEP = 'our-chats-link';
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const text = s => new TextEncoder().encode(s);
const find = s => (String(s).match(/#k=([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/) || [])[1] || '';
let link = find(location.hash);
if (location.hash.startsWith('#k=')) history.replaceState(null, '', location.pathname); // keep the secret out of the address bar
if (link) { try { localStorage.setItem(KEEP, link); } catch {} }
else { try { link = localStorage.getItem(KEEP) || ''; } catch {} }
if (!link) { $('say').textContent = 'This device needs our private link first. Open the link you were sent, or paste it here.'; $('linkbox').hidden = false; }
$(link ? 'pin' : 'link').focus();

const unseal = async (key, aad, buf) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12), additionalData: text(aad) }, key, buf.slice(12)));
const get = async (url, opt) => { const r = await fetch(url, opt); if (!r.ok) throw new Error('net'); return r; };
const unpack = async bytes => JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());

async function open(pin) {
  const k = await (await get('data/key.json', { cache: 'no-store' })).json();
  const secret = new Uint8Array([...b64(link), ...text(pin)]);
  const base = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
  const kek = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(k.salt), iterations: k.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let raw; try { raw = await unseal(kek, 'key/' + k.build, b64(k.key)); } catch { throw new Error('pin'); }
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); raw.fill(0);
  const file = async n => unpack(await unseal(key, k.build + '/' + n, new Uint8Array(await (await get(`data/${k.build}/${n}.bin`)).arrayBuffer())));
  const all = await file('000');
  window.META = all.meta; window.CONFIG = all.config; window.SAVED_FAVORITES = all.favorites;
  window.openMonth = m => file(all.names[m]);
}
$('form').addEventListener('submit', async e => {
  e.preventDefault(); const pin = $('pin').value.trim(), err = $('err'), btn = $('open'); err.textContent = '';
  if (!link) {
    link = find($('link').value.trim());
    if (!link) { err.textContent = 'That is not the full private link. Copy all of it and try again.'; return $('link').focus(); }
    try { localStorage.setItem(KEEP, link); } catch {}
  }
  if (!pin) { err.textContent = 'Type the PIN first.'; return $('pin').focus(); }
  if (!window.crypto?.subtle || !window.DecompressionStream) { err.textContent = 'This browser is too old to open the door. Please update it.'; return; }
  btn.disabled = true; btn.textContent = 'Opening…';
  try {
    await open(pin); $('pin').value = '';
    document.body.classList.remove('locked'); $('lock').remove();
    document.querySelector('header').hidden = false; $('main').hidden = false;
    const s = document.createElement('script'); s.src = 'app.js'; document.body.append(s);
  } catch (x) {
    err.textContent = x.message === 'pin' ? 'The door stayed closed. Check the PIN. If it is right, your link may be an old one: paste the newest link.' : 'The chats could not be loaded. Check your internet connection and try again.';
    if (x.message === 'pin') { $('linkbox').hidden = false; $('link').value = ''; }
    btn.disabled = false; btn.textContent = 'Open the door'; $('pin').select();
  }
});
// A newly pasted link replaces the one this device remembers.
$('link').addEventListener('input', () => { const n = find($('link').value.trim()); if (n) { link = n; try { localStorage.setItem(KEEP, n); } catch {} } });
$('relock').addEventListener('click', () => { history.replaceState(null, '', location.pathname); location.reload(); });
})();
