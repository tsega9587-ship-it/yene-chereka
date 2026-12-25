// Opens the locked chats in the browser. The username and password never leave this device.
(() => {
const $ = i => document.getElementById(i);
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), text = s => new TextEncoder().encode(s);
try { localStorage.removeItem('our-chats-link'); } catch {} // the old private link is no longer used
if (location.hash.startsWith('#k=')) history.replaceState(null, '', location.pathname);

const unseal = async (key, aad, buf) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12), additionalData: text(aad) }, key, buf.slice(12)));
const get = async (url, opt) => { const r = await fetch(url, opt); if (!r.ok) throw new Error('net'); return r; };
const unpack = async bytes => JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());

async function open(user, pass) {
  const k = await (await get('data/key.json', { cache: 'no-store' })).json();
  const secret = text(user.trim().normalize('NFKC').toLowerCase() + '\n' + pass.trim().normalize('NFKC'));
  const base = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
  const kek = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(k.salt), iterations: k.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let raw; for (const one of k.keys) { try { raw = await unseal(kek, 'key/' + k.build, b64(one)); break; } catch {} }
  if (!raw) throw new Error('login');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); raw.fill(0);
  const file = async n => unpack(await unseal(key, k.build + '/' + n, new Uint8Array(await (await get(`data/${k.build}/${n}.bin`)).arrayBuffer())));
  const all = await file('000');
  window.META = all.meta; window.CONFIG = all.config; window.SAVED_FAVORITES = all.favorites;
  window.openMonth = m => file(all.names[m]);
}
$('see').addEventListener('change', e => { $('pass').type = e.target.checked ? 'text' : 'password'; });
$('form').addEventListener('submit', async e => {
  e.preventDefault(); const user = $('user').value, pass = $('pass').value, err = $('err'), btn = $('open'); err.textContent = '';
  if (!user.trim()) { err.textContent = 'Type your username.'; return $('user').focus(); }
  if (!pass.trim()) { err.textContent = 'Type your password.'; return $('pass').focus(); }
  if (!window.crypto?.subtle || !window.DecompressionStream) { err.textContent = 'This browser is too old to open the door. Please update it.'; return; }
  btn.disabled = true; btn.textContent = 'Opening…';
  try {
    await open(user, pass); $('pass').value = '';
    document.body.classList.remove('locked'); $('lock').remove();
    document.querySelector('header').hidden = false; $('main').hidden = false;
    const s = document.createElement('script'); s.src = 'app.js'; document.body.append(s);
  } catch (x) {
    err.textContent = x.message === 'login' ? 'That username and password don’t match. Check both and try again.' : 'The chats could not be loaded. Check your internet connection and try again.';
    btn.disabled = false; btn.textContent = 'Open the door'; $('pass').select();
  }
});
$('open').disabled = false; // ready only now, so nothing can be sent before this script runs
const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;500;700&family=Marcellus&display=swap'; document.head.prepend(font);
$('relock').addEventListener('click', () => { history.replaceState(null, '', location.pathname); location.reload(); });
})();
