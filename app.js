/* Tampilan dashboard. Perhitungan ada di engine.js */
var CE = window.CE;
var DEF = { area: 'NASIONAL', cab: '-', prod: 'ALL PROD', month: '', vs: '', angke: 'ALL', mov: ['btc', 'lurik'], lur: [1, 2, 3, 4, 5, 6, 7, 8], mode: 'pct', span: '13', sort: 'name',
baseLurik: 'one', baseRes: 'one', baseKpi: 'one', rank: 'delqB:30', tab: 'financial' };
var S = Object.assign({}, DEF);
var OPEN = new Set();          // rincian yang dibuka
var SHUT = new Set();          // kelompok bucket yang dibalik dari keadaan awal
var USER = { role: 'HO', entitas: '' };   // diisi setelah login (data sudah disaring di server)
var NAMES = ['headline', 'fresh', 'f-area', 'f-cab', 'f-month', 'f-vs', 'f-summary', 'tiles', 'trend', 'rank', 'rank-note', 'miss-coc', 'miss-kpi',
't-financial', 't-delinquency', 't-collectability', 't-movement', 't-lurik', 't-regularity', 't-penyelesaian', 't-kpi', 't-wor'];
var BUCKETS = ['Current', '1-30', '31-60', '61-90', '91-120', '121-150', '151-180', '181-210'];
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function mlabel(m) { return m ? BLN[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4) : '—'; }
var nf0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
var nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
var nf2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function fPct(v) { return v === null ? '–' : nf2.format(v * 100) + '%'; }
function fJt(v) { if (v === null) return '–'; var j = v / 1e6; return (Math.abs(j) < 100 && j !== 0 ? nf1 : nf0).format(j); }
function fN(v) { return v === null ? '–' : nf0.format(v); }
function fRp(v) {
if (v === null) return '–';
var a = Math.abs(v);
if (a >= 1e12) return 'Rp' + nf2.format(v / 1e12) + ' T';
if (a >= 1e9) return 'Rp' + nf2.format(v / 1e9) + ' M';
return 'Rp' + nf1.format(v / 1e6) + ' jt';
}
function el(tag, cls, text) {
var n = document.createElement(tag);
if (cls) n.className = cls;
if (text !== undefined) n.textContent = text;
return n;
}
var SVG = 'http://www.w3.org/2000/svg';
/* ---------- data ---------- */
var cacheKey = '', model = null;
function getModel() {
var ids = ['posisi', 'mutasi', 'penyelesaian', 'coc', 'kpi'];
var got = ids.map(function (id) { return dash.data(id); });
if (got.slice(0, 3).some(function (g) { return g.status !== 'ok'; })) return null;
if (got.some(function (g) { return g.status === 'loading'; })) return null;
var arrays = got.map(function (g) { return g.status === 'ok' ? g.data : null; });
var sign = arrays.map(function (a) { return a ? a.length + JSON.stringify([a[0], a[a.length - 1]]) : '-'; }).join('~');
if (model && sign === cacheKey) return model;
var tables = {};
ids.forEach(function (id, i) { tables[id] = arrays[i] || []; });
model = CE.build(tables);
cacheKey = sign;
return model;
}
function failed() {
return ['posisi', 'mutasi', 'penyelesaian'].some(function (id) { var s = dash.data(id).status; return s === 'error' || s === 'missing'; });
}
function draw(name, fn) {
dash.draw(name, function (node) {
var M = getModel();
if (!M) {
if (failed()) { node.classList.remove('dash-skeleton'); node.textContent = 'Data gagal dimuat.'; }
return;
}
node.classList.remove('dash-skeleton');
fn(node, M, context(M));
});
}
function redraw() { NAMES.forEach(function (n) { dash.draw(n); }); }
function areaOf(M, cab) {
return M.areas().find(function (a) { return M.branches(a).indexOf(cab) >= 0; }) || null;
}
function context(M) {
var all = M.months('posisi');
var month = all.indexOf(S.month) >= 0 ? S.month : all[all.length - 1];
var scope = S.cab !== '-' ? { cab: S.cab } : S.area !== 'NASIONAL' ? { area: S.area } : {};
var parent = S.area !== 'NASIONAL' ? S.area : (S.cab !== '-' ? areaOf(M, S.cab) : null);
var vs = all.indexOf(S.vs) >= 0 && S.vs < month ? S.vs : '';   // bulan pembanding pilihan, harus sebelum cut off
M.setAngke(S.angke);
M.setMov(S.mov);
M.setLur(S.lur);
return {
month: month, vs: vs, prev: vs || CE.prevMonth(month), scope: scope, parent: parent,
months: CE.window(month, +S.span),
label: S.cab !== '-' ? S.cab : S.area !== 'NASIONAL' ? S.area : 'Nasional'
};
}
function entities(M, ctx) {
if (!ctx.parent) {
return { title: 'Per area', list: M.areas().filter(function (a) { return a !== 'CLOSING BRANCH'; })
.map(function (a) { return { name: a, scope: { area: a }, area: a }; }) };
}
return { title: 'Per cabang di ' + ctx.parent, list: M.branches(ctx.parent).map(function (c) {
return { name: c, scope: { area: ctx.parent, cab: c }, pick: c === S.cab };
}) };
}
/* COC dan KPI datang belakangan: pakai bulan terakhir yang sudah ada */
function refMonth(M, id, month) {
var tb = id.indexOf('coc:') === 0 ? 'coc' : id.indexOf('kpi:') === 0 ? 'kpi' : null;
if (!tb) return month;
var have = M.months(tb).filter(function (m) { return m <= month; });
return have.length ? have[have.length - 1] : month;
}
function present(M, id, scope, prod, months) {
var base = id.indexOf('kpi:') === 0 ? 'kpi:ALL:MPE' : 'bwo';
return months.some(function (m) { return M.val(base, m, scope, prod, 'amt'); });
}
/* ---------- nilai satu sel ---------- */
function cell(M, row, m, scope, prod, total, entity) {
var id = row.id, kpi = id.indexOf('kpi:') === 0, basis = row.basis || 'one';
if (S.mode === 'pct') {
if (M.den(id, basis)) return { v: M.pct(id, m, scope, prod, basis, total), t: 'pct' };
var raw = M.val(id, m, scope, prod, 'amt');
if (entity) {   // baris dasar pada rincian: kontribusi terhadap total (BREAKDOWN)
var whole = M.val(id, m, total, prod, 'amt');
return { v: raw === null || !whole ? null : raw / whole, t: 'pct', base: true };
}
return { v: raw, t: kpi ? 'n' : 'jt', base: true };
}
if (kpi) return { v: M.val(id, m, scope, prod, 'amt'), t: 'n' };
return { v: M.val(id, m, scope, prod, S.mode), t: S.mode === 'amt' ? 'jt' : 'n' };
}
function show(c) { return c.t === 'pct' ? fPct(c.v) : c.t === 'jt' ? fJt(c.v) : fN(c.v); }
/* kartu, tren, dan peringkat mengikuti tombol Persentase / Rp juta / Unit; Asset BWO tidak punya persentase */
function metric(M, id, m, scope, prod) {
var u = S.mode === 'pct' && id === 'bwo' ? 'amt' : S.mode;
if (u === 'pct') return { v: M.pct(id, m, scope, prod, 'one'), t: 'pct' };
return { v: M.val(id, m, scope, prod, u), t: u === 'amt' ? 'jt' : 'n' };
}
function unitName(t) { return t === 'jt' ? 'Rp juta' : t === 'n' ? 'unit' : ''; }
function delta(now, before, pol) {
if (now.v === null || before.v === null) return { text: '–', cls: '' };
var d, text;
if (now.t === 'pct') { d = now.v - before.v; text = nf2.format(Math.abs(d) * 100) + ' pp'; }
else { if (!before.v) return { text: '–', cls: '' }; d = (now.v - before.v) / Math.abs(before.v); text = nf1.format(Math.abs(d) * 100) + '%'; }
if (Math.abs(d) < (now.t === 'pct' ? 0.00005 : 0.0005)) return { text: '= ' + text, cls: '' };
return { text: (d > 0 ? '▲ ' : '▼ ') + text, cls: !pol ? '' : d * pol > 0 ? 'cp-good' : 'cp-bad' };
}
function spark(values, w, h) {
var svg = document.createElementNS(SVG, 'svg');
svg.setAttribute('class', 'cp-spark'); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.setAttribute('aria-hidden', 'true');
var ok = values.filter(function (v) { return v !== null; });
if (ok.length < 2) return svg;
var lo = Math.min.apply(null, ok), hi = Math.max.apply(null, ok), span = hi - lo || 1;
var d = '', pen = false, last = null;
values.forEach(function (v, i) {
if (v === null) { pen = false; return; }
var x = 2 + i * (w - 4) / (values.length - 1), y = h - 3 - (v - lo) / span * (h - 6);
d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true; last = [x, y];
});
var p = document.createElementNS(SVG, 'path');
p.setAttribute('d', d); p.style.fill = 'none'; p.style.stroke = dash.colors[0]; p.style.strokeWidth = '1.5';
var c = document.createElementNS(SVG, 'circle');
c.setAttribute('cx', last[0]); c.setAttribute('cy', last[1]); c.setAttribute('r', 2.2); c.style.fill = dash.colors[0];
svg.append(p, c);
return svg;
}
/* ---------- daftar baris per bagian ---------- */
function R(id, label, pol, extra) { return Object.assign({ id: id, label: label, pol: pol }, extra || {}); }
var SECTIONS = {
financial: function () {
return [{ rows: [R('awo', 'Asset AWO', 0), R('bwo', 'Asset BWO', 0), R('coc:ncl', 'COC / NCL', -1), R('coc:ckpn', 'CKPN', -1),
R('coc:profcoll', 'Proff Coll', -1), R('coc:lor', 'LOR', -1), R('coc:kdk', 'KDK', 0)] }];
},
delinquency: function () {
return ['AWO', 'BWO'].map(function (t) {
return { title: 'Delinquency ' + t, rows: [0, 30, 60, 90].map(function (k) { return R('delq' + t[0] + ':' + k, k + '+ ' + t, -1); }) };
});
},
collectability: function () {
return [{ rows: ['Current', '1-30', '31-60', '61-90', '91-120', '121-150', '151-180', '181 Up'].map(function (n, i) {
return R('col:' + (i + 1), n, i ? -1 : 1);
}).concat([R('col:woin', 'WO In', -1)]) }];
},
movement: function () {
var comps = [['btc', 'BTC', 1], ['lurik', 'Lurik', 1], ['success', movLabel(), 0], ['out30', 'Out 30', 1], ['outnpf', 'Out NPF', 1],
['rollback', 'Rollback', 1], ['stay', 'Stay', 0], ['flow', 'Flow', -1]];
return BUCKETS.map(function (n, i) {
var b = i + 1;
return { title: 'Bucket awal bulan: ' + n, fold: true, rows: [R('mut:' + b + ':sa', 'Saldo awal', 0)].concat(comps.map(function (c) {
return R('mut:' + b + ':' + c[0], c[1], c[2]);
})) };
});
},
lurik: function () {
return BUCKETS.map(function (n, i) {
var b = i + 1, x = { basis: S.baseLurik };
return { title: 'Bucket awal bulan: ' + n, fold: true, rows: [R('lur:' + b + ':total', 'Total tarikan', 0, x),
R('lur:' + b + ':int', 'Internal', 0, x), R('lur:' + b + ':ext', 'Eksternal', 0, x)] };
}).concat([{ title: 'Gabungan bucket awal bulan: ' + lurLabel(), fold: true, openAll: true, rows: [R('lursel:total', 'Total tarikan (gabungan)', 0, { basis: S.baseLurik }),
R('lursel:int', 'Total Internal', 0, { basis: S.baseLurik }), R('lursel:ext', 'Total Eksternal', 0, { basis: S.baseLurik })] }]);
},
regularity: function () {
var steps = [['assign', 'Assign'], ['visit', 'Visit'], ['interaksi', 'Interaksi'], ['ptp', 'PTP'], ['sukses', 'Sukses (bayar / tarik / lunas)']];
return BUCKETS.map(function (n, i) {
var b = i + 1, rows = [R('reg:' + b + ':sa', 'Saldo awal', 0)];
if (b === 1) rows.push(R('reg:1:tt', 'Bahan kerja (TT)', 0));
steps.forEach(function (s) { rows.push(R('reg:' + b + ':' + s[0], s[1], 1)); });
return { title: 'Bucket awal bulan: ' + n, fold: true, rows: rows };
});
},
penyelesaian: function () {
var x = { basis: S.baseRes };
return [0, 30, 60, 90].map(function (k) {
return { title: 'Delq AF ' + k + '+', fold: true, openAll: true, rows: [R('af:' + k, 'Saldo awal AF', 0, x), R('res:' + k, 'Penyelesaian', 1, x),
R('gsa:' + k, 'Growth saldo awal', 0, x), R('gres:' + k, 'Growth penyelesaian', 1, x)] };
});
},
wor: function () {
return [{ title: 'WO', rows: [R('wor:sa', 'Saldo awal WO', 0), R('wor:rec', 'WO Recovery', 1)] },
{ title: 'Breakdown recovery', rows: [R('wor:ext', 'Eksternal', 0), R('wor:int', 'Internal', 0)] }];
},
kpi: function () {
var x = { basis: S.baseKpi };
return [['ALL', 'Semua jabatan'], ['FRONT', 'Front'], ['END', 'End'], ['BCH', 'BCH'], ['ACH', 'ACH']].map(function (j) {
var k = function (n) { return 'kpi:' + j[0] + ':' + n; };
return { title: j[1], fold: true, openAll: j[0] === 'ALL', rows: [R(k('MPE'), 'MPE (jumlah PIC)', 0, x), R(k('CHAMPION 5'), 'Champion 5', 1, x),
R(k('CHAMPION 4'), 'Champion 4', 1, x), R(k('CHAMPION 3'), 'Champion 3', 1, x), R(k('HUNTER'), 'Hunter', -1, x), R(k('OTONG'), 'Otong', -1, x)] };
});
}
};
/* ---------- tabel ---------- */
function table(node, M, ctx, section) {
var oldScroll = node.querySelector('table') ? node.scrollLeft : null;
var t = el('table', 'cp-table'), head = el('thead'), tr = el('tr'), body = el('tbody');
tr.append(el('th', '', 'Indikator · ' + ctx.label));
var extra = ctx.vs && ctx.months.indexOf(ctx.vs) < 0 ? ctx.vs : '';   // pembanding di luar rentang: tambah satu kolom
ctx.months.forEach(function (m) { tr.append(el('th', m === ctx.month ? 'cp-now' : m === ctx.vs ? 'cp-vs' : '', mlabel(m))); });
if (extra) tr.append(el('th', 'cp-vs', 'Pembanding ' + mlabel(extra)));
tr.append(el('th', '', 'Δ vs ' + mlabel(ctx.prev)), el('th', '', 'Tren'));
head.append(tr); t.append(head, body);
var ncols = ctx.months.length + 3 + (extra ? 1 : 0);
function sub(text) {
var r = el('tr', 'cp-sub'), td = el('td'); td.colSpan = ncols; td.append(el('span', '', text)); r.append(td); body.append(r);
}
function toggle(label, key, isOpen, indent, set) {
var b = el('button', 'cp-toggle');
b.type = 'button'; b.style.paddingLeft = indent + 'px'; b.setAttribute('aria-expanded', String(isOpen));
b.append(el('span', 'cp-caret', isOpen ? '▾' : '▸'), el('span', '', label));
b.onclick = function () { if (set.has(key)) set.delete(key); else set.add(key); dash.draw('t-' + section); };
return b;
}
function line(row, o) {
var r = el('tr', o.cls || ''), first = el('td');
first.title = o.label;
if (o.key) first.append(toggle(o.label, o.key, OPEN.has(o.key), o.indent, OPEN));
else { var s = el('span', '', o.label); s.style.paddingLeft = (o.indent + 16) + 'px'; first.append(s); }
var unit = !o.entity && S.mode === 'pct' && !M.den(row.id, row.basis || 'one') ? (row.id.indexOf('kpi:') === 0 ? ' (orang)' : ' (Rp jt)') : '';
if (unit) first.append(el('span', 'cp-base', unit));
r.append(first);
var values = ctx.months.map(function (m) { return cell(M, row, m, o.scope, o.prod, o.total, o.entity); });
var peak = peakIndex(values);
values.forEach(function (c, i) {
var cls = (i === peak ? 'cp-peak ' : '') + (ctx.months[i] === ctx.month ? 'cp-now' : ctx.months[i] === ctx.vs ? 'cp-vs' : '') + (c.base ? ' cp-base' : '');
var td = el('td', cls, show(c));
if (ctx.months[i] === o.markMonth && o.mark) td.className += ' ' + o.mark;
r.append(td);
});
var now = cell(M, row, ctx.month, o.scope, o.prod, o.total, o.entity);
var before = cell(M, row, ctx.prev, o.scope, o.prod, o.total, o.entity);
if (extra) r.append(el('td', 'cp-vs' + (before.base ? ' cp-base' : ''), show(before)));
var growth = row.id.indexOf('g') === 0;
var d = growth ? { text: '', cls: '' } : delta(now, before, row.pol);
r.append(el('td', d.cls, d.text));
var sp = el('td'); sp.append(spark(values.map(function (c) { return c.v; }), 84, 22)); r.append(sp);
body.append(r);
}
function breakdown(row, key) {
var base = !M.den(row.id, row.basis || 'one');
var ref = refMonth(M, row.id, ctx.month);
if (S.prod === 'ALL PROD') {
sub('Per produk · ' + ctx.label);
var products = row.id.indexOf('kpi:') === 0 ? ['R2', 'R4', 'R2+R4'] : ['R2', 'R4', 'HET'];
products.forEach(function (p) {
line(row, { label: p === 'R2+R4' ? 'Gabungan R2 + R4' : p, scope: ctx.scope, prod: p, total: ctx.scope, indent: 18 });
});
}
if (USER.role === 'CABANG') {   // tidak ada tingkat di bawah cabang
if (S.prod !== 'ALL PROD') sub('Tidak ada rincian di bawah tingkat cabang.');
return;
}
var group = entities(M, ctx);
var total = ctx.parent ? { area: ctx.parent } : {};
var list = group.list.map(function (e) {
var c = cell(M, row, ref, e.scope, S.prod, total, true);
return { e: e, v: c.v, any: present(M, row.id, e.scope, S.prod, ctx.months) };
}).filter(function (x) { return x.any; });
if (S.sort === 'attention') {
var dir = row.pol > 0 ? 1 : -1;
list.sort(function (a, b) { if (a.v === null) return 1; if (b.v === null) return -1; return dir * (a.v - b.v); });
}
sub(group.title + (S.mode === 'pct' && base ? ' · kontribusi terhadap total' : '') +
(ref !== ctx.month ? ' · urutan dan warna memakai ' + mlabel(ref) : ''));
if (!list.length) sub('Tidak ada data untuk pilihan ini.');
var ranked = list.map(function (x) { return x.v; }).filter(function (v) { return v !== null; });
var best = null, worst = null;
if (row.pol && !base && S.mode === 'pct' && ranked.length > 2) {
best = row.pol > 0 ? Math.max.apply(null, ranked) : Math.min.apply(null, ranked);
worst = row.pol > 0 ? Math.min.apply(null, ranked) : Math.max.apply(null, ranked);
if (best === worst) best = worst = null;
}
list.forEach(function (x) {
var drill = x.e.area ? key + '>' + x.e.name : null;
line(row, { label: x.e.name, scope: x.e.scope, prod: S.prod, total: total, entity: true, indent: 18, key: drill,
cls: x.e.pick ? 'cp-pick' : '', markMonth: ref, mark: x.v !== null && x.v === best ? 'cp-best' : x.v !== null && x.v === worst ? 'cp-worst' : '' });
if (drill && OPEN.has(drill)) {
var inArea = { area: x.e.area };
M.branches(x.e.area).forEach(function (c) {
var scope = { area: x.e.area, cab: c };
if (!present(M, row.id, scope, S.prod, ctx.months)) return;
line(row, { label: c, scope: scope, prod: S.prod, total: inArea, entity: true, indent: 36 });
});
}
});
}
SECTIONS[section]().forEach(function (g, gi) {
var shown = true;
if (g.title) {
var gkey = section + ':' + gi, gr = el('tr', 'cp-group'), gd = el('td');
if (g.fold) {
var initial = g.openAll || gi === 0;
shown = SHUT.has(gkey) ? !initial : initial;
gd.append(toggle(g.title, gkey, shown, 0, SHUT));
} else gd.textContent = g.title;
var filler = el('td'); filler.colSpan = ncols - 1;
gr.append(gd, filler); body.append(gr);
}
if (!shown) return;
g.rows.forEach(function (row) {
var key = section + '|' + row.id;
line(row, { label: row.label, scope: ctx.scope, prod: S.prod, total: ctx.scope, key: key, indent: 0, cls: 'cp-main' });
if (OPEN.has(key)) breakdown(row, key);
});
});
node.replaceChildren(t);
node.scrollLeft = oldScroll === null ? node.scrollWidth : oldScroll;
}
Object.keys(SECTIONS).forEach(function (s) {
draw('t-' + s, function (node, M, ctx) { table(node, M, ctx, s); });
});
/* ---------- filter ---------- */
function options(sel, list, value, onpick) {
sel.replaceChildren.apply(sel, list.map(function (o) { return new Option(o[1], o[0]); }));
sel.value = value;
sel.onchange = function () { onpick(sel.value); redraw(); };
}
draw('f-area', function (sel, M) {
var list = [['NASIONAL', 'Nasional']].concat(M.areas().map(function (a) { return [a, a]; }));
if (USER.role === 'AREA') list = [[S.area, S.area]];
if (USER.role === 'CABANG') list = [['NASIONAL', areaOf(M, S.cab) || '–']];
options(sel, list, S.area, function (v) { S.area = v; S.cab = '-'; });
sel.disabled = USER.role !== 'HO';
});
draw('f-cab', function (sel, M) {
var list = M.branches(S.area === 'NASIONAL' ? null : S.area);
var all = [['-', 'Semua cabang']].concat(list.map(function (c) { return [c, c]; }));
if (USER.role === 'CABANG') all = [[S.cab, S.cab]];
options(sel, all, S.cab, function (v) { S.cab = v; });
sel.disabled = USER.role === 'CABANG';
});
draw('f-month', function (sel, M, ctx) {
options(sel, M.months('posisi').slice().reverse().map(function (m) { return [m, mlabel(m)]; }), ctx.month, function (v) { S.month = v; });
});
draw('f-vs', function (sel, M, ctx) {
var before = M.months('posisi').filter(function (m) { return m < ctx.month; }).reverse();
var list = [['', 'Bulan sebelumnya (' + mlabel(CE.prevMonth(ctx.month)) + ')']].concat(before.map(function (m) { return [m, mlabel(m)]; }));
options(sel, list, ctx.vs, function (v) { S.vs = v; });
});
draw('f-summary', function (node, M, ctx) {
var unit = S.mode === 'pct' ? 'Persentase' : S.mode === 'amt' ? 'Rp juta' : 'Unit';
node.textContent = [ctx.label, S.prod === 'ALL PROD' ? 'Semua produk' : S.prod, angkeText() || 'Semua AngKe', mlabel(ctx.month) + ' vs ' + mlabel(ctx.prev), unit, S.span + ' bln'].join(' · ');
});
/* ---------- ringkasan ---------- */
function angkeText() { return S.angke === 'ALL' ? '' : 'AngKe ' + S.angke; }
var MOVS = [['btc', 'BTC'], ['lurik', 'Lurik'], ['out30', 'Out 30'], ['outnpf', 'Out NPF'], ['rollback', 'Rollback'], ['stay', 'Stay'], ['flow', 'Flow']];
function movLabel() {
return 'Gabungan: ' + MOVS.filter(function (x) { return S.mov.indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; }).join(' + ');
}
function lurLabel() {
return S.lur.length === BUCKETS.length ? 'semua bucket' : S.lur.map(function (n) { return BUCKETS[n - 1]; }).join(' + ');
}
/* puncak: nilai tertinggi dalam satu baris (netral, bukan tanda baik atau buruk) */
function peakIndex(values) {
var best = -1, lo = null, n = 0;
values.forEach(function (c, i) {
if (c.v === null || c.v === undefined) return;
n++;
if (best < 0 || c.v > values[best].v) best = i;
if (lo === null || c.v < lo) lo = c.v;
});
return n >= 3 && values[best].v > lo ? best : -1;
}
function pickGroup(host, items, key, label, allLabel) {
var box = document.getElementById(host);
if (!box) return;
box.replaceChildren(el('span', 'cp-pick-label', label));
var seg = el('span', 'cp-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', label);
items.forEach(function (it) {
var b = el('button', '', it[1]); b.type = 'button'; b._v = it[0]; b.dataset.pick = key;
b.onclick = function () {
var cur = S[key].slice(), i = cur.indexOf(it[0]);
if (i >= 0) { if (cur.length > 1) cur.splice(i, 1); } else cur.push(it[0]);
S[key] = items.map(function (x) { return x[0]; }).filter(function (v) { return cur.indexOf(v) >= 0; });
syncPicks(); redraw();
};
seg.append(b);
});
box.append(seg);
if (allLabel) {
var all = el('button', 'cp-btn', allLabel); all.type = 'button';
all.onclick = function () { S[key] = items.map(function (x) { return x[0]; }); syncPicks(); redraw(); };
box.append(all);
}
}
function syncPicks() {
var list = document.querySelectorAll('button[data-pick]');
for (var i = 0; i < list.length; i++) list[i].setAttribute('aria-pressed', String(S[list[i].dataset.pick].indexOf(list[i]._v) >= 0));
}
draw('fresh', function (node, M) {
var items = [['DATA', 'posisi'], ['COC', 'coc'], ['KPI', 'kpi']].map(function (x) {
var m = M.months(x[1]);
return el('span', 'cp-chip', x[0] + (m.length ? ' s.d. ' + mlabel(m[m.length - 1]) : ' belum ada'));
});
if (!M.hasAngke) items.push(el('span', 'cp-chip cp-bad', 'Data belum memuat AngKe dan WO Recovery: perbarui data'));
if (['posisi', 'mutasi', 'penyelesaian', 'coc', 'kpi'].some(function (id) { return dash.data(id).truncated; })) {
items.push(el('span', 'cp-chip cp-bad', 'Peringatan: data terbaca sebagian'));
}
node.replaceChildren.apply(node, items);
});
draw('headline', function (node, M, ctx) {
function part(name, id) {
var a = M.pct(id, ctx.month, ctx.scope, S.prod, 'one'), b = M.pct(id, ctx.prev, ctx.scope, S.prod, 'one');
if (a === null) return name + ' belum ada data';
if (b === null) return name + ' ' + fPct(a);
var d = (a - b) * 100;
return name + ' ' + fPct(a) + ' (' + (Math.abs(d) < 0.005 ? 'tetap' : (d > 0 ? 'naik ' : 'turun ') + nf2.format(Math.abs(d)) + ' poin') + ')';
}
node.textContent = 'Per ' + mlabel(ctx.month) + ', ' + ctx.label + (S.prod === 'ALL PROD' ? '' : ' produk ' + S.prod) + (angkeText() ? ' (' + angkeText() + ')' : '') + ': ' +
part('0+ BWO', 'delqB:0') + ', ' + part('30+ BWO', 'delqB:30') + ', dan ' + part('90+ BWO', 'delqB:90') + ' dibanding ' + mlabel(ctx.prev) + '.';
});
draw('tiles', function (node, M, ctx) {
var specs = [['COC / NCL', 'coc:ncl', -1, 'cp-tile-top'], ['CKPN', 'coc:ckpn', -1, 'cp-tile-top'], ['Asset BWO', 'bwo', 0, 'cp-tile-top'],
['0+ BWO', 'delqB:0', -1], ['30+ BWO', 'delqB:30', -1], ['60+ BWO', 'delqB:60', -1], ['90+ BWO', 'delqB:90', -1]];
node.replaceChildren.apply(node, specs.map(function (s) {
var id = s[1], month = ctx.month, note = mlabel(month);
if (id.indexOf('coc') === 0) {
month = refMonth(M, id, ctx.month);
note = month === ctx.month ? mlabel(month) : mlabel(month) + ' (COC ' + mlabel(ctx.month) + ' belum ada)';
}
var prev = ctx.vs || CE.prevMonth(month);
var late = prev >= month;   // data COC tertinggal: pembanding harus lebih lama dari bulan yang ditampilkan
var at = function (m) { return metric(M, id, m, ctx.scope, S.prod); };
var now = at(month), d = delta(now, at(prev), s[2]);
var card = el('div', s[3] ? 'cp-card ' + s[3] : 'cp-card');
var value = el('div', 'cp-tile-value', show(now));
if (now.v !== null && now.t !== 'pct') value.append(el('span', 'cp-tile-unit', unitName(now.t)));
card.append(el('div', 'cp-tile-label', s[0] + ' · ' + note), value);
if (angkeText() && id.indexOf('coc') === 0) card.append(el('div', 'cp-tile-sub', 'Tidak terpengaruh Kategori AngKe.'));
if (S.mode === 'ctr' && id.indexOf('coc') === 0) {
card.append(el('div', 'cp-tile-sub', 'Data COC tidak memiliki jumlah unit.'));
return card;
}
var line = el('div', 'cp-tile-sub');
if (late) line.textContent = 'Pilih pembanding sebelum ' + mlabel(month) + '.';
else line.append(el('span', d.cls, d.text), document.createTextNode(' vs ' + mlabel(prev)));
card.append(line);
card.append(spark(CE.window(month, 12).map(function (m) { return at(m).v; }), 140, 28));
return card;
}));
});
/* ---------- grafik tren ---------- */
draw('trend', function (node, M, ctx) {
var t = S.mode === 'pct' ? 'pct' : S.mode === 'amt' ? 'jt' : 'n';
var fmt = function (v) { return show({ v: v, t: t }); };
var series = [0, 30, 60, 90].map(function (k, i) {
return { name: k + '+', color: dash.colors[i % dash.colors.length],
values: ctx.months.map(function (m) { return metric(M, 'delqB:' + k, m, ctx.scope, S.prod).v; }) };
});
var legend = el('div', 'cp-legend');
if (t !== 'pct') legend.append(el('span', 'cp-tile-sub', 'Satuan: ' + unitName(t)));
series.forEach(function (s) {
var item = el('span'), sw = el('span', 'cp-swatch'); sw.style.background = s.color;
item.append(sw, document.createTextNode(s.name + ' BWO ' + fmt(s.values[s.values.length - 1])));
legend.append(item);
});
node.replaceChildren(legend);
var W = Math.max(node.clientWidth, 280), H = 230, m = { l: t === 'pct' ? 46 : 62, r: 14, t: 8, b: 22 };
var all = series.reduce(function (a, s) { return a.concat(s.values.filter(function (v) { return v !== null; })); }, []);
if (!all.length) { node.append(el('p', 'cp-note', 'Tidak ada data untuk pilihan ini.')); return; }
var x = d3.scalePoint().domain(ctx.months).range([m.l, W - m.r]);
var y = d3.scaleLinear().domain([0, d3.max(all) * 1.08 || 1]).nice().range([H - m.b, m.t]);
var svg = d3.select(node).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
.attr('aria-label', 'Garis tren delinquency BWO 0+, 30+, 60+, dan 90+ per bulan dalam ' + (unitName(t) || 'persentase'));
y.ticks(5).forEach(function (v) {
svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)).style('stroke', 'var(--cds-chart-grid)');
svg.append('text').attr('x', m.l - 6).attr('y', y(v) + 4).attr('text-anchor', 'end').text(t === 'pct' ? nf1.format(v * 100) + '%' : nf0.format(t === 'jt' ? v / 1e6 : v));
});
var step = Math.ceil(ctx.months.length / Math.max(1, Math.floor((W - m.l) / 52)));
ctx.months.forEach(function (mm, i) {
if ((ctx.months.length - 1 - i) % step) return;
svg.append('text').attr('x', x(mm)).attr('y', H - 5).attr('text-anchor', i === ctx.months.length - 1 ? 'end' : 'middle').text(mlabel(mm));
});
series.forEach(function (s) {
var path = d3.line().defined(function (v) { return v !== null; }).x(function (v, i) { return x(ctx.months[i]); }).y(function (v) { return y(v); });
svg.append('path').attr('d', path(s.values)).style('fill', 'none').style('stroke', s.color).style('stroke-width', 2);
});
var cursor = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('display', 'none');
var tip = el('div', 'cp-tip'); tip.hidden = true; node.append(tip);
svg.on('pointermove pointerdown', function (event) {
var px = d3.pointer(event)[0];
var i = Math.max(0, Math.min(ctx.months.length - 1, Math.round((px - m.l) / (x.step() || 1))));
var cx = x(ctx.months[i]);
cursor.attr('x1', cx).attr('x2', cx).style('display', null);
tip.replaceChildren(el('strong', '', mlabel(ctx.months[i])));
series.forEach(function (s) { tip.append(el('div', '', s.name + ' BWO: ' + fmt(s.values[i]) + (t === 'pct' ? '' : ' ' + unitName(t)))); });
tip.hidden = false;
tip.style.left = Math.max(0, cx + 10 + tip.offsetWidth > W ? cx - tip.offsetWidth - 10 : cx + 10) + 'px';
tip.style.top = '40px';
}).on('pointerleave', function () { tip.hidden = true; cursor.style('display', 'none'); });
});
/* ---------- peringkat ---------- */
var RANK_POL = { 'col:1': 1, 'res:0': 1, 'reg:1:assign': 1, 'reg:1:sukses': 1 };
function rankMonth(M, ctx) { return refMonth(M, S.rank, ctx.month); }
draw('rank-note', function (node, M, ctx) {
var how = S.mode === 'pct' ? 'urut dari yang paling perlu perhatian' : S.mode === 'amt' ? 'Rp juta, urut dari nilai terbesar' : 'unit, urut dari jumlah terbanyak';
node.textContent = (ctx.parent ? 'Cabang di ' + ctx.parent : 'Antar area') + ' · ' + mlabel(rankMonth(M, ctx)) +
' · ' + how + (angkeText() && S.rank.indexOf('coc:') === 0 ? ' · COC tidak terpengaruh Kategori AngKe' : '') + '. Klik untuk memfilter.';
});
draw('rank', function (node, M, ctx) {
var month = rankMonth(M, ctx), pol = RANK_POL[S.rank] || -1, isPct = S.mode === 'pct';
var at = function (scope) { return metric(M, S.rank, month, scope, S.prod); };
var list = entities(M, ctx).list.map(function (e) { return { e: e, v: at(e.scope).v }; })
.filter(function (x) { return x.v !== null; });
list.sort(function (a, b) { return isPct ? pol * (a.v - b.v) : b.v - a.v; });
var max = Math.max.apply(null, list.map(function (x) { return Math.abs(x.v); }).concat([1e-9]));
var whole = at(ctx.parent ? { area: ctx.parent } : {});
var avg = isPct ? whole.v : null;   // nilai nominal dipengaruhi besar portofolio: tanpa tanda merah
var rows = list.map(function (x) {
var b = el('button', 'cp-bar'); b.type = 'button';
if (x.e.pick) b.setAttribute('aria-current', 'true');
var track = el('span'), bar = el('i');
bar.style.width = (Math.abs(x.v) / max * 100) + '%';
bar.style.background = avg !== null && (x.v - avg) * pol < 0 ? 'var(--color-bad)' : dash.colors[0];
track.append(bar);
b.append(el('span', '', x.e.name), track, el('b', '', show({ v: x.v, t: whole.t })));
b.title = x.e.name;
b.onclick = function () { if (x.e.area) { S.area = x.e.area; S.cab = '-'; } else { S.area = ctx.parent; S.cab = x.e.name; } redraw(); };
return b;
});
if (avg !== null && list.length) rows.unshift(el('div', 'cp-note', 'Rata-rata ' + (ctx.parent || 'nasional') + ': ' + fPct(avg) + '. Batang merah lebih buruk dari rata-rata.'));
if (!isPct && whole.v !== null && list.length) rows.unshift(el('div', 'cp-note', 'Total ' + (ctx.parent || 'nasional') + ': ' + show(whole) + ' ' + unitName(whole.t) + '.'));
if (!list.length) rows = [el('p', 'cp-note', S.mode === 'ctr' && S.rank.indexOf('coc:') === 0
? 'Data COC tidak memiliki jumlah unit. Pilih Persentase atau Rp juta.' : 'Tidak ada data untuk pilihan ini.')];
node.replaceChildren.apply(node, rows);
});
/* ---------- keterangan data yang belum masuk ---------- */
[['miss-coc', 'coc', 'COC'], ['miss-kpi', 'kpi', 'KPI']].forEach(function (x) {
draw(x[0], function (node, M, ctx) {
var months = M.months(x[1]), has = months.indexOf(ctx.month) >= 0;
node.hidden = false;
node.textContent = (has ? '' : 'Data ' + x[2] + ' ' + mlabel(ctx.month) + ' belum tersedia' +
(months.length ? ' (terakhir ' + mlabel(months[months.length - 1]) + '). ' : '. ')) +
(angkeText() ? 'Angka ' + x[2] + ' tidak terpengaruh Kategori AngKe.' : '');
});
});
/* ---------- tombol ---------- */
function each(sel, fn) { var list = document.querySelectorAll(sel); for (var i = 0; i < list.length; i++) fn(list[i]); }
function sync() {
each('.cp button[data-key]', function (b) { b.setAttribute('aria-pressed', String(S[b.dataset.key] === b.dataset.val)); });
each('.cp button[data-tab]', function (b) { b.setAttribute('aria-selected', String(S.tab === b.dataset.tab)); });
each('.cp [data-panel]', function (p) { p.hidden = p.dataset.panel !== S.tab; });
each('#f-prod', function (s) { s.value = S.prod; });
each('#f-angke', function (s) { s.value = S.angke; });
syncPicks();
each('#rank-metric', function (s) { s.value = S.rank; });
}
each('.cp button[data-key]', function (b) {
b.addEventListener('click', function () { S[b.dataset.key] = b.dataset.val; sync(); redraw(); });
});
each('.cp button[data-tab]', function (b) {
b.addEventListener('click', function () {
S.tab = b.dataset.tab; sync(); dash.draw('t-' + S.tab); dash.draw('miss-coc'); dash.draw('miss-kpi');
dash.setLink('tab-' + S.tab);
});
});
each('#f-prod', function (s) { s.addEventListener('change', function () { S.prod = s.value; redraw(); }); });
each('#f-angke', function (s) { s.addEventListener('change', function () { S.angke = s.value; redraw(); }); });
each('#rank-metric', function (s) { s.addEventListener('change', function () { S.rank = s.value; dash.draw('rank'); dash.draw('rank-note'); }); });
each('#f-reset', function (b) {
b.addEventListener('click', function () { var tab = S.tab; Object.assign(S, DEF); S.tab = tab; OPEN.clear(); SHUT.clear(); sync(); redraw(); });
});
each('#collapse-all', function (b) { b.addEventListener('click', function () { OPEN.clear(); redraw(); }); });
window.addEventListener('beforeprint', function () { each('.cp [data-panel]', function (p) { p.hidden = false; }); redraw(); });
window.addEventListener('afterprint', function () { sync(); redraw(); });
/* filter bisa dikecilkan; di layar pendek (HP posisi horizontal) langsung kecil */
var shortScreen = window.matchMedia ? window.matchMedia('(max-height: 520px)') : null;
var filtersMin = !!(shortScreen && shortScreen.matches);
function setFiltersMin(v) {
filtersMin = v;
each('#filters', function (n) { n.classList.toggle('is-min', v); });
each('#f-toggle', function (b) { b.setAttribute('aria-expanded', String(!v)); });
}
each('#f-toggle', function (b) { b.addEventListener('click', function () { setFiltersMin(!filtersMin); }); });
if (shortScreen && shortScreen.addEventListener) shortScreen.addEventListener('change', function (e) { setFiltersMin(e.matches); });
setFiltersMin(filtersMin);
/* dipanggil setelah login: filter awal mengikuti ROLE */
window.setUser = function (u) {
USER = u;
DEF.area = u.role === 'AREA' ? u.entitas : 'NASIONAL';
DEF.cab = u.role === 'CABANG' ? u.entitas : '-';
var tab = S.tab;
Object.assign(S, DEF); S.tab = tab;
OPEN.clear(); SHUT.clear();
document.body.setAttribute('data-role', u.role);
sync();
};
window.drawAll = redraw;
var fromLink = String(location.hash || '').replace('#tab-', '');
if (SECTIONS[fromLink]) S.tab = fromLink;
pickGroup('mov-pick', MOVS, 'mov', 'Komponen untuk baris Gabungan:');
pickGroup('lur-pick', BUCKETS.map(function (n, i) { return [i + 1, n]; }), 'lur', 'Bucket awal bulan untuk baris Gabungan:', 'Semua bucket');
sync();
