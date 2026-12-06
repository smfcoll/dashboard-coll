/* Mesin hitung: menyalin rumus sheet ONESHEET dan BREAKDOWN dari file Excel. */
(function (root) {
var CE = {};
var KEYS = { posisi: 1, mutasi: 1, penyelesaian: 1, coc: 1, kpi: 1 };   // nama tabel
var LABEL = ['bulan', 'area', 'cabang', 'produk', 'angke', 'bucket', 'jabatan', 'kategori'];
function prepare(name, rows) {
var months = new Map();
if (!rows || !rows.length) return { months: months, cols: {}, n: 0 };
var cols = Object.keys(rows[0]).filter(function (c) { return LABEL.indexOf(c) < 0; });
var index = {};
cols.forEach(function (c, i) { index[c] = i; });
for (var r = 0; r < rows.length; r++) {
var row = rows[r];
var v = new Float64Array(cols.length);
for (var i = 0; i < cols.length; i++) v[i] = +row[cols[i]] || 0;
var list = months.get(row.bulan);
if (!list) months.set(row.bulan, (list = []));
list.push({ area: row.area, cab: row.cabang, prod: row.produk, angke: row.angke, b: +row.bucket || 0,
key: name === 'kpi' ? row.jabatan + '|' + row.kategori : '', v: v });
}
return { months: months, cols: index, n: cols.length };
}
CE.build = function (tables) {
var t = {};
Object.keys(KEYS).forEach(function (k) { t[k] = prepare(k, tables[k]); });
var cache = new Map();
var angke = 'ALL';   // Kategori AngKe; hanya berlaku untuk data dari sheet DATA
var movSel = ['btc', 'lurik'], lurSel = [1, 2, 3, 4, 5, 6, 7, 8];   // pilihan gabungan OD movement dan bucket Lurik
function sumOf(list) { var x = 0, any = false; list.forEach(function (v) { if (v !== null) { x += v; any = true; } }); return any ? x : null; }
function match(r, s, prod) {
if (angke !== 'ALL' && r.angke !== undefined && r.angke !== angke) return false;
if (prod !== 'ALL PROD' && r.prod !== prod) return false;
if (prod === 'ALL PROD' && r.prod === '') return false;
if (s.area && r.area !== s.area) return false;
if (s.cab && r.cab !== s.cab) return false;
return true;
}
/* Jumlah seluruh kolom untuk satu bulan + cakupan + produk (disimpan agar cepat) */
function agg(name, m, s, prod) {
var tb = t[name];
var list = tb.months.get(m);
if (!list) return null;
var id = name + '~' + m + '~' + (s.area || '') + '~' + (s.cab || '') + '~' + prod + '~' + angke;
var hit = cache.get(id);
if (hit) return hit;
var out = name === 'kpi' ? {} : new Float64Array(name === 'mutasi' ? tb.n * 9 : tb.n);
for (var j = 0; j < list.length; j++) {
var r = list[j];
if (!match(r, s, prod)) continue;
if (name === 'kpi') { out[r.key] = (out[r.key] || 0) + r.v[0]; continue; }
var off = name === 'mutasi' ? r.b * tb.n : 0;
for (var i = 0; i < tb.n; i++) out[off + i] += r.v[i];
}
cache.set(id, out);
return out;
}
function col(name, m, s, prod, column, bucket) {
var a = agg(name, m, s, prod);
if (!a || t[name].cols[column] === undefined) return null;
return a[(bucket ? bucket * t[name].n : 0) + t[name].cols[column]];
}
function add() {
var x = 0;
for (var i = 0; i < arguments.length; i++) {
if (arguments[i] === null || arguments[i] === undefined) return null;
x += arguments[i];
}
return x;
}
function posRange(m, s, prod, from, to, u) {
var x = 0;
for (var b = from; b <= to; b++) {
var v = col('posisi', m, s, prod, 'b' + b + '_' + u);
if (v === null) return null;
x += v;
}
return x;
}
var FROM = { 0: 2, 30: 3, 60: 4, 90: 5 };
/* Nilai indikator. u = 'amt' (rupiah) atau 'ctr' (unit) */
function val(id, m, s, prod, u) {
var p = id.split(':'), kind = p[0];
if (kind === 'awo') return posRange(m, s, prod, 1, 9, u);
if (kind === 'bwo') return add(posRange(m, s, prod, 1, 9, u), col('penyelesaian', m, s, prod, 'woin_' + u));
if (kind === 'coc') return u === 'ctr' ? null : col('coc', m, s, prod, p[1]);
if (kind === 'wor') return col('penyelesaian', m, s, prod, 'wor_' + p[1] + '_' + u);
if (kind === 'delqA') return posRange(m, s, prod, FROM[p[1]], 9, u);
if (kind === 'delqB') return add(posRange(m, s, prod, FROM[p[1]], 9, u), col('penyelesaian', m, s, prod, 'woin_' + u));
if (kind === 'col') {
if (p[1] === 'woin') return col('penyelesaian', m, s, prod, 'woin_' + u);
if (p[1] === '8') return posRange(m, s, prod, 8, 9, u);
return posRange(m, s, prod, +p[1], +p[1], u);
}
if (kind === 'lursel') return sumOf(lurSel.map(function (n) { return val('lur:' + n + ':' + p[1], m, s, prod, u); }));
var b = +p[1], what = p[2];
if (kind === 'mut') {
if (what === 'success') return sumOf(movSel.map(function (c) { return val('mut:' + b + ':' + c, m, s, prod, u); }));
return col('mutasi', m, s, prod, what + '_' + u, b);
}
if (kind === 'lur') {
if (what === 'total') return add(val('lur:' + b + ':int', m, s, prod, u), val('lur:' + b + ':ext', m, s, prod, u));
return col('mutasi', m, s, prod, 'lurik_' + what + '_' + u, b);
}
if (kind === 'reg') {
// Current: hanya Bahan Kerja (Bucket Max Ovd >= 2); bucket lain seluruh saldo awal
var name = what === 'sa' ? 'sa' : what === 'tt' ? 'tt' : (b === 1 ? 'tt_' : '') + what;
return col('mutasi', m, s, prod, name + '_' + u, b);
}
if (kind === 'af') return col('penyelesaian', m, s, prod, 'af' + FROM[p[1]] + '_' + u);
if (kind === 'res') {
var af = val('af:' + p[1], m, s, prod, u), d = val('delqB:' + p[1], m, s, prod, u);
return af === null || d === null ? null : af - d;
}
if (kind === 'gsa' || kind === 'gres') {
var base = (kind === 'gsa' ? 'af:' : 'res:') + p[1];
var now = val(base, m, s, prod, u), before = val(base, CE.prevMonth(m), s, prod, u);
return now === null || before === null ? null : now - before;
}
if (kind === 'kpi') {
var a = agg('kpi', m, s, prod);
if (!a) return null;
var jab = p[1], kat = p[2], n = 0;
for (var key in a) {
var q = key.split('|');
if ((jab === 'ALL' || q[0] === jab) && (kat === 'MPE' || q[1] === kat)) n += a[key];
}
return n;
}
throw new Error('indikator tidak dikenal: ' + id);
}
/* Pembagi persentase; null = baris dasar (tidak punya persentase).
basis 'one' = rumus ONESHEET, 'br' = rumus BREAKDOWN (hanya Lurik, Penyelesaian, KPI) */
function den(id, basis) {
var p = id.split(':'), kind = p[0];
if (kind === 'coc' || kind === 'delqA') return { id: 'awo' };
if (kind === 'delqB' || kind === 'col') return { id: 'bwo' };
if (kind === 'wor') return p[1] === 'sa' ? null : { id: p[1] === 'rec' ? 'wor:sa' : 'wor:rec' };
if (kind === 'mut') return p[2] === 'sa' ? null : { id: 'mut:' + p[1] + ':sa' };
if (kind === 'lursel') { if (basis === 'br') return { id: id, whole: true }; return p[1] === 'total' ? null : { id: 'lursel:total' }; }
if (kind === 'lur') {
if (basis === 'br') return { id: id, whole: true };
return p[2] === 'total' ? null : { id: 'lur:' + p[1] + ':total' };
}
if (kind === 'reg') {
if (p[2] === 'sa') return null;
return { id: 'reg:' + p[1] + ':' + (p[1] === '1' && p[2] !== 'tt' ? 'tt' : 'sa') };
}
if (kind === 'res') {
if (basis === 'br' || p[1] === '0') return { id: 'af:' + p[1] };
return { id: 'reg:' + ({ 30: 2, 60: 3, 90: 4 })[p[1]] + ':sa' };
}
if (kind === 'gsa') return { id: 'af:' + p[1], prev: true };
if (kind === 'gres') return { id: 'res:' + p[1], prev: true };
if (kind === 'kpi') {
if (p[1] === 'ALL' && p[2] === 'MPE') return null;
if (basis === 'br' && p[2] !== 'MPE') return { id: 'kpi:' + p[1] + ':MPE' };
return { id: 'kpi:ALL:MPE' };
}
return null;
}
/* Persentase (selalu terhadap nilai rupiah, KPI terhadap jumlah orang).
total = cakupan induk, dipakai untuk "kontribusi" */
function pct(id, m, s, prod, basis, total) {
var d = den(id, basis);
if (!d) return null;
var top = val(id, m, s, prod, 'amt');
var keep = angke;
if (id.indexOf('coc:') === 0) angke = 'ALL';   // COC tidak punya AngKe: pembaginya juga seluruh Asset AWO
var bottom = val(d.id, d.prev ? CE.prevMonth(m) : m, d.whole ? (total || s) : s, prod, 'amt');
angke = keep;
if (top === null || bottom === null || !bottom) return null;
return top / bottom;
}
var areas = new Set(), branches = new Map();
['posisi', 'coc', 'kpi'].forEach(function (name) {
if (name !== 'posisi') return;
t[name].months.forEach(function (list) {
list.forEach(function (r) {
areas.add(r.area);
if (!branches.has(r.area)) branches.set(r.area, new Set());
branches.get(r.area).add(r.cab);
});
});
});
return {
val: val, pct: pct, den: den,
setAngke: function (v) { angke = v || 'ALL'; },
setMov: function (v) { movSel = v && v.length ? v : ['btc', 'lurik']; },
setLur: function (v) { lurSel = v && v.length ? v : [1, 2, 3, 4, 5, 6, 7, 8]; },
hasAngke: !!(tables.posisi && tables.posisi.length && tables.posisi[0].angke !== undefined),
months: function (name) { return Array.from(t[name].months.keys()).sort(); },
areas: function () { return Array.from(areas).filter(function (a) { return a && a !== 'AREA HET'; }).sort(); },
branches: function (area) {
var out = new Set();
branches.forEach(function (set, a) {
if (!area || a === area) set.forEach(function (c) { out.add(c); });
});
return Array.from(out).sort();
}
};
};
CE.prevMonth = function (m) {
var y = +m.slice(0, 4), mm = +m.slice(5, 7) - 1;
if (!mm) { mm = 12; y -= 1; }
return y + '-' + (mm < 10 ? '0' : '') + mm;
};
CE.window = function (end, n) {
var out = [end];
while (out.length < n) out.unshift(CE.prevMonth(out[0]));
return out;
};
root.CE = CE;
if (typeof module !== 'undefined') module.exports = CE;
})(typeof window !== 'undefined' ? window : globalThis);
