/* Penghubung kecil antara app.js dan halaman: menyimpan data di memori dan menggambar bagian layar. */
(function () {
var tables = {};
var status = 'loading';
var drawers = {};

function run(name) {
  var node = document.querySelector('[data-draw="' + name + '"]');
  var fn = drawers[name];
  if (!node || !fn || status !== 'ok') return;
  if (node.parentElement.closest('[hidden]')) return;   // digambar saat bagiannya dibuka
  try { fn(node); } catch (e) { console.error(name, e); node.textContent = 'Bagian ini gagal ditampilkan.'; }
}

window.dash = {
  colors: ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'],
  draw: function (name, fn) { if (fn) drawers[name] = fn; else run(name); },
  data: function (id) { return { status: status, data: tables[id] || [], truncated: false }; },
  setLink: function (hash) { history.replaceState(null, '', '#' + hash); },
  setTables: function (t) { tables = t; status = 'ok'; }
};

var width = window.innerWidth, timer = 0;
window.addEventListener('resize', function () {
  if (window.innerWidth === width) return;
  width = window.innerWidth;
  clearTimeout(timer);
  timer = setTimeout(function () { run('trend'); run('tiles'); }, 150);
});
})();
