/* Login, mengambil data, keluar, dan tombol pasang aplikasi.
   Data dashboard hanya disimpan di memori; yang disimpan di perangkat hanya tiket sesi. */
(function () {
var API = (window.APP_CONFIG || {}).API_URL || '';
var KEY = 'cp.sesi';
function $(id) { return document.getElementById(id); }

function token(value) {
  try {
    if (value === undefined) return sessionStorage.getItem(KEY);
    if (value === null) sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, value);
  } catch (e) { /* mode privat tertentu: sesi tidak disimpan */ }
  return value || null;
}

function api(body) {
  // text/plain agar browser tidak mengirim "preflight" yang tidak dilayani Apps Script
  return fetch(API, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body),
    redirect: 'follow', credentials: 'omit', cache: 'no-store'
  }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  });
}

function unpack(b64) {
  var bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (window.DecompressionStream) {
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text().then(JSON.parse);
  }
  return Promise.resolve(JSON.parse(pako.inflate(bytes, { to: 'string' })));   // browser lama
}

function toObjects(packed) {
  var out = {};
  Object.keys(packed.t).forEach(function (name) {
    var cols = packed.t[name].c;
    out[name] = packed.t[name].r.map(function (row) {
      var o = {};
      for (var i = 0; i < cols.length; i++) o[cols[i]] = row[i];
      return o;
    });
  });
  return out;
}

function showLogin(message) {
  $('app-view').hidden = true;
  $('login-view').hidden = false;
  $('login-msg').textContent = message || '';
  $('sandi').value = '';
}

function showApp() {
  $('login-view').hidden = true;
  $('app-view').hidden = false;
}

function banner(text, retry) {
  var b = $('banner');
  b.hidden = !text;
  b.textContent = text || '';
  if (retry) {
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn'; btn.textContent = 'Coba lagi'; btn.style.marginLeft = '8px';
    btn.onclick = function () { location.reload(); };
    b.appendChild(btn);
  }
}

var expiry = 0;
function logout(message) {
  token(null);
  try { if (message) sessionStorage.setItem(KEY + '.pesan', message); } catch (e) {}
  location.reload();   // membersihkan semua data dari memori
}

function open(res) {
  showApp();
  var u = res.user;
  var scope = u.role === 'HO' ? 'HO · seluruh data' : u.role + ' · ' + u.entitas;
  var when = String(res.diperbarui || '').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1');
  $('who').textContent = (u.nama || '') + ' · ' + scope + (when ? ' · data diperbarui ' + when : '');
  clearTimeout(expiry);
  if (res.habis) expiry = setTimeout(function () { logout('Sesi sudah berakhir. Silakan login lagi.'); }, Math.max(0, res.habis - Date.now()));
  var none = 'Belum ada data untuk ' + (u.role === 'HO' ? 'ditampilkan' : u.role + ' ' + u.entitas) + '. Hubungi admin.';
  if (!res.gz) { banner(none); return Promise.resolve(); }
  banner('Menyiapkan tampilan…');
  return unpack(res.gz).then(function (packed) {
    var tables = toObjects(packed);
    if (!tables.posisi || !tables.posisi.length) { banner(none); return; }
    window.setUser(u);
    dash.setTables(tables);
    banner('');
    $('dashboard').hidden = false;
    window.drawAll();
  }).catch(function (e) {
    console.error(e);
    banner('Data tidak bisa dibaca.', true);
  });
}

/* ---------- form login ---------- */
$('login-form').addEventListener('submit', function (event) {
  event.preventDefault();
  var button = $('masuk');
  if (!/^https?:|^\//.test(API)) { $('login-msg').textContent = 'Aplikasi belum disambungkan: isi API_URL di config.js.'; return; }
  button.disabled = true; button.textContent = 'Memeriksa…'; $('login-msg').textContent = '';
  api({ aksi: 'login', nik: $('nik').value.trim(), password: $('sandi').value }).then(function (res) {
    if (!res.ok) { $('login-msg').textContent = res.pesan; return; }
    token(res.token);
    $('sandi').value = '';
    return open(res);
  }).catch(function (e) {
    console.error(e);
    $('login-msg').textContent = 'Tidak bisa terhubung ke server. Periksa internet, lalu coba lagi.';
  }).then(function () { button.disabled = false; button.textContent = 'Masuk'; });
});
$('lihat').addEventListener('change', function () { $('sandi').type = this.checked ? 'text' : 'password'; });
$('logout').addEventListener('click', function () { logout(); });
$('reload').addEventListener('click', function () { location.reload(); });

/* ---------- pasang sebagai aplikasi (PWA) ---------- */
var installEvent = null;
var buttons = document.querySelectorAll('[data-install]');
function showInstall(v) { for (var i = 0; i < buttons.length; i++) buttons[i].hidden = !v; }
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvent = e; showInstall(true); });
window.addEventListener('appinstalled', function () { installEvent = null; showInstall(false); });
for (var i = 0; i < buttons.length; i++) {
  buttons[i].addEventListener('click', function () {
    if (!installEvent) return;
    installEvent.prompt();
    installEvent = null; showInstall(false);
  });
}
var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
var installed = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
if (ios && !installed) $('ios-hint').hidden = false;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn(e); });

/* ---------- saat halaman dibuka ---------- */
var saved = token();
if (saved) {
  showApp();
  api({ aksi: 'data', token: saved }).then(function (res) {
    if (res.ok) return open(res);
    if (res.kode === 'SESI') { token(null); showLogin(res.pesan); return; }
    $('who').textContent = '';
    banner(res.pesan, true);
  }).catch(function (e) {
    console.error(e);
    $('who').textContent = '';
    banner('Tidak bisa terhubung ke server. Periksa internet.', true);
  });
} else {
  var message = '';
  try { message = sessionStorage.getItem(KEY + '.pesan') || ''; sessionStorage.removeItem(KEY + '.pesan'); } catch (e) {}
  showLogin(message);
}
})();
