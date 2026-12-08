/* STO Recovery App – Gandhinagar Division · version 2 · Developed by Mehul Ranavasiya */
var APP_VER = '2.43', API_NEED = '2.43';   // API_NEED = version of Code.gs this app needs
var API_URL = (window.APP_CONFIG && window.APP_CONFIG.apiUrl) || '';
var S = { meta: null, role: '', unit: '', sto: '', pin: '', by: '', d: null, stack: [], screen: '', head: null, cur: null,
          catF: '', ledF: 'todo', listMode: 'rec', listF: 'all', catSel: '', recMode: '', actType: '', fld: {} };
var R = { rkBy: 'amt', pm: 'rec', data: null, tab: 'ov', unit: 'all', type: 'all', act: 'all', per: 'month', recView: 'unit', showAll: false };

/* ---------------- helpers ---------------- */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function inr(n) { n = Number(n) || 0; return Math.round(n).toLocaleString('en-IN'); }
function short(n) { n = Number(n) || 0; if (n >= 1e7) return (n / 1e7).toFixed(2) + ' Cr'; if (n >= 1e5) return (n / 1e5).toFixed(2) + ' L'; return inr(n); }
function dmy(s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : s; }
function store(k, v) { try { localStorage.setItem('rec2_' + k, v); } catch (e) {} }
function recall(k) { try { return localStorage.getItem('rec2_' + k) || ''; } catch (e) { return ''; } }
function busy(on) { $('loading').classList.toggle('hide', !on); }
function toast(t) { var e = $('toast'); if (!e) return; e.textContent = t; e.classList.remove('hide'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.add('hide'); }, 2800); }
function stepShort(s) { if (!s) return ''; var i = s.indexOf('('); return i > 8 ? s.slice(0, i).trim() : s; }
function cases(n) { return n + (n === 1 ? ' case' : ' cases'); }
function shortU(u) { var m = String(u).match(/(\d+)/); return m ? 'G-' + m[1] : u; }
function daysAgo(iso) { if (!iso || !S.d) return null; return Math.round((new Date(S.d.today + 'T12:00:00') - new Date(iso.slice(0, 10) + 'T12:00:00')) / 864e5); }
function todayIso() { return S.d ? S.d.today : new Date().toISOString().slice(0, 10); }
function numVal(id) { return $(id).value.replace(/[,\s]/g, ''); }
function isNum(v) { return /^\d+(\.\d+)?$/.test(v); }
function ic(n, c) { return '<svg class="ic' + (c ? ' ' + c : '') + '"><use href="#i-' + n + '"/></svg>'; }
function ringSvg(p, size) {
  size = size || 38; var c = 94.2, d = Math.max(0, Math.min(1, p)) * c;
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 38 38"><circle cx="19" cy="19" r="15" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="5"/>' +
    '<circle cx="19" cy="19" r="15" fill="none" stroke="#E2B456" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + d.toFixed(1) + ' ' + c + '" transform="rotate(-90 19 19)"/></svg>';
}

/* ---------------- server ---------------- */
function api(fn) {
  var args = [].slice.call(arguments, 1);
  if (S.staff) {                                           // staff: every save carries the staff ID; reads use the staff role
    args = args.map(function (a) { return a && typeof a === 'object' && !Array.isArray(a) && 'pin' in a ? Object.assign({}, a, { staff: S.staff.id }) : a; });
    if ((fn === 'getCases' || fn === 'getHistory' || fn === 'getSetoff') && args[args.length - 1] === 'sto') args[args.length - 1] = 'staff|' + S.staff.id;
  }
  if (!API_URL || /PASTE_WEB_APP_URL/.test(API_URL)) return Promise.reject('App link not set. Ask the Division office (config.js).');
  return fetch(API_URL, { method: 'POST', credentials: 'omit', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args }) })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (!j.ok) throw { server: j.error }; return j.data; })
    .catch(function (e) { throw (e && e.server) ? e.server : 'Cannot reach the server. Please check internet and try again.'; });
}

/* ---------------- navigation ---------------- */
var VIEWS = ['sStart', 'sLogin', 'sRole', 'sHome', 'sCat', 'sCatForm', 'sLedger', 'sList', 'sRec', 'sAct', 'sCase', 'sAdmin', 'sDash', 'sOff', 'sRev', 'sLists', 'sCorr',
             'sStaffLogin', 'sStaff', 'sAlloc', 'sNewMon', 'sWork', 'sCmp', 'sSo', 'sSoG', 'sSoF', 'sSoRep'];
var REFRESH = {
  sHome: function () { renderHome(); }, sCat: function () { renderCat(); }, sLedger: function () { renderLedger(); },
  sList: function () { renderList(); }, sCase: function () { if (S.cur) openCase(S.cur.demandId, true); }, sDash: function () { renderReport(); },
  sAlloc: function () { renderAlloc(); }, sStaff: function () { if (!STF.edit) renderStaff(); },
  sSo: function () { renderSo(); }, sSoG: function () { renderSoG(); }
};
/** head: {mode:'hero'|'heroSm'|'bar', t, s, k(kpis html)} */
function show(id, head, opt) {
  opt = opt || {};
  if (opt.reset) S.stack = opt.reset;
  else if (!opt.noPush && S.screen && S.screen !== id) S.stack.push({ id: S.screen, head: S.head });
  VIEWS.forEach(function (v) { $(v).classList.toggle('hide', v !== id); });
  S.screen = id; S.head = head || { mode: 'bar', t: 'STO Recovery', s: '' };
  setHead(S.head);
  if (!opt.keepScroll) window.scrollTo(0, 0);
}
function setHead(h) {
  var hero = h.mode === 'hero' || h.mode === 'heroSm';
  $('topBar').classList.toggle('big', hero); document.body.classList.toggle('st', hero);
  $('heroBox').classList.toggle('hide', !hero); $('heroBox').classList.toggle('sm', h.mode === 'heroSm');
  $('tbRow').classList.toggle('hide', hero);
  if (hero) { $('heroT').textContent = h.t || ''; $('heroS').textContent = h.s || ''; }
  else {
    $('title').classList.toggle('wi', !!h.ic);
    $('title').innerHTML = h.ic ? '<svg class="hic"><use href="#icoDash"/></svg><span>' + esc(h.t) + '<small>' + esc(h.s || '') + '</small></span>'
      : esc(h.t) + '<small>' + esc(h.s || '') + '</small>';
  }
  $('kpis').innerHTML = h.k || ''; $('kpis').classList.toggle('hide', !h.k);
}
function goBack() {
  var p = S.stack.pop();
  if (!p) { if (S.screen !== 'sStart') toStart(); return; }
  show(p.id, p.head, { noPush: true });
  if (REFRESH[p.id]) REFRESH[p.id]();
}
function toStart() {
  show('sStart', { mode: 'hero', t: 'Recovery – ' + ((S.meta && S.meta.division) || 'Gandhinagar Division'), s: 'Choose how you want to open the app' }, { reset: [] });
}

/* ---------------- start ---------------- */
function init() {
  var saved = null; try { saved = JSON.parse(recall('meta') || 'null'); } catch (e) {}
  if (saved && saved.units) startWith(saved); else { busy(true); toStart(); }
  api('getMeta').then(function (m) {
    busy(false); store('meta', JSON.stringify(m));
    var first = !S.meta; S.meta = m; fillSelects();
    if (first) startWith(m);
  }).catch(function (e) { busy(false); if (!S.meta) { toStart(); toast(String(e)); } });
  var rep = null; try { rep = JSON.parse(recall('report') || 'null'); } catch (e) {}
  if (rep) startPct(rep);
  api('getReport', '').then(function (r) { store('report', JSON.stringify(r)); startPct(r); if (S.screen === 'sDash' && R.data && R.data.month === r.month) { R.data = r; renderReport(); } }).catch(function () {});
}
function startWith(m) { S.meta = m; fillSelects(); toStart(); }
function startPct(r) {
  var G = totals(r.rows, 'all', 'all'), t = G.pending * r.targetPct / 100;
  var p = t ? G.recovered * 100 / t : 0;
  $('startPct').innerHTML = t ? '<b>' + p.toFixed(1) + '%</b>of target' : '';
  $('startBar').classList.toggle('hide', !t); $('startBar').firstChild.style.width = Math.min(100, Math.max(p, p > 0 ? 2 : 0)) + '%';
}
function fillSelects() {
  var m = S.meta, opts = m.units.map(function (u) { return '<option>' + esc(u.name) + '</option>'; }).join('');
  var keepU = $('unit').value || recall('unit');
  $('unit').innerHTML = '<option value="">-- Select Unit --</option>' + opts;
  if (keepU && m.units.some(function (x) { return x.name === keepU; })) $('unit').value = keepU;
  fillSto(); var s = recall('sto'); if (s) { $('sto').value = s; pinBox(); }
  if (!$('by').value) $('by').value = recall('by');
  $('ru').innerHTML = opts; $('admUnit').innerHTML = opts;
  var ru = recall('ru'); if (ru) $('ru').value = ru;
}
function fillSto() {
  var u = S.meta.units.find(function (x) { return x.name === $('unit').value; });
  $('sto').innerHTML = '<option value="">-- Select STO --</option>' + (u ? u.stos.map(function (s) { return '<option>' + esc(s.name) + '</option>'; }).join('') : '');
  pinBox();
}
function pinBox() {
  var u = S.meta.units.find(function (x) { return x.name === $('unit').value; });
  var s = u && u.stos.find(function (x) { return x.name === $('sto').value; });
  $('pinWrap').classList.toggle('hide', !(s && s.hasPin));
  byBox();
}

/* ---------------- STO login & data ---------------- */
function ckey(u, s) { return 'cases_' + u + '|' + s; }
function cacheGet(u, s, pin) { try { var o = JSON.parse(localStorage.getItem('rec2_' + ckey(u, s)) || 'null'); return o && o.pin === pin ? o.data : null; } catch (e) { return null; } }
function cachePut() { if (S.role !== 'sto' || S.staff) return; try { localStorage.setItem('rec2_' + ckey(S.unit, S.sto), JSON.stringify({ pin: S.pin, data: S.d })); } catch (e) {} }
function loginSto() {
  var unit = $('unit').value, sto = $('sto').value, known = stoNameKnown(), by = known || $('by').value.replace(/\s+/g, ' ').trim(), pin = $('pin').value;
  $('loginErr').textContent = '';
  if (!unit || !sto) { $('loginErr').textContent = 'Please select Unit and STO.'; return; }
  if (by.length < 3) { $('loginErr').textContent = 'Please enter your name (asked only once).'; return; }
  store('unit', unit); store('sto', sto); if (!known) store('by', by);
  S.role = 'sto'; S.unit = unit; S.sto = sto; S.pin = pin; S.by = by; S.staff = null; S.nmSeen = false;
  var saved = cacheGet(unit, sto, pin);
  if (saved) { S.d = saved; goHome(); syncNote('Refreshing latest data…'); } else busy(true);
  api('getCases', unit, sto, pin, 'sto').then(function (d) {
    busy(false); syncNote(''); S.d = d;
    if (d.stoName) { S.by = d.stoName; if (d.stoName !== known) metaSetName(unit, sto, d.stoName); }
    else api('setStoName', unit, sto, pin, by).then(function (r) { S.d.stoName = r.name; metaSetName(unit, sto, r.name); cachePut(); }).catch(function () {});
    cachePut();
    if (!saved) goHome(); else if (REFRESH[S.screen]) REFRESH[S.screen]();
    if (saved && S.screen === 'sHome' && d.newMonth && !S.nmSeen) openNewMon();
  }).catch(function (e) {
    busy(false);
    if (saved) syncNote('Could not refresh – showing data saved on this phone.');
    else { S.role = ''; $('loginErr').textContent = e; }
  });
}
function syncNote(t) { var e = $('syncHome'); e.textContent = t; e.classList.toggle('hide', !t); }
function openLogin() { show('sLogin', { mode: 'bar', t: 'STO Login', s: (S.meta && S.meta.division) || 'Gandhinagar Division' }); }
function openRoleLogin() { setRole(ROLE); show('sRole', { mode: 'bar', t: 'Monitoring Officers Login', s: (S.meta && S.meta.division) || 'Gandhinagar Division' }); }
function logout() {
  if (S.staff) { S.staff = null; S.pin = ''; S.role = ''; S.d = null; S.by = ''; toStart(); return; }
  S.rep = null; S.role = ''; S.d = null; toStart(); show('sLogin', { mode: 'bar', t: 'STO Login', s: S.meta.division }); }
function goHome() {
  show('sHome', { mode: 'heroSm', t: S.unit + ' · ' + S.sto, s: S.by + ' · ' + S.d.monthLabel }, { reset: [{ id: 'sStart', head: { mode: 'hero', t: 'Recovery – ' + S.meta.division, s: 'Choose how you want to open the app' } }] });
  renderHome();
  if (!S.staff && S.d.newMonth && !S.nmSeen) openNewMon();
}
function work() { return S.d.cases.filter(function (c) { return c.cat === 'Recoverable'; }); }
function checkedToday(c) { return c.ledgerOn && c.ledgerOn.slice(0, 10) === S.d.today; }
function caseById(id) { return S.d.cases.find(function (c) { return c.demandId === id; }); }
function replaceCase(n) { var i = S.d.cases.findIndex(function (c) { return c.demandId === n.demandId; }); if (i >= 0) { n.actsMonth = S.d.cases[i].actsMonth; if (n.alloc == null && S.d.cases[i].alloc) { n.alloc = S.d.cases[i].alloc; n.allocName = S.d.cases[i].allocName; } S.d.cases[i] = n; } cachePut(); return n; }
/* Active / Cancelled filter (STO screens) – Active by default */
function tyNow() { if (!S.ty) S.ty = recall('ty') || 'A'; return S.ty; }
function tyOk(c) { var t = tyNow(); return t === 'all' || (t === 'C') === (c.type === 'Cancelled'); }
function setTy(t, fn) { S.ty = t; store('ty', t); window[fn](); }
function tySeg(scr, base, fn, pend) {
  var t = tyNow(), a = base.filter(function (c) { return c.type !== 'Cancelled'; }), cn = base.length - a.length;
  function lab(k, n, list) { var p = pend ? list.filter(pend).length : 0; return p ? '<i class="tyd" title="pending">' + p + '</i>' : n; }
  var can = base.filter(function (c) { return c.type === 'Cancelled'; });
  $('ty_' + scr).innerHTML = [['A', 'Active', lab('A', a.length, a)], ['C', 'Cancelled', lab('C', cn, can)], ['all', 'All', lab('all', base.length, base)]].map(function (x) {
    return '<button class="' + (t === x[0] ? 'on' : '') + '" onclick="setTy(\'' + x[0] + '\',\'' + fn + '\')">' + x[1] + ' <b>' + x[2] + '</b></button>'; }).join('');
}
/* "My standing" – the STO's position in the Division */
function loadStanding() {
  if (S.rep && Date.now() - S.repAt < 300000) { renderStanding(); return; }
  if (!S.rep) { try { var c = JSON.parse(recall('report') || 'null'); if (c && c.rows) { S.rep = c; S.repAt = 0; renderStanding(); } } catch (e) {} }
  api('getReport', '').then(function (r) { S.rep = r; S.repAt = Date.now(); store('report', JSON.stringify(r)); if (S.screen === 'sHome') renderStanding(); }).catch(function () {});
}
function setStBy(v, ev) { if (ev) ev.stopPropagation(); S.stBy = v; store('stBy', v); renderStanding(); }
function renderStanding() {
  var el = $('myStand'), r = S.rep; if (!r || !r.rows) { el.classList.add('hide'); return; }
  var by = S.stBy || recall('stBy') || 'amt', A = by === 'amt';            // rank by Amount recovered (default) or % of target
  var val = function (x) { return A ? x.recovered : x.pct; };
  var L = stoRank(r).sort(function (a, b) { return val(b) - val(a) || b.recovered - a.recovered; }), i = -1;
  L.forEach(function (x, k) { if (x.unit === S.unit && x.sto === S.sto) i = k; });
  if (i < 0) { el.classList.add('hide'); return; }
  var me = L[i], n = L.length, ahead = function (list) { return 1 + list.filter(function (x) { return val(x) > val(me) + 1e-9; }).length; };
  var rk = ahead(L), U = L.filter(function (x) { return x.unit === S.unit; }), ur = ahead(U);
  var uRec = U.reduce(function (a, x) { return a + x.recovered; }, 0), uTg = U.reduce(function (a, x) { return a + x.target; }, 0), uAvg = uTg ? uRec * 100 / uTg : 0, uAvgAmt = U.length ? uRec / U.length : 0;
  var need = function (o) { return Math.max(0, Math.ceil(A ? o.recovered - me.recovered : o.pct / 100 * me.target - me.recovered) + 1); }, gap;
  if (rk === 1) gap = me.recovered > 0 ? ic('trophy') + ' <b>You are leading the Division</b> – keep it up!' : 'Record your first recovery to get on the board';
  else if (rk > 5 && !(val(L[4]) > val(me))) gap = 'Record a recovery to move up the board';
  else if (rk > 5) gap = 'Only <b>&#8377;' + short(need(L[4])) + '</b> more to reach the <b>Top 5</b>';
  else { var ab = L[rk - 2]; gap = '<b>&#8377;' + short(need(ab)) + '</b> more to overtake <b>#' + (rk - 1) + '</b> (' + esc(ab.sto) + ' · ' + esc(shortU(ab.unit)) + ')'; }
  var top = Math.max(L[0].recovered, 1), w = function (x) { return Math.min(100, A ? x * 100 / top : x).toFixed(1); };
  var won = r.som && r.som.top && r.som.top[0] && r.som.top[0].unit === S.unit && r.som.top[0].sto === S.sto;
  el.classList.remove('hide');
  el.innerHTML = (won ? '<div class="msW">' + TROPHY + '<span>You were <b>STO of the Month</b> for ' + esc(r.som.monthLabel) + '</span></div>' : '') +
    '<div class="msT"><div class="msR"><span>Rank</span><b>' + rk + '</b><em>of ' + n + '</em></div><div class="msB">' +
    '<div class="msH"><span class="msK">My standing · ' + esc(r.monthLabel) + '</span><span class="msS"><button class="' + (A ? 'on' : '') + '" onclick="setStBy(\'amt\',event)">&#8377; Amount</button><button class="' + (A ? '' : 'on') + '" onclick="setStBy(\'pct\',event)">% Target</button></span></div>' +
    (A ? '<div class="msL"><span>You</span><b>&#8377;' + short(me.recovered) + '</b><em>' + me.pct.toFixed(1) + '% of target</em></div><div class="bar g"><i style="width:' + w(me.recovered) + '%"></i></div>' +
         '<div class="msL"><span>' + esc(shortU(S.unit)) + ' avg</span><b>&#8377;' + short(uAvgAmt) + '</b><em>Rank ' + ur + ' of ' + U.length + ' in Unit</em></div><div class="bar"><i style="width:' + w(uAvgAmt) + '%"></i></div>'
       : '<div class="msL"><span>You</span><b>' + me.pct.toFixed(1) + '%</b><em>of target · &#8377;' + short(me.recovered) + '</em></div><div class="bar g"><i style="width:' + w(me.pct) + '%"></i></div>' +
         '<div class="msL"><span>' + esc(shortU(S.unit)) + ' average</span><b>' + uAvg.toFixed(1) + '%</b><em>Rank ' + ur + ' of ' + U.length + ' in Unit</em></div><div class="bar"><i style="width:' + w(uAvg) + '%"></i></div>') +
    '</div></div><div class="msG">' + gap + '</div>';
}
function renderToday() {
  var el = $('todayW'); if (!S.d || !S.d.cases) { el.classList.add('hide'); return; }
  var w = work(), F = (S.meta && S.meta.freshDays) || 7, SD = S.d.setoffDays || 3, today = S.d.today, cut3 = sinceCut3();
  var so = soSum();
  var na = w.filter(function (c) { var l = lastAct(c); return !l || l < cut3; }).sort(function (a, b) { return b.balance - a.balance; });
  var pc = 0; S.d.cases.forEach(function (c) { if (c.catStatus === 'decide' || c.catStatus === 'confirm') pc++; });
  var items = [
    { k: 'r', t: 'Ledger set-off', s: !so ? 'Loading…' : so.n ? so.n + ' GSTIN' + (so.n > 1 ? 's' : '') + ' · ₹' + short(so.amt) + ' can be set off now' : 'Nothing to set off', n: so ? so.n : 0, go: "S.soTab='open';openSetoff()" },
    { k: 'y', t: 'No action for 3 months', s: na.length ? na.length + ' case' + (na.length > 1 ? 's' : '') + ' · biggest ₹' + short(na[0].balance) + ' – ' + esc(na[0].name) : 'Every case has an action in the last 3 months', n: na.length, go: "S.ty='all';S.since=3;openList('act');S.listF='since';renderList()" }];
  if (so && so.re) items.splice(1, 0, { k: 'a', t: 'Reasons to re-confirm', s: so.re + ' GSTIN' + (so.re > 1 ? 's' : '') + ' · reason older than a month', n: so.re, go: "S.soTab='open';openSetoff()" });
  if (!S.d.locked) items.push({ k: 'g', t: 'Confirm categories', s: pc ? pc + ' case' + (pc > 1 ? 's' : '') + ' to confirm / decide' : 'All ' + S.d.cases.length + ' cases done', n: pc, go: 'openCat()' });
  var done = items.filter(function (x) { return !x.n; }).length;
  el.classList.remove('hide');
  el.innerHTML = '<div class="twH"><span class="ib sm" style="flex:none">' + ic('check') + '</span><div><b>Today\'s work</b><span>' + esc(new Date(today).toLocaleDateString('en-GB', { weekday: 'long' })) + ', ' + dmy(today) + '</span></div><div class="ring"><b>' + done + '</b> of ' + items.length + ' done</div></div>' +
    '<div class="twBar"><i style="width:' + Math.round(done * 100 / items.length) + '%"></i></div>' +
    items.map(function (x) { return '<div class="twI' + (x.n ? '' : ' done') + '"' + (x.n ? ' onclick="' + x.go + '"' : '') + '><span class="dt ' + (x.n ? x.k : 'g') + '"></span><div class="tx"><b>' + x.t + '</b><small>' + x.s + '</small></div><span class="n">' + (x.n ? x.n : '✓') + '</span>' + (x.n ? '<span class="ch">›</span>' : '') + '</div>'; }).join('') +
    '<div class="twF">' + (done === items.length ? '✓ All done for today – well done!' : 'Tap a line to open those cases. The list updates as you work.') + '</div>';
}
function sinceCut3() { var t = new Date(S.d.today || Date.now()); t.setMonth(t.getMonth() - 3); return t.toISOString().slice(0, 10); }
function renderHome() {
  $('whoName').textContent = S.by + ' · ' + S.unit + ' · ' + S.sto + (S.staff ? ' · ' + S.d.cases.length + ' cases given by your STO' : '');
  $('whoBtn').innerHTML = ic('logout') + (S.staff ? ' Log out' : ' Change');
  renderToday(); renderSoBar(); loadSo();
  if (S.staff) $('myStand').classList.add('hide'); else loadStanding();
  renderTeamCard();
  var cs = S.d.cases, w = work(), dec = 0, con = 0;
  cs.forEach(function (c) { if (c.catStatus === 'decide') dec++; else if (c.catStatus === 'confirm') con++; });
  if (!S.d.locked && dec + con > 0) {
    $('tCat').innerHTML = '<b>' + (dec + con) + '</b>pending';
    $('tCatS').textContent = (dec ? dec + ' new to decide · ' : '') + con + ' to confirm';
  } else { $('tCat').innerHTML = '<b>' + cs.length + '</b>cases'; $('tCatS').textContent = 'Categories for ' + S.d.monthLabel; }
  var so = soSum();
  $('tLed').innerHTML = so ? (so.n ? '<b>&#8377;' + short(so.amt) + '</b>can be set off' : '<b>0</b>to set off') : '';
  var rec = 0, acts = 0; cs.forEach(function (c) { rec += c.recovered; acts += c.actsMonth || 0; });
  $('tRec').innerHTML = '<b>&#8377;' + short(rec) + '</b>this month';
  $('tAct').innerHTML = '<b>' + acts + '</b>this month';
}

/* ---------------- categories ---------------- */
var CAT_CLS = { 'Recoverable': 'c1', 'NCLT / Liquidation': 'c2', 'Tribunal / HC / SC / Court': 'c3', 'Other (Rectification, Revision, Litigation)': 'c4', 'Paid via DRC-03 (not in DCR)': 'c5' };
var CAT_SHORT = { 'Recoverable': 'Recoverable', 'NCLT / Liquidation': 'NCLT / Liquidation', 'Tribunal / HC / SC / Court': 'Tribunal / Court',
  'Other (Rectification, Revision, Litigation)': 'Other', 'Paid via DRC-03 (not in DCR)': 'Paid via DRC-03' };
function catChip(c) { return c ? '<span class="cat ' + (CAT_CLS[c] || 'c4') + '">' + esc(CAT_SHORT[c] || c) + '</span>' : '<span class="cat c0">Not decided</span>'; }
function openCat() {
  var cs = S.d.cases, dec = cs.filter(function (c) { return c.catStatus === 'decide'; }).length;
  if (!S.catF) S.catF = S.d.locked ? 'all' : (dec ? 'decide' : 'confirm');
  show('sCat', { mode: 'bar', t: 'Case Categories', s: S.unit + ' · ' + S.sto + ' · ' + S.d.monthLabel });
  renderCat();
}
function renderCat() {
  var all = S.d.cases, L = S.d.locked, n = { decide: 0, confirm: 0, done: 0 };
  tySeg('sCat', all, 'renderCat', L ? null : function (c) { return c.catStatus !== 'done'; });
  var cs = all.filter(tyOk); all.forEach(function (c) { n[c.catStatus]++; });
  if (!L && n.decide + n.confirm > 0) {
    $('catBan').className = 'ban';
    $('catBan').innerHTML = '<b>' + S.d.monthLabel + ': ' + n.confirm + ' to confirm' + (n.decide ? ' · ' + n.decide + ' new to decide' : '') + '</b>' + (n.decide ? 'NEW cases: tap <strong>Decide</strong> and select the category. ' : '') + 'For the others the category proposed by the Division office is shown: tap <strong>Confirm</strong> if correct, or <strong>Change</strong> and write the reason.';
  } else {
    var cnt = {}; all.forEach(function (c) { cnt[c.cat] = (cnt[c.cat] || 0) + 1; });
    $('catBan').className = 'ban ok';
    $('catBan').innerHTML = '<b>&#10003; All ' + all.length + ' cases have a category for ' + S.d.monthLabel + '</b>' +
      Object.keys(cnt).map(function (k) { return esc(CAT_SHORT[k] || k) + ': ' + cnt[k]; }).join(' · ') + '. Work on Recoverable cases in Ledger, Recovery and Actions.';
  }
  n = { decide: 0, confirm: 0, done: 0 }; cs.forEach(function (c) { n[c.catStatus]++; });
  var pills = L ? [['all', 'All ' + cs.length]] : (n.decide ? [['decide', 'New, to decide ' + n.decide]] : []).concat([['confirm', 'To confirm ' + n.confirm], ['done', 'Done ' + n.done], ['all', 'All']]);
  if (!pills.some(function (p) { return p[0] === S.catF; })) S.catF = 'all';
  $('catPills').innerHTML = pills.map(function (p) { return '<button class="pill' + (S.catF === p[0] ? ' on' : '') + '" onclick="S.catF=\'' + p[0] + '\';renderCat()">' + p[1] + '</button>'; }).join('');
  var q = $('qCat').value.trim().toLowerCase();
  var list = cs.filter(function (c) {
    if (S.catF !== 'all' && c.catStatus !== S.catF) return false;
    if (q && (c.name + ' ' + c.gstin + ' ' + c.demandId).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).sort(function (a, b) { return b.pending - a.pending; });
  $('catRows').innerHTML = list.length ? list.map(function (c) {
    var btns = '';
    if (!L) {
      if (c.catStatus === 'decide') btns = '<button class="mb f" onclick="openCatForm(\'' + esc(c.demandId) + '\')">Decide</button>';
      else if (c.catStatus === 'confirm') btns = '<button class="mb" onclick="openCatForm(\'' + esc(c.demandId) + '\')">Change</button><button class="mb f" onclick="confirmOne(\'' + esc(c.demandId) + '\')">Confirm</button>';
      else btns = '<button class="mb" onclick="openCatForm(\'' + esc(c.demandId) + '\')">Change</button>';
    }
    var sub = esc(c.gstin) + ' · ' + esc(c.type) + (c.catDetails ? ' · ' + esc(c.catDetails) : '') + (c.catReason ? '<br><i>Reason: ' + esc(c.catReason) + '</i>' : '');
    return '<div class="cs' + (c.catStatus === 'decide' ? ' r' : c.catStatus === 'confirm' ? ' a' : ' g') + '" style="cursor:default"><div class="n">' + esc(c.name) + (c.catStatus === 'decide' ? ' <span class="tg new">NEW</span>' : '') + '</div>' +
      '<div class="gs">' + sub + '</div>' + idLine(c) + '<div class="amt">&#8377;' + short(c.pending) + '</div>' +
      '<div class="meta">' + catChip(c.catStatus === 'decide' ? '' : c.cat) + (c.catStatus === 'confirm' ? '<span class="from">proposed</span>' : '') + (c.catStatus === 'done' && c.catPrev && c.catPrev !== c.cat ? '<span class="from">changed from ' + esc(CAT_SHORT[c.catPrev] || c.catPrev) + '</span>' : c.catStatus === 'done' && !L ? '<span class="from">confirmed</span>' : '') +
      '<span class="acts">' + btns + '</span></div></div>';
  }).join('') : '<div class="empty">No cases in this view</div>';
  var nc = cs.filter(function (c) { return c.catStatus === 'confirm'; }).length;
  $('catBar').classList.toggle('hide', L || !nc);
  $('confirmAllBtn').innerHTML = '&#10003; Confirm all ' + nc + ' unchanged' + (tyNow() === 'all' ? '' : tyNow() === 'A' ? ' (Active)' : ' (Cancelled)');
  $('catRows').style.paddingBottom = (!L && nc) ? '90px' : '20px';
}
function confirmIds(ids, msg) {
  busy(true);
  api('confirmCategories', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, ids: ids }).then(function (r) {
    busy(false);
    S.d.cases.forEach(function (c) { if (ids.indexOf(c.demandId) >= 0 && c.catStatus === 'confirm') c.catStatus = 'done'; });
    cachePut(); toast(msg || ('Confirmed ' + r.confirmed + ' ✓')); renderCat();
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function confirmOne(id) { confirmIds([id], 'Confirmed ✓'); }
function confirmAll() {
  var ids = S.d.cases.filter(function (c) { return c.catStatus === 'confirm' && tyOk(c); }).map(function (c) { return c.demandId; });
  if (!ids.length) return;
  if (!confirm('Confirm the proposed category for all ' + ids.length + ' remaining cases?')) return;
  S.catF = 'done'; confirmIds(ids);
}
var CAT_DESC = {
  'NCLT / Liquidation': 'NCLT case no., admission date',
  'Tribunal / HC / SC / Court': 'Forum, case / appeal no., stay order',
  'Other (Rectification, Revision, Litigation)': 'Type, reference no.',
  'Paid via DRC-03 (not in DCR)': 'ARN, date, amount',
  'Recoverable': 'Case goes to Ledger, Recovery and Actions'
};
var CAT_FIELDS = {
  'NCLT / Liquidation': [['NCLT case no', 'text', 1], ['Admission date', 'date', 0]],
  'Tribunal / HC / SC / Court': [['Forum', ['Appellate Tribunal (GSTAT)', 'High Court', 'Supreme Court', 'Other court'], 1], ['Case no', 'text', 1], ['Stay', ['Full stay', 'Partial stay', 'No stay'], 1]],
  'Other (Rectification, Revision, Litigation)': [['Type', ['Rectification', 'Revision', 'Litigation', 'Other'], 1], ['Reference no', 'text', 0]],
  'Paid via DRC-03 (not in DCR)': [['ARN', 'text', 1], ['Date', 'date', 1], ['Amount', 'num', 1]]
};
function parseDet(s) { var o = {}; String(s || '').split(';').forEach(function (p) { var i = p.indexOf(':'); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }); return o; }
function openCatForm(id) {
  var c = caseById(id); if (!c) return; S.cur = c; S.catSel = c.catStatus === 'decide' ? '' : c.cat; S.fld = parseDet(c.catDetails);
  show('sCatForm', { mode: 'bar', t: c.name, s: c.gstin + ' · ₹' + inr(c.pending) });
  $('catErr').textContent = ''; $('catBox').innerHTML = caseBox(c);
  S.catProp = c.catPrev || (c.catStatus === 'confirm' ? c.cat : '');
  $('catCur').classList.toggle('hide', !S.catProp);
  $('catCur').innerHTML = '<div class="hint" style="font-size:12.5px">Proposed by the Division office: <b>' + esc(S.catProp) + '</b>' + (c.catStatus === 'confirm' && c.catDetails ? ' · ' + esc(c.catDetails) : '') + '</div>';
  $('catReason').value = c.catReason || '';
  renderCatForm();
}
function renderCatForm() {
  $('catOpts').innerHTML = S.meta.categories.map(function (k) {
    return '<button class="op' + (S.catSel === k ? ' on' : '') + '" onclick="pickCat(\'' + esc(k) + '\')"><span class="rd"></span><div>' +
      (k === 'Recoverable' ? '<b style="color:#17663A">Recoverable</b>' : esc(k)) + '<small>' + esc(CAT_DESC[k] || '') + '</small></div></button>';
  }).join('');
  var f = CAT_FIELDS[S.catSel], chg = !!S.catProp && !!S.catSel && S.catSel !== S.catProp;
  $('catRsn').classList.toggle('hide', !chg);
  if (chg) $('catRsnT').textContent = 'Reason for change (from ' + (CAT_SHORT[S.catProp] || S.catProp) + ' to ' + (CAT_SHORT[S.catSel] || S.catSel) + ')';
  $('catSave').textContent = chg ? 'Save change' : S.catProp ? 'Confirm category' : 'Save category';
  $('catDet').classList.toggle('hide', !f);
  if (!f) return;
  $('catDetT').textContent = 'Details for ' + (CAT_SHORT[S.catSel] || S.catSel);
  $('catFields').innerHTML = f.map(function (x, i) {
    var v = S.fld[x[0]] || '', inp;
    if (Array.isArray(x[1])) {
      if (x[0] === 'Stay') inp = '<div class="seg">' + x[1].map(function (o) { return '<button class="' + (v === o ? 'on' : '') + '" onclick="readCatFields();S.fld.Stay=\'' + o + '\';renderCatForm()">' + o + '</button>'; }).join('') + '</div>';
      else inp = '<select id="cf' + i + '"><option value="">-- Select --</option>' + x[1].map(function (o) { return '<option' + (v === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>';
    } else if (x[1] === 'date') inp = '<input id="cf' + i + '" type="date" value="' + esc(v ? v.split('-').reverse().join('-') : '') + '">';
    else inp = '<input id="cf' + i + '" type="text"' + (x[1] === 'num' ? ' inputmode="numeric"' : '') + ' value="' + esc(v) + '">';
    return '<label>' + esc(x[0]) + (x[2] ? '' : ' (optional)') + '</label>' + inp;
  }).join('');
}
function pickCat(k) { readCatFields(); S.catSel = k; renderCatForm(); }
function readCatFields() {
  var f = CAT_FIELDS[S.catSel]; if (!f) return;
  f.forEach(function (x, i) { if (x[0] === 'Stay') return; var e = $('cf' + i); if (!e) return; var v = e.value.trim(); if (x[1] === 'date' && v) v = dmy(v); S.fld[x[0]] = v; });
}
function saveCat() {
  var e = $('catErr'); e.textContent = '';
  if (!S.catSel) { e.textContent = 'Please select a category.'; return; }
  readCatFields();
  var f = CAT_FIELDS[S.catSel] || [], parts = [];
  for (var i = 0; i < f.length; i++) {
    var v = S.fld[f[i][0]] || '';
    if (f[i][2] && !v) { e.textContent = 'Please fill ' + f[i][0] + '.'; return; }
    if (f[i][1] === 'num' && v && !isNum(v.replace(/,/g, ''))) { e.textContent = f[i][0] + ' must be a number.'; return; }
    if (v) parts.push(f[i][0] + ': ' + v);
  }
  var reason = $('catReason').value.trim(), chg = !!S.catProp && S.catSel !== S.catProp;
  if (chg && reason.length < 5) { e.textContent = 'Please write the reason for changing the category.'; $('catReason').focus(); return; }
  busy(true);
  api('saveCategory', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: S.cur.demandId, category: S.catSel, details: parts.join('; '), reason: chg ? reason : '' })
    .then(function (n) { busy(false); replaceCase(n); toast('Category saved ✓'); goBack(); })
    .catch(function (err) { busy(false); e.textContent = err; });
}

/* ---------------- ledger ---------------- */
var GROUPS = { A: ['LA', 'Adjustable now'], P: ['LP', 'PMT-09 needed'], C: ['LC', 'Credit only · demand is int./penalty'],
  B: ['LB', 'Break-up needed'], N: ['LN', 'No balance'], U: ['LU', 'Not checked'] };
/* THE set-off rule – same code as slCore_ / ledWork_ in Code.gs (keep both alike).
   Cash pays only the same head and, when the minor heads are known (BOWeb Fetcher file), the same minor head: Tax→Tax, Interest→Interest …
   Credit pays tax only (CGST→CGST, IGST · SGST→SGST, IGST · IGST→all three · Cess→Cess) and is used first. */
function slCore(L, brk, bal, use) {
  var H4 = ['I', 'C', 'S', 'X'], P = ['tax', 'interest', 'penalty', 'fee', 'others'], budget = Math.max(0, Number(bal) || 0), fromCash = 0, fromCredit = 0, taxAll = 0, rem = {};
  H4.forEach(function (h) { var d = (brk && brk.h && brk.h[h]) || []; rem[h] = [0, 1, 2, 3, 4].map(function (k) { return Math.max(0, Number(d[k]) || 0); }); taxAll += rem[h][0]; });
  var pay = function (a, b) { var i = H4.indexOf(a), j = H4.indexOf(b), x = Math.min(L.cr[i], rem[b][0], budget); if (!(x > 0)) return; L.cr[i] -= x; rem[b][0] -= x; budget -= x; fromCredit += x; if (use) use('Credit', a, b, 'tax', x); };
  pay('C', 'C'); pay('S', 'S'); pay('X', 'X'); pay('I', 'I'); pay('C', 'I'); pay('S', 'I'); pay('I', 'C'); pay('I', 'S');
  H4.forEach(function (h, i) {
    (L.cm ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 0]).forEach(function (k) {
      var x = Math.min(L.cm ? L.cm[i][k] : L.cash[i], rem[h][k], budget, L.cash[i]); if (!(x > 0)) return;
      if (L.cm) L.cm[i][k] -= x; L.cash[i] -= x; rem[h][k] -= x; budget -= x; fromCash += x; if (use) use('Cash', h, h, P[k], x);
    });
  });
  var need = H4.reduce(function (a, h) { return a + rem[h].reduce(function (b, v) { return b + v; }, 0); }, 0), spare = L.cash.reduce(function (a, v) { return a + Math.max(0, v); }, 0);
  return { fromCash: fromCash, fromCredit: fromCredit, wrong: Math.min(spare, need, budget), taxDue: taxAll, need: need };
}
/** Ledger of a BOWeb upload → working copy for slCore. */
function ledWork(led) {
  var n = function (v) { return Math.max(0, Number(v) || 0); }, four = function (a) { a = (a || []).slice(0, 4).map(n); while (a.length < 4) a.push(0); return a; };
  var cm = Array.isArray(led.cm) && led.cm.length ? [0, 1, 2, 3].map(function (i) { var r = (led.cm[i] || []).slice(0, 5).map(n); while (r.length < 5) r.push(0); return r; }) : null;
  var cash = cm ? cm.map(function (r) { return r.reduce(function (a, v) { return a + v; }, 0); }) : four(led.cash);
  return { cash: cash, cr: four(led.cr), cm: cm };
}
function headCalc(brk, led, bal) {
  var L = ledWork(led), c = slCore(L, brk, bal), adj = c.fromCash + c.fromCredit;
  var sum = function (a) { return (a || []).reduce(function (t, x) { return t + (Number(x) || 0); }, 0); }, credit = sum(led.cr);
  return { group: adj > 0 ? 'A' : c.wrong > 0 ? 'P' : credit > 0 ? 'C' : 'N', adjustable: adj, fromCash: c.fromCash, fromCredit: c.fromCredit, wrong: c.wrong, taxDue: c.taxDue, heads: true, minor: !!L.cm, credit: credit, cash: sum(ledWork(led).cash) };
}
/** Cash ledger by minor head (only the rows that have money). */
function cmTable(cm) {
  var P = ['Tax', 'Interest', 'Penalty', 'Fee', 'Others'], rows = P.map(function (n, k) { return [n, cm.map(function (h) { return Number(h[k]) || 0; })]; }).filter(function (r) { return r[1].some(function (x) { return x > 0; }); });
  if (!rows.length) return '';
  return '<table class="bot cmt"><tr><th>Cash under</th><th>IGST</th><th>CGST</th><th>SGST</th><th>Cess</th></tr>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td>' + r[1].map(function (x) { return '<td>' + (x ? short(x) : '–') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
}
function ledgerCalc(o) {
  var bal = Math.max(0, Number(o.balance) || 0);
  if (o.brk && o.brk.h && o.led && o.led.cash) return headCalc(o.brk, o.led, bal);
  if (o.led && o.led.cm && !(o.brk && o.brk.h)) return { group: 'B', adjustable: 0, fromCash: 0, fromCredit: 0, wrong: 0, taxDue: null, bo: true };
  if ((o.cash === '' || o.cash == null) && (o.credit === '' || o.credit == null)) return { group: 'U', adjustable: 0, fromCash: 0, fromCredit: 0, wrong: 0, taxDue: null };
  var cash = Number(o.cash) || 0, credit = Number(o.credit) || 0;
  var has = [o.tax, o.interest, o.penalty].some(function (x) { return x !== '' && x != null; });
  var ok = o.cashHead !== 'No';
  var fromCash = ok ? Math.min(cash, bal) : 0, wrong = ok ? 0 : Math.min(cash, bal);
  var rem = bal - fromCash, taxDue = has ? Math.max(0, Math.min(Number(o.tax) || 0, rem)) : null;
  var fromCredit = taxDue === null ? 0 : Math.min(credit, taxDue), adj = fromCash + fromCredit;
  var group = adj > 0 ? 'A' : wrong > 0 ? 'P' : (credit > 0 && taxDue === null) ? 'B' : credit > 0 ? 'C' : 'N';
  return { group: group, adjustable: adj, fromCash: fromCash, fromCredit: fromCredit, wrong: wrong, taxDue: taxDue, credit: credit, cash: cash };
}
function ledChip(c) { var g = GROUPS[c.ledgerGroup || 'U'] || GROUPS.U; return '<span class="lg ' + g[0] + '">' + g[1] + (c.ledgerGroup === 'A' ? ' ₹' + short(c.adjustable) : '') + '</span>'; }
function ledAge(c) {
  if (!c.ledgerOn) return '<b style="color:#C33441">never checked</b>';
  if (c.boLed) return 'BOWeb ' + esc(String(c.boLed.on || '').slice(0, 5));
  var d = daysAgo(c.ledgerOn);
  if (d === 0) return 'checked today'; if (d >= S.meta.freshDays) return '<b style="color:#C33441">not checked ' + d + ' days</b>';
  return 'last: ' + dmy(c.ledgerOn).slice(0, 5);
}
function openLedger() { show('sLedger', { mode: 'bar', t: 'Ledger Balance', s: 'Daily check · ' + dmy(S.d.today) }); renderLedger(); }
function renderLedger() {
  tySeg('sLedger', work(), 'renderLedger', function (c) { return !checkedToday(c); });
  var w = work().filter(tyOk), done = w.filter(checkedToday).length, adj = w.filter(function (c) { return c.ledgerGroup === 'A'; }).length;
  $('ledPrg').textContent = done + ' of ' + w.length + ' checked today';
  $('ledBar').style.width = (w.length ? Math.round(done * 100 / w.length) : 0) + '%';
  var F7 = (S.meta && S.meta.freshDays) || 7, stale = w.filter(function (c) { return !c.ledgerOn || daysAgo(c.ledgerOn) >= F7; }).length;
  var pills = [['todo', 'To check ' + (w.length - done)], ['stale', 'Not checked ' + F7 + '+ days ' + stale], ['done', 'Checked today ' + done], ['adj', 'Adjustable ' + adj], ['all', 'All ' + w.length]];
  $('ledPills').innerHTML = pills.map(function (p) { return '<button class="pill' + (S.ledF === p[0] ? ' on' : '') + '" onclick="S.ledF=\'' + p[0] + '\';renderLedger()">' + p[1] + '</button>'; }).join('');
  var q = $('qLed').value.trim().toLowerCase();
  var list = w.filter(function (c) {
    if (S.ledF === 'todo' && checkedToday(c)) return false;
    if (S.ledF === 'done' && !checkedToday(c)) return false;
    if (S.ledF === 'adj' && c.ledgerGroup !== 'A') return false;
    if (S.ledF === 'stale' && c.ledgerOn && daysAgo(c.ledgerOn) < F7) return false;
    if (q && (c.name + ' ' + c.gstin).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).sort(function (a, b) { return b.balance - a.balance; });
  $('ledRows').innerHTML = list.length ? list.map(ledRow).join('') : '<div class="empty">' + (S.ledF === 'todo' ? '&#10003; All cases checked today' : 'No cases in this view') + '</div>';
}
function ledRow(c) {
  var id = esc(c.demandId), cash = c.cash === '' ? '' : c.cash, cr = c.credit === '' ? '' : c.credit;
  var btn = checkedToday(c) ? '<button class="mb g" id="lb_' + id + '" onclick="ledSave(\'' + id + '\')">&#10003; Checked</button>'
    : (c.ledgerOn ? '<button class="mb" id="lb_' + id + '" onclick="ledSave(\'' + id + '\')">Same as<br>before</button>' : '<button class="mb f" id="lb_' + id + '" onclick="ledSave(\'' + id + '\')">Save</button>');
  var head = (Number(cash) || 0) > 0 && !c.boLed ? '' : ' hide';
  return '<div class="lr" id="lr_' + id + '"><div class="t"><span class="nm" onclick="openCase(\'' + id + '\')">' + esc(c.name) + ' &#8250;' + idLine(c) + '</span><small>Bal &#8377;' + short(c.balance) + '<br>' + ledAge(c) + '</small></div>' +
    '<div class="f"><div><label>Cash (&#8377;)</label><input id="lc_' + id + '" inputmode="numeric" value="' + cash + '" placeholder="0" oninput="ledEdit(\'' + id + '\')"></div>' +
    '<div><label>Credit (&#8377;)</label><input id="ld_' + id + '" inputmode="numeric" value="' + cr + '" placeholder="0" oninput="ledEdit(\'' + id + '\')"></div>' + btn + '</div>' +
    '<div class="hd' + head + '" id="lh_' + id + '">Cash under the same head as demand? <button class="' + (c.cashHead !== 'No' ? 'on' : '') + '" onclick="ledHead(\'' + id + '\',\'Yes\')">Yes</button><button class="' + (c.cashHead === 'No' ? 'on' : '') + '" onclick="ledHead(\'' + id + '\',\'No\')">No – PMT-09</button></div>' +
    '<div class="st">' + (c.ledgerOn ? ledChip(c) : '') + (c.ledgerGroup === 'B' ? '<button class="mb" onclick="openCase(\'' + id + '\')">Enter break-up</button>' : '') + '</div></div>';
}
var LED_HEAD = {};
function ledHead(id, v) { LED_HEAD[id] = v; var b = $('lh_' + id).querySelectorAll('button'); b[0].classList.toggle('on', v === 'Yes'); b[1].classList.toggle('on', v === 'No'); ledEdit(id); }
function ledEdit(id) {
  var cash = $('lc_' + id).value.replace(/[,\s]/g, ''); $('lh_' + id).classList.toggle('hide', !(Number(cash) > 0));
  var b = $('lb_' + id); b.className = 'mb f'; b.innerHTML = 'Save';
}
function ledSave(id) {
  var c = caseById(id), cash = $('lc_' + id).value.replace(/[,\s]/g, ''), cr = $('ld_' + id).value.replace(/[,\s]/g, '');
  if (cash === '') cash = '0'; if (cr === '') cr = '0';
  if (!isNum(cash) || !isNum(cr)) { toast('Please enter numbers only.'); return; }
  var head = LED_HEAD[id] || c.cashHead || 'Yes';
  var b = $('lb_' + id); b.disabled = true; b.innerHTML = '…';
  api('saveLedger', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: id, cash: cash, credit: cr, cashHead: head, reason: c.notAdj })
    .then(function (n) { replaceCase(n); delete LED_HEAD[id]; toast('Saved ✓ ' + (GROUPS[n.ledgerGroup] || GROUPS.U)[1]); var el = $('lr_' + id); if (el) el.outerHTML = ledRow(n); var y = window.scrollY; renderLedger(); window.scrollTo(0, y); })
    .catch(function (e) { b.disabled = false; b.innerHTML = 'Save'; toast(String(e)); });
}

/* ---------------- recovery / actions lists ---------------- */
function openList(mode) {
  S.listMode = mode; S.listF = 'all';
  show('sList', { mode: 'bar', t: mode === 'rec' ? 'Recovery Made' : 'Actions Taken', s: S.unit + ' · ' + S.sto + ' · ' + S.d.monthLabel });
  renderList();
}
function lastAct(c) { var a = String(c.stepDate || '').slice(0, 10), b = String(c.spotDate || '').slice(0, 10); return a > b ? a : b; }
function sinceCut() { var t = new Date(S.d.today || Date.now()); t.setMonth(t.getMonth() - (S.since || 3)); return t.toISOString().slice(0, 10); }
function renderList() {
  var mode = S.listMode, hist = mode === 'act' && S.listF === 'hist', base = (mode === 'unit' || hist) ? S.d.cases : work(), pills;
  tySeg('sList', base, 'renderList', null); var all = base.filter(tyOk), cut = sinceCut();
  if (mode === 'rec') pills = [['all', 'All ' + all.length], ['done', 'Recovered this month ' + all.filter(function (c) { return c.recovered > 0; }).length], ['none', 'No recovery yet']];
  else if (mode === 'act') { var W0 = work().filter(tyOk);
    pills = [['all', 'All ' + W0.length], ['none', 'No action this month ' + W0.filter(function (c) { return !c.actsMonth; }).length], ['done', 'With actions'],
      ['since', 'No action since ' + (S.since || 3) + ' months ' + W0.filter(function (c) { var l = lastAct(c); return !l || l < cut; }).length], ['hist', ic('clock') + ' History']]; }
  else {
    var stos = []; all.forEach(function (c) { if (stos.indexOf(c.sto) < 0) stos.push(c.sto); }); stos.sort();
    pills = [['all', 'All STOs ' + all.length]].concat(stos.map(function (s) { return [s, s]; }));
  }
  if (!pills.some(function (p) { return p[0] === S.listF; })) S.listF = 'all';
  $('listPills').innerHTML = pills.map(function (p) { return '<button class="pill' + (S.listF === p[0] ? ' on' : '') + '" onclick="S.listF=\'' + esc(p[0]) + '\';renderList()">' + (p[0] === 'hist' ? p[1] : esc(p[1])) + '</button>'; }).join('');
  $('listExtra').innerHTML = mode === 'act' && S.listF === 'since' ? '<div class="since">' + ic('clock') + ' No action since <select onchange="S.since=Number(this.value);renderList()">' + [3, 6, 12].map(function (n) { return '<option value="' + n + '"' + ((S.since || 3) === n ? ' selected' : '') + '>' + n + ' months</option>'; }).join('') + '</select><span>(before ' + dmy(cut) + ')</span></div>'
    : hist ? '<div class="since">' + ic('clock') + ' All your cases · tap a case to see its full history</div>' : '';
  var q = $('qList').value.trim().toLowerCase();
  var list = all.filter(function (c) {
    if (q && (c.name + ' ' + c.gstin + ' ' + c.demandId).toLowerCase().indexOf(q) < 0) return false;
    if (mode === 'rec') { if (S.listF === 'done' && !(c.recovered > 0)) return false; if (S.listF === 'none' && c.recovered > 0) return false; }
    else if (mode === 'act') { if (S.listF === 'done' && !c.actsMonth) return false; if (S.listF === 'none' && c.actsMonth) return false; if (S.listF === 'since') { var l = lastAct(c); if (l && l >= cut) return false; } }
    else if (S.listF !== 'all' && c.sto !== S.listF) return false;
    return true;
  }).sort(function (a, b) { return b.balance - a.balance; });
  $('listRows').innerHTML = list.length ? list.map(function (c) {
    var id = esc(c.demandId), meta, cls, fn;
    if (mode === 'rec') { cls = c.recovered > 0 ? 'g' : ''; meta = c.recovered > 0 ? '<span>' + ic('cash') + ' Recovered &#8377;' + short(c.recovered) + ' this month' + (c.recMode ? ' · ' + esc(c.recMode) : '') + '</span>' : '<span>No recovery this month</span>'; fn = 'openRec'; }
    else if (hist) { var la = lastAct(c); cls = ''; meta = catChip(c.cat || '') + '<span>' + ic('clock') + ' ' + (la ? 'Last action ' + dmy(la) : 'No action recorded') + '</span>'; fn = 'openCaseHist'; }
    else if (mode === 'act' && S.listF === 'since') { var l2 = lastAct(c); cls = 'r'; meta = '<span>' + ic('alert') + ' ' + (l2 ? 'Last action ' + dmy(l2) + ' · ' + daysAgo(l2) + ' days ago' : 'No action ever recorded') + '</span>'; fn = 'openAct'; }
    else if (mode === 'act') {
      cls = c.actsMonth ? 'g' : '';
      var last = c.stepDate || c.spotDate ? ((c.stepDate >= c.spotDate ? stepShort(c.step) + ' · ' + dmy(c.stepDate).slice(0, 5) : 'Spot visit · ' + dmy(c.spotDate).slice(0, 5))) : '';
      meta = '<span>' + ic('gavel') + ' ' + (c.actsMonth ? c.actsMonth + ' action' + (c.actsMonth > 1 ? 's' : '') + ' this month' : 'No action this month') + (last ? ' · last: ' + esc(last) : '') + '</span>'; fn = 'openAct';
    } else { cls = c.cat === 'Recoverable' ? (c.updatedOn && daysAgo(c.updatedOn) < S.meta.freshDays ? 'g' : 'r') : ''; meta = catChip(c.cat || '') + (c.cat === 'Recoverable' ? ledChip(c) : '') + (c.recovered > 0 ? '<span>' + ic('cash') + ' &#8377;' + short(c.recovered) + '</span>' : ''); fn = 'openCase'; }
    return '<div class="cs ' + cls + '" onclick="' + fn + '(\'' + id + '\')"><div class="n">' + esc(c.name) + '</div><div class="gs">' + esc(c.gstin) + (mode === 'unit' ? ' · ' + esc(c.sto) : '') + ' · ' + esc(c.type) + '</div>' + idLine(c) +
      '<div class="amt">&#8377;' + short(c.balance) + '</div><div class="meta">' + meta + '</div></div>';
  }).join('') : '<div class="empty">No cases in this view</div>';
}

/* ---------------- recovery form ---------------- */
/* ---- case identification: Demand ID, order date, tax period, F.Y., section ---- */
function fyOfDate(d, m, y) { y = Number(y); m = Number(m); return m >= 4 ? y + '-' + String(y + 1).slice(-2) : (y - 1) + '-' + String(y).slice(-2); }
function fyOf(c) {
  var t = String(c.taxPeriod || ''), d = t.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/g);
  if (d && d.length) {
    var p = function (x) { var q = x.split(/[-\/.]/); return fyOfDate(q[0], q[1], q[2]); }, a = p(d[0]), b = p(d[d.length - 1]);
    return a === b ? a : a + ' to ' + b;
  }
  var f = t.match(/(\d{4})\s*-\s*(\d{2,4})/); if (f) return f[1] + '-' + f[2].slice(-2);
  return '';
}
function daysPend(c) {
  var n = Number(c.daysPending);
  if (c.daysPending !== '' && c.daysPending != null && n > 0) return { n: n, on: c.daysAsOn ? dmy(c.daysAsOn) : '' };
  if (c.demandDate) { var t = new Date(S.d && S.d.today ? S.d.today : Date.now()), d0 = new Date(String(c.demandDate).slice(0, 10)); if (!isNaN(d0)) return { n: Math.round((t - d0) / 864e5), on: 'today' }; }
  return null;
}
function daysTxt(c, long) { var p = daysPend(c); return p ? inr(p.n) + ' days' + (long && p.on ? ' <small style="color:#888">(as on ' + esc(p.on) + ')</small>' : '') : '–'; }
function idLine(c) {
  var fy = fyOf(c);
  var al = !S.staff && c.allocName && S.screen !== 'sAlloc' ? ' <span class="zalch">' + esc(c.allocName) + '</span>' : '';
  return '<div class="idl"><b>' + esc(c.demandId) + '</b>' + (c.section ? ' · Sec ' + esc(c.section) : '') + (fy ? ' · F.Y. ' + esc(fy) : '') + al + '</div>';
}
function caseBox(c) {
  var fy = fyOf(c), rows = [
    ['Demand ID', '<b class="mono">' + esc(c.demandId) + '</b>'], ['Order date', c.demandDate ? dmy(c.demandDate) : '–'],
    ['Tax period', esc(c.taxPeriod || '–')], ['Year (F.Y.)', esc(fy || '–')],
    ['Section', esc(c.section || '–')], ['Pending for', '<b style="color:#A1182B">' + daysTxt(c) + '</b>'], ['Case type', esc(c.type || '–')], ['', ''],
    ['Original demand', '&#8377;' + inr(c.original)], ['Pending demand', '&#8377;' + inr(c.pending)]];
  if (c.tradeName && c.tradeName.toUpperCase() !== String(c.name).toUpperCase()) rows.unshift(['Trade name', esc(c.tradeName)]);
  return '<div class="cbh">' + ic('doc') + ' Check that this is the correct case</div><div class="cbg">' +
    rows.filter(function (r) { return r[0]; }).map(function (r) { return '<div' + (r[0] === 'Trade name' ? ' class="w"' : '') + '><span>' + r[0] + '</span>' + r[1] + '</div>'; }).join('') + '</div>';
}
function caseKpis(c) {
  return '<div class="kpi"><span>Balance pending</span><b>&#8377;' + inr(c.balance) + '</b></div>' +
    '<div class="kpi">' + (c.mobile ? '<a href="tel:' + esc(c.mobile) + '"><span>Call taxpayer</span><b>' + ic('phone') + ' ' + esc(c.mobile) + '</b></a>' : '<span>Mobile</span><b>–</b>') + '</div>';
}
function openRec(id) {
  var c = caseById(id); if (!c) return; S.cur = c; S.recMode = '';
  show('sRec', { mode: 'bar', t: c.name, s: c.gstin, k: '<div class="kpi"><span>Balance pending</span><b>&#8377;' + inr(c.balance) + '</b></div><div class="kpi"><span>Recovered this month</span><b>&#8377;' + inr(c.recovered) + '</b></div>' });
  ['rAmt', 'rRef', 'rRem'].forEach(function (k) { $(k).value = ''; }); $('rDate').value = todayIso(); $('rDate').max = todayIso(); $('rDate').min = monStart(); $('rErr').textContent = ''; recDateChk();
  $('recBox').innerHTML = caseBox(c);
  renderModes(); recPreview();
  $('rHist').innerHTML = '<h4><i>' + ic('clock') + '</i>Recoveries recorded</h4><div class="hint">Loading…</div>';
  api('getHistory', S.unit, S.sto, S.pin, id, 'sto').then(function (h) {
    S.hist = h; var cm = corrMap(h), dl = delItems(h, 'Recovery');
    $('rHist').innerHTML = '<h4><i>' + ic('clock') + '</i>Recoveries recorded</h4>' + (h.recoveries.length || dl.length ? h.recoveries.map(function (r) { return recEv(r, cm); }).join('') + dl.map(function (x) { return x.html; }).join('') : '<div class="hint">No recovery recorded yet.</div>');
  }).catch(function () { $('rHist').innerHTML = '<h4><i>' + ic('clock') + '</i>Recoveries recorded</h4><div class="hint">History not available offline.</div>'; });
}
function monStart() { return (S.d && S.d.month ? S.d.month : todayIso().slice(0, 7)) + '-01'; }
function recDateChk() {
  var v = $('rDate').value, ms = monStart(), bad = v && v < ms, btn = document.querySelector('#sRec .savebar .btn:last-child');
  $('rDate').classList.toggle('bad', !!bad); if (btn) btn.classList.toggle('dis', !!bad);
  $('rDateErr').innerHTML = bad ? '<div class="derr">' + ic('alert') + '<div><b>Date is before ' + dmy(ms) + '</b>Only recoveries made in ' + esc(S.d.monthLabel) + ' (' + dmy(ms) + ' to today) can be entered.</div></div>' : '';
  return !bad;
}
/* ---- "Same entry already recorded?" panel ---- */
function dupSheet(o) {
  var ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'dupOv';
  ov.innerHTML = '<div class="sheet"><div class="grab"></div><div class="hd"><span class="ib">' + ic('alert') + '</span><div><b>' + esc(o.title) + '</b><span>' + esc(o.sub) + '</span></div></div>' +
    '<div class="cmpb"><div class="r"><div></div><div>Already recorded</div><div>You are entering</div></div>' + o.rows.map(function (r) {
      return '<div class="r"><div>' + esc(r[0]) + '</div><div' + (r[3] ? ' class="same"' : '') + '>' + r[1] + '</div><div' + (r[3] ? ' class="same"' : '') + '>' + r[2] + '</div></div>'; }).join('') + '</div>' +
    '<label class="tick" id="dupTick"><input type="checkbox" id="dupChk" onchange="dupTickChk()"><span>' + o.tick + '</span></label>' +
    (o.needRef ? '<label style="margin-top:10px">Challan / reference no. of this payment (compulsory)</label><input id="dupRef" value="' + esc(o.ref || '') + '" placeholder="e.g. AD2411260019876">' : '') +
    '<div id="dupErr" class="err" style="margin-top:6px"></div><div class="two"><button class="btn sec2" onclick="dupClose()">No – it is the same</button><button class="btn dis" id="dupYes">Yes – save as separate</button></div></div>';
  document.body.appendChild(ov);
  $('dupYes').onclick = function () {
    if (!$('dupChk').checked) return;
    var ref = o.needRef ? $('dupRef').value.trim() : '';
    if (o.needRef && !ref) { $('dupErr').textContent = 'Enter the challan / reference no. of this payment.'; return; }
    dupClose(); o.yes(ref);
  };
  ov.addEventListener('click', function (e) { if (e.target === ov) dupClose(); });
}
function dupTickChk() { $('dupYes').classList.toggle('dis', !$('dupChk').checked); $('dupTick').classList.toggle('on', $('dupChk').checked); }
function dupClose() { var o = $('dupOv'); if (o) o.remove(); }
function renderModes() { $('rModes').innerHTML = S.meta.recoveryModes.map(function (m) { return '<button class="chip' + (S.recMode === m ? ' on' : '') + '" onclick="S.recMode=\'' + esc(m) + '\';renderModes()">' + esc(m) + '</button>'; }).join(''); }
function recPreview() {
  var a = Number(numVal('rAmt')) || 0, c = S.cur;
  $('rPrev').innerHTML = '<div class="ln" style="margin:0"><span>New balance after saving</span><b>&#8377;' + inr(Math.max(c.balance - a, 0)) + '</b></div>';
}
function saveRec() {
  var e = $('rErr'), a = numVal('rAmt'); e.textContent = '';
  if (!isNum(a) || !(Number(a) > 0)) { e.textContent = 'Please enter the amount recovered.'; return; }
  if (!$('rDate').value) { e.textContent = 'Please enter the date of recovery.'; return; }
  if (!S.recMode) { e.textContent = 'Please select how it was recovered.'; return; }
  if (S.recMode === 'Other' && !$('rRem').value.trim()) { e.textContent = 'Please describe the mode in Remarks.'; return; }
  if (!recDateChk()) return;
  if (Number(a) > S.cur.balance && !confirm('Amount is more than balance pending (₹' + inr(S.cur.balance) + '). Save anyway?')) return;
  var send = function (dup, ref) {
    busy(true);
    api('saveRecovery', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: S.cur.demandId, amount: a, date: $('rDate').value, mode: S.recMode, ref: dup ? ref : $('rRef').value, remarks: $('rRem').value, confirmDup: !!dup })
      .then(function (n) { busy(false); replaceCase(n); toast('Recovery saved ✓'); goBack(); })
      .catch(function (err) {
        busy(false); err = String(err);
        if (err.indexOf('DUP|') !== 0) { e.textContent = err; return; }
        var p = JSON.parse(err.slice(4));
        dupSheet({ title: 'Same recovery already recorded?', sub: 'This case already has a recovery with the same amount and date.', needRef: true, ref: $('rRef').value,
          tick: 'This is a <b>separate payment</b>, not the same one recorded earlier.',
          rows: [['Amount', '₹' + inr(p.amount), '₹' + inr(a), true], ['Date', esc(p.date), dmy($('rDate').value), true], ['Mode', esc(p.mode), esc(S.recMode)],
            ['Reference', esc(p.ref || '–'), esc($('rRef').value || '–')], ['Entered', esc(p.at) + '<br>' + esc(p.by), 'now']],
          yes: function (ref) { send(true, ref); } });
      });
  };
  send(false);
}


/* ================= LEDGER SET-OFF (GSTIN-wise) – STO / staff ================= */
var SO = {};
function soRole() { return 'sto'; }                           // api() turns it into the staff role
function soSum() {
  if (!S.so || !S.so.list) return null;
  var n = 0, amt = 0, re = 0;
  S.so.list.forEach(function (g) { if (g.status === 'open' && g.possible > 0) { n++; amt += g.possible; } if (g.status === 'open' && g.reason && !g.reason.valid) re++; });
  return { n: n, amt: amt, re: re, asOn: soAsOn() };
}
function soAsOn() { var a = ''; (S.so && S.so.list || []).forEach(function (g) { if (g.asOn && (!a || g.asOn > a)) a = g.asOn; }); return a; }
function loadSo(then) {
  if (!S.d || S.role !== 'sto') return;
  var key = 'so|' + S.unit + '|' + S.sto + '|' + (S.staff ? S.staff.id : '');
  if (!S.so) { try { var c = JSON.parse(recall(key) || 'null'); if (c && c.list) S.so = c; } catch (e) {} }
  api('getSetoff', S.unit, S.sto, S.pin, soRole()).then(function (d) {
    S.so = d; store(key, JSON.stringify(d));
    if (S.screen === 'sHome') { renderToday(); renderSoBar(); var so = soSum(); $('tLed').innerHTML = so.n ? '<b>&#8377;' + short(so.amt) + '</b>can be set off' : '<b>0</b>to set off'; soBeep(); }
    if (S.screen === 'sSo') renderSo(); if (S.screen === 'sSoG') renderSoG();
    if (then) then();
  }).catch(function () {});
}
function renderSoBar() {
  var el = $('soBar'), so = soSum(); if (!el) return;
  if (!so || !so.n) { el.classList.add('hide'); return; }
  el.classList.remove('hide');
  el.innerHTML = '<i class="sdot w"></i><div><b>&#8377;' + short(so.amt) + ' can be set off now</b><span>' + so.n + ' GSTIN' + (so.n > 1 ? 's' : '') + (so.asOn ? ' · ledger as on ' + esc(so.asOn.slice(0, 5)) : '') + '</span></div><span class="go">Open &#8250;</span>';
}
/* one beep a day after login, when something can be set off (sound needs a tap first – the login tap) */
var AUD = null;
function audioUnlock() { try { if (!AUD) AUD = new (window.AudioContext || window.webkitAudioContext)(); if (AUD.state === 'suspended') AUD.resume(); } catch (e) {} }
document.addEventListener('pointerdown', audioUnlock, true);
function soSoundOn() { return recall('soSound') !== 'off'; }
function soBeep() {
  var so = soSum(), k = 'soBeep|' + S.unit + '|' + S.sto + '|' + (S.staff ? S.staff.id : '');
  if (!so || !so.n || !soSoundOn() || recall(k) === S.d.today) return;
  try {
    if (!AUD || AUD.state !== 'running') return;
    [0, 0.22].forEach(function (t0) { var o = AUD.createOscillator(), g = AUD.createGain(); o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(AUD.destination);
      var t = AUD.currentTime + t0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.start(t); o.stop(t + 0.18); });
    store(k, S.d.today);
  } catch (e) {}
}
function soToggleSound() { store('soSound', soSoundOn() ? 'off' : 'on'); renderSo(); toast(soSoundOn() ? 'Sound on' : 'Sound off'); }

var HN = { I: 'IGST', C: 'CGST', S: 'SGST', X: 'Cess' };
function soLedLine(g) {
  var L = g.ledger, p = [];
  if (L.heads) { ['Credit', 'Cash'].forEach(function (k) { var a = k === 'Cash' ? L.cash : L.cr; ['I', 'C', 'S', 'X'].forEach(function (h, i) { if (a[i] > 0) p.push(k + ' ' + HN[h] + ' ' + short(a[i])); }); }); }
  else { if (L.cr[0] > 0) p.push('Credit ' + short(L.cr[0])); if (L.cash[0] > 0) p.push('Cash ' + short(L.cash[0])); }
  return p.length ? p.join(' · ') : 'No balance left';
}
function soStale(g) { return g.ageDays != null && g.ageDays >= 2 ? ' <span class="sopl amb">balance ' + g.ageDays + ' days old</span>' : ''; }
function openSetoff() {
  if (!S.soTab) S.soTab = 'open';
  show('sSo', { mode: 'bar', t: 'Ledger Set-off', s: S.unit + ' · ' + S.sto });
  renderSo(); loadSo();
}
function renderSo() {
  var el = $('sSo'); if (!S.so) { el.innerHTML = '<div class="empty">Loading…</div>'; return; }
  var L = S.so.list, open = L.filter(function (g) { return g.status === 'open' && (g.possible > 0 || g.wrong > 0); }),
      why = L.filter(function (g) { return g.status === 'reason' || g.status === 'lost'; }), done = S.so.done || [];
  var tabs = [['open', 'Open', open.length], ['why', 'Reason given', why.length], ['done', 'Done', done.length]];
  var asOn = soAsOn(), h = '<div class="sohd"><span>' + (asOn ? 'Ledger as on <b>' + esc(asOn) + '</b>' : 'No ledger balance yet') + '</span><button class="lnk" style="width:auto;margin:0;padding:0" onclick="soToggleSound()">' + (soSoundOn() ? '&#128276; Sound on' : '&#128277; Sound off') + '</button></div>';
  h += '<div class="pills" style="padding:0 16px">' + tabs.map(function (t) { return '<button class="pill' + (S.soTab === t[0] ? ' on' : '') + '" onclick="S.soTab=\'' + t[0] + '\';renderSo()">' + t[1] + ' ' + t[2] + '</button>'; }).join('') + '</div>';
  var card = function (g, i) {
    var dem = g.demands, pend = dem.reduce(function (a, d) { return a + d.balance; }, 0), others = dem.filter(function (d) { return !d.mine; });
    var amt = g.possible > 0 ? '<b>&#8377;' + short(g.possible) + '</b><small>can set off</small>' : '<b class="amb">&#8377;' + short(g.wrong) + '</b><small>PMT-09 first</small>';
    var tag = g.status === 'lost' ? '<span class="sopl red">Lost – ledger already used</span>' : g.status === 'reason' ? '<span class="sopl blu">' + esc(g.reason.reason) + ' · till ' + esc(g.reason.till) + '</span>' : '';
    var who = dem.filter(function (d) { return d.allocName; }).map(function (d) { return d.allocName; }).filter(function (v, k, a) { return a.indexOf(v) === k; });
    return '<div class="soc" onclick="openSoG(' + i + ')"><div class="sog">' + (g.status === 'open' && g.possible > 0 ? '<i class="sdot"></i>' : '<i class="sdot off"></i>') + '<div class="t"><b>' + esc(g.name) + '</b><span>' + esc(g.gstin) + ' · ' + dem.length + ' demand' + (dem.length > 1 ? 's' : '') + ' · &#8377;' + short(pend) + '</span></div><div class="a">' + amt + '</div></div>' +
      '<div class="sol">' + esc(soLedLine(g)) + (g.status === 'open' && g.openDays ? ' · open ' + g.openDays + ' d' : '') + soStale(g) + (who.length && !S.staff ? ' ' + who.map(function (n) { return '<span class="sopl blu">' + esc(n) + '</span>'; }).join(' ') : '') +
      (g.status === 'open' && g.reason && !g.reason.valid ? ' <span class="sopl amb">re-confirm reason</span>' : '') + (tag ? ' ' + tag : '') + (others.length && S.staff ? ' <span class="sopl">' + others.length + ' more demand with others</span>' : '') + '</div></div>';
  };
  SO.view = S.soTab === 'why' ? why : open;
  if (S.soTab === 'done') h += done.length ? done.map(function (x) {
      return '<div class="soc" style="cursor:default"><div class="sog"><i class="sdot ok"></i><div class="t"><b>' + esc(x.name) + '</b><span>' + esc(x.demandId) + ' · ' + esc(x.date) + ' · Ref ' + esc(x.ref || '–') + '</span></div><div class="a"><b class="grn">&#8377;' + short(x.amount) + '</b><small>' + esc(x.mode) + '</small></div></div>' +
        '<div class="sol">' + esc(x.by) + (x.remarks ? ' · ' + esc(x.remarks) : '') + ' <button class="mb" onclick="soCorrect(\'' + esc(x.demandId) + '\',\'' + esc(x.at) + '\')">Correct</button></div></div>'; }).join('')
    : '<div class="empty">No set-off entered in ' + esc(S.so.monthLabel) + ' yet</div>';
  else h += SO.view.length ? SO.view.map(card).join('') : '<div class="empty">' + (S.soTab === 'open' ? 'Nothing can be set off now. It appears here when the Division uploads the BOWeb ledger, or when you enter a ledger balance.' : 'No reasons given') + '</div>';
  h += '<div class="hint" style="padding:10px 16px 24px">Balances come from the BOWeb ledger uploaded by the Division. No upload yet for a case? <button class="lnk" style="display:inline;width:auto;margin:0;padding:0" onclick="openLedger()">Enter the ledger balance yourself</button> – the next upload replaces it.</div>';
  el.innerHTML = h;
}
function soG() { return SO.g; }
function openSoG(i) {
  SO.g = SO.view[i]; var dm = SO.g.demands.filter(function (d) { return d.mine; });
  SO.dem = (dm.find(function (d) { return d.possible > 0; }) || dm[0] || SO.g.demands[0]).demandId;
  show('sSoG', { mode: 'bar', t: SO.g.name, s: SO.g.gstin + ' · ' + SO.g.demands.length + ' demand' + (SO.g.demands.length > 1 ? 's' : '') });
  renderSoG();
}
function soHow(d, g) {
  if (!d.how.length) return d.possible ? '' : (g.wrong ? '' : 'Nothing can be set off against this demand from what is left in the ledger.');
  return d.how.map(function (x) {
    if (x[0] === 'note') return '<span class="amb">' + (x[3] === 'break-up needed' ? 'Demand break-up not fetched from BOWeb yet – the set-off cannot be confirmed. Ask the Division Admin.' : 'Credit can be used only after the break-up is known') + '</span>';
    if (!x[1]) return x[0] + ' &#8377;' + inr(x[4]) + ' → ' + (x[3] === 'tax' ? 'tax part' : 'demand');
    return x[0] + ' ' + HN[x[1]] + ' &#8377;' + inr(x[4]) + ' → ' + HN[x[2]] + ' ' + x[3];
  }).join('<br>');
}
function renderSoG() {
  var g = SO.g; if (!g) return;
  var fresh = (S.so && S.so.list || []).find(function (x) { return x.gstin === g.gstin; }); if (fresh) g = SO.g = fresh;
  var L = g.ledger, mine = g.demands.filter(function (d) { return d.mine; }), d = g.demands.find(function (x) { return x.demandId === SO.dem; }) || mine[0] || g.demands[0];
  var h = '<div class="sec"><h4><i>' + ic('ledger') + '</i>Ledger<em>' + (g.src === 'BOWeb' ? 'BOWeb · ' : 'Entered by hand · ') + esc(g.asOn) + '</em></h4>';
  if (L.heads) h += '<table class="bot"><tr><th></th><th>IGST</th><th>CGST</th><th>SGST</th><th>Cess</th></tr>' + [['Cash', L.cash], ['Credit', L.cr]].map(function (r) { return '<tr><td>' + r[0] + '</td>' + r[1].map(function (x) { return '<td>' + (x ? short(x) : '–') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
  if (L.heads && L.cm) h += cmTable(L.cm);
  else h += '<div class="soln"><span>Cash</span><b>&#8377;' + inr(L.cash[0]) + '</b></div><div class="soln"><span>Credit</span><b>&#8377;' + inr(L.cr[0]) + '</b></div>';
  if (L.spentAfter) h += '<div class="hint" style="margin-top:6px">&#8377;' + inr(L.spentAfter) + ' set off after this balance was read is already taken out.</div>';
  h += soStale(g) ? '<div style="margin-top:6px">' + soStale(g) + '</div>' : '';
  h += '</div>';
  if (g.reason) h += '<div class="sec soprev' + (g.reason.valid ? '' : ' exp') + '"><b>Reason given earlier</b><div>' + esc(g.reason.reason) + (g.reason.remark ? ' – ' + esc(g.reason.remark) : '') + '</div><small>' + esc(g.reason.on) + ' by ' + esc(g.reason.by) + ' · ' + (g.reason.valid ? 'valid till ' : 'expired on ') + esc(g.reason.till) + '</small>' +
    '<div class="two"><button class="btn" onclick="soConfirm()">Confirm</button><button class="btn sec2" onclick="openSoF(\'why\')">Change</button></div></div>';
  h += '<div class="sec"><h4><i>' + ic('list') + '</i>Demand<em>oldest first</em></h4>';
  if (mine.length > 1) h += '<select id="soDem" onchange="SO.dem=this.value;renderSoG()">' + mine.map(function (x) { return '<option value="' + esc(x.demandId) + '"' + (x.demandId === d.demandId ? ' selected' : '') + '>' + esc(x.demandId) + ' · ' + esc(x.date) + ' · ₹' + short(x.possible) + '</option>'; }).join('') + '</select>';
  h += '<div class="soln"><span>' + esc(d.demandId) + ' · ' + esc(d.date) + '</span><b>pending &#8377;' + short(d.balance) + '</b></div>' +
    '<div class="sobig"><span>Can set off now</span><b>&#8377;' + inr(d.possible) + '</b></div>';
  var how = soHow(d, g); if (how) h += '<div class="sohow"><b>How</b><br>' + how + '</div>';
  if (g.wrong > 0) h += '<div class="sohow amb">Cash &#8377;' + inr(g.wrong) + ' is under another head' + (g.ledger && g.ledger.cm ? ' or minor head (e.g. under Tax while the demand left is Interest / Penalty)' : '') + ' – it cannot be set off now. The taxpayer must first move it with Form GST PMT-09.</div>';
  var others = g.demands.filter(function (x) { return !x.mine; });
  if (others.length) h += '<div class="hint" style="margin-top:6px">' + others.map(function (x) { return esc(x.demandId) + ' is with ' + esc(x.allocName || x.sto); }).join(' · ') + ' – it uses the same ledger.</div>';
  h += '</div><div class="savebar"><button class="btn" style="background:#1E8A4C" onclick="openSoF(\'done\')">' + ic('check') + ' Set-off done</button><button class="btn sec2 red" onclick="openSoF(\'why\')">Can\'t set off</button></div>';
  $('sSoG').innerHTML = h;
}
function soConfirm() {
  var g = SO.g; busy(true);
  api('saveSetoffReason', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, gstin: g.gstin, reason: g.reason.reason, remark: g.reason.remark, confirm: true })
    .then(function () { busy(false); toast('Reason confirmed for ' + S.so.reasonDays + ' days ✓'); loadSo(function () { goBack(); }); })
    .catch(function (e) { busy(false); toast(String(e)); });
}
/* ---- forms: set-off done / reason ---- */
function openSoF(kind) {
  SO.kind = kind; SO.dup = false; SO.date = todayIso(); SO.calOpen = false;
  var g = SO.g, d = g.demands.find(function (x) { return x.demandId === SO.dem; }) || g.demands[0];
  SO.d = d; SO.doneBy = S.sto;
  show('sSoF', { mode: 'bar', t: kind === 'done' ? 'Set-off done' : 'Can\'t set off', s: (kind === 'done' ? d.demandId + ' · ' : '') + g.name });
  var h = '';
  if (kind === 'done') {
    h = (S.staff ? '<div class="ban info" style="margin:12px 16px 0">Entered by <b>' + esc(S.by) + '</b></div>' : '') +
      '<div class="sec"><label>Amount set off (&#8377;)</label><input id="soAmt" inputmode="numeric" value="' + (d.possible ? inr(d.possible) : '') + '" oninput="soPart()"><div id="soPart" class="hint"></div>' +
      '<label>Reference number</label><input id="soRef" placeholder="Set-off order / DRC reference">' +
      '<label>Date of set-off</label><button class="datebtn" id="soDateB" onclick="SO.calOpen=!SO.calOpen;soCal()"></button><div id="soCal"></div>';
    if (S.staff) {
      var u = (S.meta.units || []).find(function (x) { return x.name === S.unit; }) || { stos: [] };
      h += '<label>Set-off done on BOWeb by (STO)</label><select id="soBy">' + u.stos.map(function (x) { return '<option value="' + esc(x.name) + (x.stoName ? ' · ' + esc(x.stoName) : '') + '"' + (x.name === S.sto ? ' selected' : '') + '>' + esc(x.name) + (x.stoName ? ' · ' + esc(x.stoName) : '') + '</option>'; }).join('') + '</select>';
    }
    h += '<label>Remarks (optional)</label><input id="soRem" maxlength="200"></div>' +
      '<div class="hint" style="padding:0 16px">Saved as a recovery (mode "Ledger set-off") – it counts in the Dashboard. A wrong entry can be corrected later from the Done tab.</div>';
  } else {
    var cur = g.reason ? g.reason.reason : '';
    SO.why = cur;
    h = '<div class="sec"><h4><i>' + ic('doc') + '</i>Reason<em>for all demands of this GSTIN · holds ' + S.so.reasonDays + ' days</em></h4><div class="sors" id="soRs"></div>' +
      '<label>Remark' + ' <small id="soRemN">(optional)</small></label><textarea id="soWhyRem" rows="2" maxlength="300">' + esc(g.reason && g.reason.reason === cur ? g.reason.remark : '') + '</textarea></div>';
  }
  h += '<div id="soErr" class="err" style="margin:10px 16px"></div><div class="savebar"><button class="btn sec2" onclick="goBack()">Cancel</button><button class="btn" onclick="saveSoF()">Save</button></div>';
  $('sSoF').innerHTML = h;
  if (kind === 'done') { soCal(); soPart(); } else soRs();
}
function soRs() {
  $('soRs').innerHTML = S.so.reasons.map(function (r, i) { return '<button class="' + (SO.why === r ? 'on' : '') + '" onclick="SO.why=S.so.reasons[' + i + '];soRs()"><i></i>' + esc(r) + (r === 'Ledger already used' ? '<em>goes to Lost</em>' : '') + '</button>'; }).join('');
  $('soRemN').textContent = SO.why === 'Other' ? '(compulsory)' : '(optional)';
}
function soPart() {
  var a = Number(numVal('soAmt')) || 0, p = SO.d.possible, el = $('soPart');
  el.innerHTML = a && p && a < p ? 'Part of &#8377;' + inr(p) + ' · &#8377;' + inr(p - a) + ' stays open for this GSTIN' : a > SO.d.balance ? '<span class="amb">More than the balance pending (&#8377;' + inr(SO.d.balance) + ')</span>' : '';
}
/* small calendar that opens from the date button */
function soCal() {
  var min = monStart(), max = todayIso(), sel = SO.date;
  $('soDateB').innerHTML = '&#128197; <b>' + dmy(sel) + '</b><em>' + (SO.calOpen ? 'Close ▴' : 'Change ▾') + '</em>';
  if (!SO.calOpen) { $('soCal').innerHTML = ''; return; }
  var ym = (SO.calM || sel.slice(0, 7)), y = +ym.slice(0, 4), m = +ym.slice(5, 7), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate(), lead = (first.getDay() + 6) % 7;
  var p2 = function (n) { return ('0' + n).slice(-2); }, cells = '';
  for (var i = 0; i < lead; i++) cells += '<span></span>';
  for (var dd = 1; dd <= days; dd++) { var iso = y + '-' + p2(m) + '-' + p2(dd), ok = iso >= min && iso <= max;
    cells += '<button' + (ok ? ' onclick="SO.date=\'' + iso + '\';SO.calOpen=false;soCal()"' : ' disabled') + ' class="' + (iso === sel ? 's' : iso === max ? 't' : '') + '">' + dd + '</button>'; }
  var prev = m === 1 ? (y - 1) + '-12' : y + '-' + p2(m - 1), next = m === 12 ? (y + 1) + '-01' : y + '-' + p2(m + 1);
  var name = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  $('soCal').innerHTML = '<div class="socal"><div class="h"><button ' + (prev + '-31' < min ? 'disabled' : 'onclick="SO.calM=\'' + prev + '\';soCal()"') + '>‹</button><b>' + name + '</b><button ' + (next + '-01' > max ? 'disabled' : 'onclick="SO.calM=\'' + next + '\';soCal()"') + '>›</button></div>' +
    '<div class="d"><i>M</i><i>T</i><i>W</i><i>T</i><i>F</i><i>S</i><i>S</i>' + cells + '</div></div>';
}
function saveSoF() {
  var e = $('soErr'); e.textContent = ''; var g = SO.g;
  if (SO.kind === 'done') {
    var a = numVal('soAmt'), ref = $('soRef').value.trim();
    if (!isNum(a) || !(Number(a) > 0)) { e.textContent = 'Please enter the amount set off.'; return; }
    if (!ref) { e.textContent = 'Please enter the reference number.'; return; }
    var p = { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: SO.d.demandId, amount: a, date: SO.date, ref: ref, remarks: $('soRem').value, confirmDup: SO.dup };
    if (S.staff) p.doneBy = $('soBy').value;
    busy(true);
    api('saveSetoff', p).then(function (n) { busy(false); replaceCase(n); toast('Set-off saved ✓'); S.so = null; S.soTab = 'done'; loadSo(); S.stack.pop(); goBack(); })
      .catch(function (err) { busy(false); err = String(err);
        if (err.indexOf('DUP|') === 0) { var x = JSON.parse(err.slice(4)); SO.dup = true; e.innerHTML = 'A recovery of &#8377;' + inr(x.amount) + ' on ' + esc(x.date) + ' is already recorded for this demand (ref ' + esc(x.ref || '–') + ', by ' + esc(x.by) + '). If this is a separate set-off, tap Save again.'; }
        else e.textContent = err; });
  } else {
    var rem = $('soWhyRem').value.trim();
    if (!SO.why) { e.textContent = 'Please select a reason.'; return; }
    if (SO.why === 'Other' && rem.length < 3) { e.textContent = 'Reason "Other": please write a short remark.'; return; }
    busy(true);
    api('saveSetoffReason', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, gstin: g.gstin, reason: SO.why, remark: rem })
      .then(function () { busy(false); toast('Reason saved ✓'); loadSo(); S.stack.pop(); goBack(); })
      .catch(function (err) { busy(false); e.textContent = err; });
  }
}
/* correct / withdraw a set-off entry (same correction screen as recoveries) */
function soCorrect(id, at) {
  var c = caseById(id); if (!c) { toast('Case not found – please refresh.'); return; }
  S.cur = c; busy(true);
  api('getHistory', S.unit, S.sto, S.pin, id, 'sto').then(function (h) { busy(false); S.hist = h; openCorr('rec', at); })
    .catch(function (e) { busy(false); toast(String(e)); });
}

/* ---------------- STO corrects own entry ---------------- */
var CORR = {};
function openCorr(kind, id) {
  var h = S.hist || {}, x = (kind === 'rec' ? h.recoveries : h.actions || []).find(function (y) { return y.id === id; }); if (!x) { toast('Entry not found – please refresh.'); return; }
  CORR = { kind: kind, x: x, change: 'edit', mode: x.mode, action: x.action };
  show('sCorr', { mode: 'bar', t: 'Correct an entry', s: S.cur.name + ' · ' + S.cur.demandId });
  renderCorr();
}
function renderCorr() {
  var x = CORR.x, R = CORR.kind === 'rec', ed = CORR.change === 'edit';
  var h = '<div class="sec"><h4><i>' + ic(R ? 'cash' : 'gavel') + '</i>Entry to correct</h4><div class="orig"><b>' + (R ? 'Recovery ₹' + inr(x.amount) + '</b> · ' + esc(x.mode) : esc(stepShort(x.action)) + '</b>') +
    '<small>' + (R ? 'Recovery' : 'Action') + ' date ' + dmy(x.date) + (x.ref ? ' · ' + esc(x.ref) : '') + ' · entered by ' + esc(x.by) + '</small></div></div>' +
    '<div class="sec"><h4><i>' + ic('edit') + '</i>What is wrong?</h4><div class="kind"><button class="' + (ed ? 'on' : '') + '" onclick="CORR.change=\'edit\';renderCorr()">' + (R ? 'Wrong amount / date / mode' : 'Wrong action / date') + '<small>Enter the correct details</small></button>' +
    '<button class="' + (ed ? '' : 'on') + '" onclick="CORR.change=\'delete\';renderCorr()">Delete this entry<small>Wrong case or entered twice</small></button></div>';
  if (ed && R) h += '<div class="row2" style="margin-top:6px"><div><label>Correct amount</label><input id="cAmt" inputmode="numeric" value="' + inr(x.amount) + '" oninput="corrCmp()"></div><div><label>Recovery date</label><input id="cDate" type="date" value="' + esc(x.date) + '" min="' + monStart() + '" max="' + todayIso() + '" oninput="corrCmp()"></div></div>' +
    '<label>Mode</label><div class="chips" id="cModes">' + S.meta.recoveryModes.map(function (m, i) { return '<button class="chip' + (CORR.mode === m ? ' on' : '') + '" onclick="CORR.mode=S.meta.recoveryModes[' + i + '];renderCorr()">' + esc(m) + '</button>'; }).join('') + '</div>' +
    '<label>DRC-03 / Challan / Reference no.</label><input id="cRef" value="' + esc(x.ref || '') + '"><div id="cCmp"></div>';
  if (ed && !R) h += '<label>Action</label><div class="chips">' + actTypes().map(function (t, i) { return '<button class="chip' + (CORR.action === t ? ' on' : '') + '" onclick="CORR.action=actTypes()[' + i + '];renderCorr()">' + esc(stepShort(t)) + '</button>'; }).join('') + '</div>' +
    '<label>Action date</label><input id="cDate" type="date" value="' + esc(x.date) + '" max="' + todayIso() + '">';
  if (!ed) h += '<div class="ban" style="margin:10px 0 0;background:#FBE1E3;border-color:#F3C3C8;color:#7A1A26"><b style="color:#A1182B">' + ic('alert') + ' This entry will be removed</b>It stays visible in the history as "Deleted", with your reason.</div>';
  h += '</div><div class="sec"><h4><i>' + ic('doc') + '</i>Reason (compulsory)</h4><textarea id="cReason" rows="2" maxlength="300" style="margin-top:8px" placeholder="e.g. Typing mistake – DRC-03 shows ₹12,465"></textarea>' +
    '<div class="hint" style="margin-top:6px">The change is saved at once. The old figure and your reason stay in the history and in the sheet "Corrections" (seen by the Unit Head and Division office).</div></div>' +
    '<div id="cErr" class="err" style="margin:10px 16px"></div><div class="savebar"><button class="btn sec2" onclick="goBack()">Cancel</button><button class="btn" onclick="saveCorr()">' + (ed ? 'Save correction' : 'Delete entry') + '</button></div>';
  var keep = $('cReason') ? $('cReason').value : '';
  $('sCorr').innerHTML = h; $('cReason').value = keep; corrCmp();
}
function corrCmp() {
  if (!$('cCmp')) return; var a = Number(String($('cAmt').value).replace(/[,\s]/g, '')) || 0, x = CORR.x;
  $('cCmp').innerHTML = a && a !== Number(x.amount) ? '<div class="cmp"><span>Amount:</span><span class="old">₹' + inr(x.amount) + '</span><span>→</span><span class="new">₹' + inr(a) + '</span></div>' : '';
}
function saveCorr() {
  var x = CORR.x, R = CORR.kind === 'rec', ed = CORR.change === 'edit', e = $('cErr'), reason = $('cReason').value.trim(); e.textContent = '';
  var p = { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: S.cur.demandId, kind: CORR.kind, at: x.id, change: ed ? 'edit' : 'delete', reason: reason };
  if (ed && R) { p.amount = String($('cAmt').value).replace(/[,\s]/g, ''); p.date = $('cDate').value; p.mode = CORR.mode; p.ref = $('cRef').value.trim();
    if (!(Number(p.amount) > 0)) { e.textContent = 'Please enter the correct amount.'; return; }
    if (p.date < monStart()) { e.textContent = 'Only recoveries made in ' + S.d.monthLabel + ' (' + dmy(monStart()) + ' to today) can be entered.'; return; } }
  if (ed && !R) { p.action = CORR.action; p.date = $('cDate').value; }
  if (reason.length < 5) { e.textContent = 'Please write the reason for the correction.'; return; }
  if (!ed && !confirm('Delete this entry? It will stay in the history as "Deleted".')) return;
  busy(true);
  api('correctEntry', p).then(function (n) {
    busy(false); replaceCase(n); toast(ed ? 'Correction saved ✓' : 'Entry deleted ✓'); goBack(); if (S.so) loadSo();
    api('getCases', S.unit, S.sto, S.pin, 'sto').then(function (d) { S.d = d; cachePut(); S.cur = caseById(n.demandId) || S.cur; if (REFRESH[S.screen]) REFRESH[S.screen](); }).catch(function () {});
    if (S.screen === 'sRec') openRec(n.demandId); else if (S.screen === 'sAct') loadActHist(n.demandId);
  }).catch(function (err) { busy(false); e.textContent = err; });
}

/* ---------------- actions form ---------------- */
var ACTIONS = [
  { k: 'spot', t: 'Spot visits', i: ic('pin'), re: /^spot visit$/i }, { k: 'bank', t: 'Bank attachments', i: ic('bank'), re: /bank/i },
  { k: 'stock', t: 'Stock attachments', i: ic('box'), re: /stock/i }, { k: 'itc', t: 'ITC set-off', i: ic('swap'), re: /itc/i },
  { k: 'third', t: 'Third-party attachments', i: ic('users'), re: /third party/i }, { k: 'share', t: 'Share / MF attachments', i: ic('trend'), re: /share|debenture|mutual/i },
  { k: 'rrc', t: 'RRC (other jurisdiction)', i: ic('globe'), re: /rrc|other jurisdiction/i }, { k: 'prop', t: 'Property attachments', i: ic('home'), re: /property|auction/i },
  { k: 'fir', t: 'Police complaints (FIR)', i: ic('siren'), re: /police|fir\b/i }, { k: 'notice', t: 'Notices / reminders', i: ic('mail'), re: /notice|reminder/i },
  { k: 'pay', t: 'Payments by taxpayer', i: ic('card'), re: /payment|drc-03/i }, { k: 'other', t: 'Other actions', i: ic('edit'), re: /./ }
];
function actKey(step) { for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].re.test(step)) return ACTIONS[i].k; return 'other'; }
function actOf(k) { return ACTIONS.find(function (a) { return a.k === k; }); }
function actIcon(step) { return actOf(actKey(step)).i; }
function openAct(id) {
  var c = caseById(id); if (!c) return; S.cur = c; S.actType = '';
  show('sAct', { mode: 'bar', t: c.name, s: c.gstin + ' · ' + c.type, k: caseKpis(c) });
  ['aRef', 'aRem'].forEach(function (k) { $(k).value = ''; }); $('aDate').value = todayIso(); $('aDate').max = todayIso(); $('aErr').textContent = '';
  $('actBox').innerHTML = caseBox(c);
  renderActTypes(); loadActHist(id);
}
function actTypes() { return ['Spot visit'].concat(S.cur.type === 'Cancelled' ? S.meta.stepsCancelled : S.meta.stepsActive); }
function renderActTypes() {
  $('aTypes').innerHTML = actTypes().map(function (t, i) { return '<button class="chip' + (S.actType === t ? ' on' : '') + '" onclick="S.actType=actTypes()[' + i + '];renderActTypes()">' + actIcon(t) + ' ' + esc(stepShort(t)) + '</button>'; }).join('');
}
function histHtml(items, kind) {
  if (!items.length) return '<div class="hint">' + (kind === 'act' ? 'No action recorded yet.' : 'Nothing recorded yet.') + '</div>';
  var out = '', lastM = '';
  items.forEach(function (x) {
    if (x.month !== lastM) { lastM = x.month; out += '<div class="mh">' + (x.month === S.d.month ? 'This month' : monthLabel(x.month)) + '</div>'; }
    out += x.html;
  });
  return out;
}
function monthLabel(k) { var m = String(k).match(/^(\d{4})-(\d{2})$/); return m ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m[2]) - 1] + '-' + m[1] : k; }
function corrMap(h) { var m = {}; (h.corrections || []).forEach(function (c) { if (c.change === 'Corrected') (m[c.id] = m[c.id] || []).push(c); }); return m; }
function fixHtml(kind, x, cm) {
  var t = (cm[x.id] || []).map(function (c) { return '<div class="fx">' + ic('edit') + ' <span class="chipP ok">Corrected</span> ' + esc(String(c.on).slice(0, 10).split('-').reverse().join('-')) + ' – ' + esc(c.reason) + '<br><s>' + esc(c.old) + '</s></div>'; }).join('');
  if (S.role === 'sto' && S.d && x.month === S.d.month && x.id && (!S.staff || x.by === S.by)) t += '<div class="fx"><a onclick="openCorr(\'' + kind + '\',\'' + esc(x.id) + '\')">' + ic('edit') + ' Correct this entry</a></div>';
  return t;
}
function recEv(r, cm) { return '<div class="ev"><i>' + ic('cash') + '</i><div><b>&#8377;' + inr(r.amount) + ' · ' + esc(r.mode) + '</b><small>' + dmy(r.date) + (r.ref ? ' · ' + esc(r.ref) : '') + (r.remarks ? ' · ' + esc(r.remarks) : '') + ' · ' + esc(r.by) + '</small>' + fixHtml('rec', r, cm) + '</div></div>'; }
function delItems(h, kind) {
  return (h.corrections || []).filter(function (c) { return c.change === 'Deleted' && (!kind || c.kind === kind); }).map(function (c) {
    return { month: c.month, date: String(c.on).slice(0, 10), html: '<div class="ev del"><i>' + ic(c.kind === 'Recovery' ? 'cash' : 'gavel') + '</i><div><b><s>' + esc(c.kind) + ' · ' + esc(c.old) + '</s> <span class="chipP no">Deleted</span></b><small>Deleted by ' + esc(c.by) + ' on ' + esc(String(c.on).slice(0, 10).split('-').reverse().join('-')) + ' – ' + esc(c.reason) + '</small></div></div>' };
  });
}
function actItems(h) {
  var cm = corrMap(h);
  return h.actions.map(function (a) { return { month: a.month, html: '<div class="ev"><i>' + actIcon(a.action) + '</i><div><b>' + esc(stepShort(a.action)) + '</b><small>' + dmy(a.date) + (a.ref ? ' · ' + esc(a.ref) : '') + (a.remarks ? ' · ' + esc(a.remarks) : '') + ' · ' + esc(a.by) + '</small>' + fixHtml('act', a, cm) + '</div></div>' }; });
}
function loadActHist(id) {
  $('aHist').innerHTML = '<div class="hint">Loading…</div>';
  api('getHistory', S.unit, S.sto, S.pin, id, 'sto').then(function (h) { S.hist = h; $('aHist').innerHTML = histHtml(actItems(h).concat(delItems(h, 'Action')), 'act'); })
    .catch(function () { $('aHist').innerHTML = '<div class="hint">History not available offline.</div>'; });
}
function saveAct() {
  var e = $('aErr'); e.textContent = '';
  if (!S.actType) { e.textContent = 'Please select the action taken.'; return; }
  if (!$('aDate').value) { e.textContent = 'Please enter the date.'; return; }
  if (/^other/i.test(S.actType) && !$('aRem').value.trim()) { e.textContent = 'Please describe the action in Remarks.'; return; }
  var sendA = function (dup) { busy(true);
  api('saveAction', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: S.cur.demandId, action: S.actType, date: $('aDate').value, ref: $('aRef').value, remarks: $('aRem').value, confirmDup: !!dup })
    .then(function (n) { busy(false); var old = caseById(n.demandId); n.actsMonth = (old && old.actsMonth || 0) + 1; var i = S.d.cases.indexOf(old); if (i >= 0) S.d.cases[i] = n; cachePut(); toast('Action added ✓'); goBack(); })
    .catch(function (err) {
      busy(false); err = String(err);
      if (err.indexOf('DUP|') !== 0) { e.textContent = err; return; }
      var p = JSON.parse(err.slice(4));
      dupSheet({ title: 'Same action already recorded?', sub: 'This case already has this action on the same date.', needRef: false,
        tick: 'This is a <b>separate action</b>, not the same one recorded earlier.',
        rows: [['Action', esc(stepShort(p.action)), esc(stepShort(S.actType)), true], ['Date', esc(p.date), dmy($('aDate').value), true], ['Reference', esc(p.ref || '–'), esc($('aRef').value || '–')], ['Entered', esc(p.at) + '<br>' + esc(p.by), 'now']],
        yes: function () { sendA(true); } });
    }); };
  sendA(false);
}

/* ---------------- case summary ---------------- */
function openCaseHist(id) { openCase(id, false, true); }
function openCase(id, again, histOnly) {
  var c = caseById(id); if (!c) return; S.cur = c;
  if (!again) S.caseHist = !!histOnly;
  $('sCase').classList.toggle('honly', !!S.caseHist);              // Actions → History: only case details and history
  var ro = S.role !== 'sto', head = { mode: 'bar', t: c.name, s: c.gstin + ' · ' + c.type + ' · Sec ' + c.section, k: S.caseHist ? '' : caseKpis(c) };
  if (again) setHead(head); else show('sCase', head);
  renderHubAlloc(c, null);
  var rec = c.cat === 'Recoverable';
  $('hubCat').classList.toggle('hide', rec);
  $('hubCat').innerHTML = '<b>Category: ' + esc(c.cat || 'Not decided') + '</b>' + esc(c.catDetails || '') + (c.cat ? '' : ' Decide the category in Case Categories.');
  var last = c.stepDate || c.spotDate ? (c.stepDate >= c.spotDate ? stepShort(c.step) + ' · ' + dmy(c.stepDate) : 'Spot visit · ' + dmy(c.spotDate)) : 'No action recorded';
  var card = function (bg, ico, top, main, extra, btn) { return '<div class="hb"><i>' + ico + '</i><div class="x"><span>' + top + '</span><b>' + main + '</b>' + (extra || '') + '</div>' + (btn || '') + '</div>'; };
  $('hubCards').innerHTML = !rec ? '' :
    card('', ic('ledger'), 'Ledger · ' + (c.ledgerOn ? ledAge(c) : 'never checked'), c.ledgerOn ? 'Cash &#8377;' + short(c.cash) + ' · Credit &#8377;' + short(c.credit) : '–', c.ledgerOn ? '<br>' + ledChip(c) : '', '') +
    card('', ic('cash'), 'Recovery · this month', '&#8377;' + inr(c.recovered) + ' recovered', c.recMode ? '<br><span>' + esc(c.recMode) + ' · ' + dmy(c.recDate) + '</span>' : '', ro ? '' : '<button class="mb" onclick="openRec(\'' + esc(c.demandId) + '\')">+ Add</button>') +
    card('', ic('gavel'), 'Actions · ' + (c.actsMonth || 0) + ' this month', esc(last), '', ro ? '' : '<button class="mb" onclick="openAct(\'' + esc(c.demandId) + '\')">+ Add</button>');
  renderHubLedger(); renderHubBrk();
  $('hubInfo').innerHTML = [['Demand ID', esc(c.demandId)], ['Recovery ID', esc(c.recoveryId)], ['Demand order date', dmy(c.demandDate)], ['Pending for', daysTxt(c, true)],
    ['Tax period', esc(c.taxPeriod || '–')], ['Year (F.Y.)', esc(fyOf(c) || '–')], ['Section', esc(c.section || '–')], ['Source of demand', esc(c.source || '–')],
    ['Trade name', esc(c.tradeName || '–')], ['Case type', esc(c.type)], ['Demand status', esc(c.demandStatus)],
    ['Original demand', '&#8377;' + inr(c.original)], ['Pending demand (DCR)', '&#8377;' + inr(c.pending)], ['Recovered this month', '&#8377;' + inr(c.recovered)], ['STO', esc(c.unit) + ' · ' + esc(c.sto)],
    ['Last updated', c.updatedOn ? dmy(c.updatedOn) + ' ' + c.updatedOn.slice(11) + ' · ' + esc(c.updatedBy) : '–']]
    .map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('');
  $('hubHist').innerHTML = '<div class="hint">Loading…</div>';
  api('getHistory', S.unit, S.role === 'sto' ? S.sto : c.sto, S.pin, c.demandId, S.role === 'sto' ? 'sto' : 'unit').then(function (h) {
    S.hist = h; var cm = corrMap(h); if (S.cur === c) renderHubAlloc(c, h);
    var items = actItems(h).concat(h.recoveries.map(function (r) { return { month: r.month, date: r.date, html: '<div class="ev"><i>' + ic('cash') + '</i><div><b>Recovered &#8377;' + inr(r.amount) + ' · ' + esc(r.mode) + '</b><small>' + dmy(r.date) + (r.ref ? ' · ' + esc(r.ref) : '') + ' · ' + esc(r.by) + '</small>' + fixHtml('rec', r, cm) + '</div></div>' }; }));
    h.actions.forEach(function (a, i) { items[i].date = a.date; });
    items = items.concat(delItems(h));
    h.categories.filter(function (k) { return String(k.by || '').toLowerCase() !== 'admin'; }).forEach(function (k) { items.push({ month: k.month, date: k.month + '-00', html: '<div class="ev"><i>' + ic('folder') + '</i><div><b>Category: ' + esc(CAT_SHORT[k.category] || k.category) + ' (' + esc(k.how) + ')</b><small>' + esc(k.details || '') + ' ' + esc(k.by) + '</small></div></div>' }); });
    items.sort(function (a, b) { return a.month === b.month ? (b.date || '').localeCompare(a.date || '') : b.month.localeCompare(a.month); });
    $('hubHist').innerHTML = histHtml(items, 'all');
  }).catch(function () { $('hubHist').innerHTML = '<div class="hint">History not available offline.</div>'; });
}
var HUB = {};
function renderHubLedger() {
  var c = S.cur, ro = S.role !== 'sto' || c.cat !== 'Recoverable';
  if (c.cat !== 'Recoverable') { $('hubLedger').classList.add('hide'); return; }
  $('hubLedger').classList.remove('hide');
  var keepMan = HUB.man && HUB.id === c.demandId;
  HUB = { cash: c.cash === '' ? '' : String(c.cash), credit: c.credit === '' ? '' : String(c.credit), head: c.cashHead || 'Yes', reason: c.notAdj || '', id: c.demandId, man: keepMan };
  if (c.boLed && !HUB.man) {
    $('hubLedger').innerHTML = '<h4><i>' + ic('ledger') + '</i>Ledger balance<em>BOWeb · ' + esc(c.boLed.on) + '</em></h4>' + boLedTable(c.boLed) + '<div id="hubRes"></div>' +
      (ro ? '' : '<div class="hint" style="margin-top:8px">Fetched by the Division from BOWeb – nothing to enter. <button class="lnk" style="display:inline;width:auto;margin:0;padding:0" onclick="HUB.man=true;HUB.id=S.cur.demandId;renderHubLedger()">Have a newer balance? Enter it</button></div>');
    $('hubRes').innerHTML = resBox(ledgerCalc({ balance: c.balance, cash: c.cash, credit: c.credit, tax: c.tax, interest: c.interest, penalty: c.penalty, brk: c.boBrk, led: c.boLed }), c);
    return;
  }
  $('hubLedger').innerHTML = '<h4><i>' + ic('ledger') + '</i>Ledger check<em>' + (c.ledgerOn ? ledAge(c).replace(/<[^>]+>/g, '') : 'never checked') + '</em></h4>' +
    (ro ? '<div class="hint">Cash &#8377;' + inr(c.cash) + ' · Credit &#8377;' + inr(c.credit) + (c.notAdj ? '<br>Reason not adjusted: ' + esc(c.notAdj) : '') + '</div><div id="hubRes"></div>' :
    '<div class="row2"><div><label>Cash ledger (all heads)</label><input id="hCash" inputmode="numeric" value="' + HUB.cash + '" placeholder="0" oninput="hubCalc()"></div>' +
    '<div><label>Credit ledger (ITC)</label><input id="hCred" inputmode="numeric" value="' + HUB.credit + '" placeholder="0" oninput="hubCalc()"></div></div>' +
    '<div id="hHeadW"><label>Is the cash under the same head as the demand?</label><div class="seg" id="hHead"><button data-v="Yes" onclick="HUB.head=\'Yes\';hubCalc()">Yes</button><button data-v="No" onclick="HUB.head=\'No\';hubCalc()">No – PMT-09 needed</button></div></div>' +
    '<div id="hubRes"></div><label>If not adjusted, why?</label><select id="hReason" onchange="hubReason()"><option value="">— Select reason —</option>' +
    S.meta.notAdjReasons.filter(function (r) { return !/not cooperating/i.test(r); }).map(function (r) { return '<option' + (HUB.reason === r || (r === 'Other' && /^Other\s*[:–-]/.test(HUB.reason)) ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>' +
    '<div id="hRemW" class="hide"><label>Remark (short) – compulsory for "Other"</label><input id="hRem" maxlength="120" placeholder="e.g. Taxpayer asked for 15 days to pay" value="' + esc((HUB.reason.match(/^Other\s*[:–-]\s*(.*)$/) || [])[1] || '') + '"></div>' +
    '<button class="btn sm" onclick="hubSaveLedger()">Save ledger check</button>');
  hubCalc(); if ($('hReason')) hubReason();
}
function hubReason() { $('hRemW').classList.toggle('hide', $('hReason').value !== 'Other'); }
function hubCalc() {
  var c = S.cur, ro = S.role !== 'sto';
  var cash = ro ? c.cash : ($('hCash').value.replace(/[,\s]/g, '') || (c.cash === '' && $('hCred').value === '' ? '' : '0'));
  var cred = ro ? c.credit : ($('hCred').value.replace(/[,\s]/g, '') || (cash === '' ? '' : '0'));
  if (!ro) { $('hHeadW').classList.toggle('hide', !(Number(cash) > 0)); [].forEach.call($('hHead').children, function (b) { b.classList.toggle('on', b.getAttribute('data-v') === HUB.head); }); }
  var r = ledgerCalc({ balance: c.balance, cash: cash, credit: cred, cashHead: HUB.head, tax: c.tax, interest: c.interest, penalty: c.penalty, brk: ro ? c.boBrk : '', led: ro ? c.boLed : '' });
  $('hubRes').innerHTML = resBox(r, c);
}
function resBox(r, c) {
  if (r.group === 'U') return '<div class="res U" style="margin:10px 0 0"><div class="h"><b>Ledger not checked yet</b></div></div>';
  var g = GROUPS[r.group], intPen = (Number(c.interest) || 0) + (Number(c.penalty) || 0), warn = '';
  if (r.group === 'A' && intPen > 0 && r.credit > r.fromCredit) warn = 'Interest + Penalty &#8377;' + inr(intPen) + ' cannot be paid from credit. Ask the taxpayer to pay it in cash.';
  if (r.group === 'P' || (r.heads && r.wrong > 0)) warn = (warn ? warn + '<br>' : '') + 'Cash &#8377;' + inr(r.wrong) + ' is under a different head' + (r.minor ? ' or minor head (e.g. Tax instead of Interest / Penalty)' : '') + '. It cannot be set off now – ask the taxpayer to transfer it with Form GST PMT-09, then adjust.';
  if (r.group === 'C') warn = 'Credit &#8377;' + inr(r.credit) + ' cannot be used: ' + (r.heads ? 'the demand left is interest / penalty, or the credit is under a head that cannot pay it (CGST credit cannot pay SGST and vice versa).' : 'the pending demand is interest / penalty.') + ' Ask for cash payment or use other recovery modes.';
  if (r.group === 'B') warn = r.bo ? 'The demand break-up has not been fetched from BOWeb yet, so the set-off cannot be confirmed. The Division Admin will upload it.' : 'Enter the demand break-up (Tax / Interest / Penalty) below to know how much credit can be used.';
  if (r.group === 'N') warn = 'No balance in the ledgers. Use other recovery modes.';
  return '<div class="res ' + r.group + '" style="margin:10px 0 0"><div class="h"><b>' + g[1].toUpperCase() + '</b>' + (r.group === 'A' ? '<span class="lg LA">Set off within ' + S.d.setoffDays + ' days</span>' : '') + '</div>' +
    (r.group === 'A' ? '<div class="amt">&#8377;' + inr(r.adjustable) + '</div><div class="ln"><span>From cash ledger</span><b>&#8377;' + inr(r.fromCash) + '</b></div>' +
      '<div class="ln"><span>From credit (against tax only' + (r.heads ? ', head-wise' : '') + ')</span><b>&#8377;' + inr(r.fromCredit) + '</b></div>' : '') + (warn ? '<div class="warn">' + warn + '</div>' : '') + '</div>';
}
function hubSaveLedger() {
  var cash = $('hCash').value.replace(/[,\s]/g, '') || '0', cred = $('hCred').value.replace(/[,\s]/g, '') || '0';
  if (!isNum(cash) || !isNum(cred)) { toast('Please enter numbers only.'); return; }
  var reason = $('hReason').value;
  if (reason === 'Other') { var rm = $('hRem').value.trim(); if (rm.length < 3) { toast('Reason "Other": please write a short remark.'); $('hRem').focus(); return; } reason = 'Other: ' + rm; }
  busy(true);
  api('saveLedger', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: S.cur.demandId, cash: cash, credit: cred, cashHead: HUB.head, reason: reason })
    .then(function (n) { busy(false); replaceCase(n); toast('Ledger saved ✓'); openCase(n.demandId, true); })
    .catch(function (e) { busy(false); toast(String(e)); });
}
function renderHubBrk() {
  var c = S.cur, ro = S.role !== 'sto', has = c.tax !== '' || c.interest !== '' || c.penalty !== '';
  if (c.cat !== 'Recoverable') { $('hubBrk').classList.add('hide'); return; }
  $('hubBrk').classList.remove('hide');
  var v = function (k) { return c[k] === '' ? '' : c[k]; };
  if (c.boBrk) {
    var tot = boTot(c.boBrk), diff = Math.abs(tot - c.balance) > 1;
    $('hubBrk').innerHTML = '<h4><i>' + ic('list') + '</i>Demand break-up<em>BOWeb · ' + esc(c.boBrk.on) + '</em></h4>' + boBrkTable(c.boBrk) +
      '<div class="hint" style="margin-top:6px">' + (tot === 0 ? '<b style="color:#A1182B">BOWeb shows NIL closing balance for this demand.</b> Check whether it is paid and tell the Division.' :
        'Closing balance on BOWeb &#8377;' + inr(tot) + (diff ? ' · <b style="color:#9A5B00">balance in this app &#8377;' + inr(c.balance) + '</b>' : ' <span style="color:#17663A">&#10003; same as app</span>')) + '<br>Taken from BOWeb by the Division – nothing to enter.</div>';
    return;
  }
  $('hubBrk').innerHTML = '<h4><i>' + ic('list') + '</i>Demand break-up<em>enter once</em></h4>' + (ro ? (has ? '<div class="row3" style="font-size:12.5px;margin-top:6px"><div>Tax<br><b>&#8377;' + short(c.tax) + '</b></div><div>Interest<br><b>&#8377;' + short(c.interest) + '</b></div><div>Penalty<br><b>&#8377;' + short(c.penalty) + '</b></div></div>' : '<div class="hint">Not entered.</div>') :
    '<div class="row3"><div><label>Tax</label><input id="bTax" inputmode="numeric" value="' + v('tax') + '" oninput="brkCheck()"></div><div><label>Interest</label><input id="bInt" inputmode="numeric" value="' + v('interest') + '" oninput="brkCheck()"></div><div><label>Penalty</label><input id="bPen" inputmode="numeric" value="' + v('penalty') + '" oninput="brkCheck()"></div></div>' +
    '<div class="hint" id="bChk"></div><button class="btn sm sec2" onclick="saveBrk()">Save break-up</button>');
  if (!ro) brkCheck();
}
function brkCheck() {
  var t = ['bTax', 'bInt', 'bPen'].reduce(function (a, k) { return a + (Number(numVal(k)) || 0); }, 0), p = S.cur.pending;
  $('bChk').innerHTML = !t ? 'Enter the break-up from the DRC-07 / demand order.' : (Math.abs(t - p) <= 1 ? '<span style="color:#17663A">&#10003; Matches pending demand &#8377;' + inr(p) + '</span>' : 'Total &#8377;' + inr(t) + ' · pending demand (DCR) &#8377;' + inr(p));
}
function saveBrk() {
  var t = numVal('bTax'), i = numVal('bInt'), p = numVal('bPen');
  if ([t, i, p].some(function (x) { return x !== '' && !isNum(x); })) { toast('Please enter numbers only.'); return; }
  busy(true);
  api('saveBreakup', { unit: S.unit, sto: S.sto, pin: S.pin, by: S.by, demandId: S.cur.demandId, tax: t, interest: i, penalty: p })
    .then(function (n) { busy(false); replaceCase(n); toast('Break-up saved ✓'); openCase(n.demandId, true); })
    .catch(function (e) { busy(false); toast(String(e)); });
}

var BO_H = [['I', 'IGST'], ['C', 'CGST'], ['S', 'SGST'], ['X', 'Cess']];
function boTot(b) { var t = 0; BO_H.forEach(function (h) { (b.h[h[0]] || []).forEach(function (x) { t += Number(x) || 0; }); }); return t; }
function boBrkTable(b) {
  var T = [0, 0, 0, 0], rows = BO_H.filter(function (h) { return b.h[h[0]]; }).map(function (h) {
    var d = b.h[h[0]], o = [d[0], d[1], d[2] + d[3] + d[4]], tot = o[0] + o[1] + o[2];
    o.concat([tot]).forEach(function (x, i) { T[i] += x; });
    return '<tr><td>' + h[1] + '</td>' + o.concat([tot]).map(function (x) { return '<td>' + (x ? short(x) : '–') + '</td>'; }).join('') + '</tr>';
  });
  if (!rows.length) return '<div class="hint">All heads nil.</div>';
  return '<table class="bot"><tr><th></th><th>Tax</th><th>Interest</th><th>Penalty / Fee</th><th>Total</th></tr>' + rows.join('') +
    (rows.length > 1 ? '<tr class="t"><td>Total</td>' + T.map(function (x) { return '<td>' + short(x) + '</td>'; }).join('') + '</tr>' : '') + '</table>';
}
function boLedTable(l) {
  var sum = function (a) { return a.reduce(function (t, x) { return t + (Number(x) || 0); }, 0); };
  var row = function (n, a) { return '<tr><td>' + n + '</td>' + a.map(function (x) { return '<td>' + (x ? short(x) : '–') + '</td>'; }).join('') + '<td><b>' + short(sum(a)) + '</b></td></tr>'; };
  return '<table class="bot"><tr><th></th><th>IGST</th><th>CGST</th><th>SGST</th><th>Cess</th><th>Total</th></tr>' + row('Cash', l.cash) + row('Credit', l.cr || [0, 0, 0, 0]) + '</table>' + (l.cm ? cmTable(l.cm) : '');
}

/* ---------------- Unit Head / Admin ---------------- */
var ROLE = 'unit';
function setRole(r) { ROLE = r; [].forEach.call($('roleSeg').children, function (b) { b.classList.toggle('on', b.getAttribute('data-v') === r); }); $('ruWrap').classList.toggle('hide', r !== 'unit');
  $('roleName').textContent = { jc: 'Joint Commissioner · Divisional Head', dc: 'Deputy Commissioner · Range Head', unit: 'Unit Head of a Ghatak', admin: 'Division Admin · month control' }[r]; }
function loginRole() {
  var pin = $('rpin').value.trim(), e = $('roleErr'); e.textContent = '';
  if (!pin) { e.textContent = 'Please enter the PIN.'; return; }
  busy(true);
  var u = ROLE === 'unit' ? $('ru').value : ''; if (u) store('ru', u);
  api('checkRole', ROLE, u, '', pin).then(function () { busy(false); S.role = ROLE; S.ownUnit = u; S.unit = u; S.pin = pin; S.offUnit = u || S.offUnit; openOff(); })
    .catch(function (x) { busy(false); e.textContent = x; });
}
function openUnitView() {
  S.listMode = 'unit'; S.listF = 'all';
  show('sList', { mode: 'bar', t: S.unit, s: 'View only · ' + S.d.monthLabel + ' · ' + S.d.cases.length + ' cases' });
  renderList();
}
function openAdmin(info) {
  show('sAdmin', { mode: 'bar', t: 'Month control', s: 'Division Admin · ' + info.monthLabel });
  renderAdmin(info);
  $('admArch').innerHTML = '<h4><i>' + ic('refresh') + '</i>Keep the app fast</h4><div class="hint">Checking…</div>';
  api('archiveInfo', S.pin).then(renderArch).catch(function () { $('admArch').innerHTML = ''; });
}
function renderAdmin(info) {
  $('admMonth').innerHTML = '<h4><i>' + ic('calendar') + '</i>Current month</h4><div style="font-size:13px;margin-top:8px;line-height:1.8">Month: <b>' + esc(info.monthLabel) + '</b> · started ' + esc(info.startedOn) +
    '<br>Cases: <b>' + info.cases + '</b>' + (info.noSto ? '<br><b style="color:#C33441">' + ic('alert') + ' ' + info.noSto + (info.noSto > 1 ? ' cases have' : ' case has') + ' no STO</b> – fill the STO column of the Cases sheet (e.g. STO-1). They are not shown to any STO until then.' : '') + '<br>Category decisions: <b>' + info.done + ' of ' + info.cases + '</b> done' + (info.locked ? '' : ' · ' + info.decide + ' new to decide · ' + info.confirm + ' to confirm') + '</div>';
  $('admLockBox').innerHTML = info.locked ? '<div class="ban ok"><b>' + ic('lock') + ' Categories locked for ' + esc(info.monthLabel) + '</b>Locked on ' + esc(info.lockedOn) + '. STOs now see categories as final.</div>' :
    '<div style="margin:10px 14px 0"><button class="btn" style="margin:0" onclick="lockNow()">' + ic('lock') + ' Lock categories for ' + esc(info.monthLabel) +
    '<br><small style="font-weight:400;font-size:11px;opacity:.85">' + (info.decide + info.confirm ? (info.decide + info.confirm) + ' decisions still pending with STOs · they keep the proposed category' : 'All STOs have decided') + (info.changed ? ' · ' + info.changed + ' changed by STOs' : '') + '</small></button></div>';
}
function renderArch(a) {
  var mx = Math.max.apply(null, a.logs.map(function (l) { return l.rows; }).concat([1]));
  $('admArch').innerHTML = '<h4><i>' + ic('refresh') + '</i>Keep the app fast – archive old ledger & category entries</h4>' +
    '<div class="hint" style="margin-top:6px;line-height:1.5">Ledger Log and Category Log grow fastest. Their entries of months before <b>' + esc(monthLabel(a.keepFrom)) + '</b> move to archive tabs in the same Google Sheet (' + esc(a.keepLabel) + ' stay) – nothing is deleted. <b>Recovery and Action logs are never archived</b>, so every case history stays complete. Runs by itself when a new month is started.</div>' +
    '<table class="szt">' + a.logs.map(function (l) { return '<tr><td>' + esc(l.name) + (l.kept ? ' <small style="color:#17663A">· kept in full</small>' : '') + '</td><td style="width:34%"><div class="bar"><i style="width:' + Math.round(l.rows * 100 / mx) + '%"></i></div></td><td>' + inr(l.rows) + ' rows' + (l.archived ? '<small style="display:block;font-weight:400;color:#888">' + inr(l.archived) + ' in archive</small>' : '') + '</td></tr>'; }).join('') + '</table>' +
    (a.move ? '<div class="ban" style="margin:10px 0 0"><b>' + inr(a.move) + ' rows can be archived now</b>The app will then read ' + inr(a.rows - a.move) + ' instead of ' + inr(a.rows) + ' ledger / category rows.</div><button class="btn" style="margin-top:10px" onclick="archNow()">' + ic('check') + ' Archive now</button>'
      : '<div class="ban ok" style="margin:10px 0 0"><b>' + ic('check') + ' Nothing to archive</b>' + (a.moved ? inr(a.moved) + ' rows were just archived. ' : '') + 'Only ' + esc(a.keepLabel) + ' are in the logs.</div>');
}
function archNow() {
  if (!confirm('Move old Ledger Log and Category Log entries to the archive tabs?')) return;
  busy(true); api('archiveNow', S.pin).then(function (a) { busy(false); toast('Archived ✓'); renderArch(a); }).catch(function (e) { busy(false); toast(String(e)); });
}
function lockNow() {
  if (!confirm('Lock categories now? Undecided cases will be treated as Recoverable and STOs cannot change categories this month.')) return;
  busy(true);
  api('lockMonth', S.pin).then(function (info) { busy(false); toast('Locked ✓'); renderAdmin(info); }).catch(function (e) { busy(false); toast(String(e)); });
}
function admViewUnit() {
  var u = $('admUnit').value; busy(true);
  api('getCases', u, 'ALL', S.pin, 'admin').then(function (d) { busy(false); S.unit = u; S.d = d; openUnitView(); }).catch(function (e) { busy(false); toast(String(e)); });
}
function exportCsv(kind) {
  busy(true);
  api('exportRows', S.pin, kind).then(function (r) {
    busy(false);
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var csv = '﻿' + [r.headers].concat(r.rows).map(function (row) { return row.map(q).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = r.name.replace(/[^\w-]+/g, '_') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    toast(r.rows.length + ' rows downloaded ✓');
  }).catch(function (e) { busy(false); toast(String(e)); });
}

/* ---------------- dashboard ---------------- */
function openDash() {
  R.tab = R.tab || 'ov';
  show('sDash', { mode: 'bar', ic: 1, t: 'Dashboard', s: (S.meta ? S.meta.division : '') + ' · public view' });
  var rep = null; try { rep = JSON.parse(recall('report') || 'null'); } catch (e) {}
  if (rep && (!R.data || R.data.month === rep.month)) { R.data = rep; R.stale = true; renderReport(); }
  loadReport(R.data && !R.data.isCurrent ? R.data.month : '');   // current month view always follows the latest month
}
/* closed months are kept on this device (they do not change) – switching to them is instant */
function repGet(m) { try { var o = JSON.parse(localStorage.getItem('rec2_rep_' + m) || 'null'); return o && o.apiVer === API_NEED ? o : null; } catch (e) { return null; } }
function repPut(r) {
  if (r.isCurrent) return;
  try { localStorage.setItem('rec2_rep_' + r.month, JSON.stringify(r)); } catch (e) {
    try { Object.keys(localStorage).filter(function (k) { return k.indexOf('rec2_rep_') === 0; }).sort().slice(0, 3).forEach(function (k) { localStorage.removeItem(k); }); } catch (e2) {}
  }
}
function prefetchMonths(r) {                                   // quietly fetch the 2 latest closed months
  (r.months || []).map(function (m) { return m[0]; }).filter(function (m) { return m !== r.month && !repGet(m); }).slice(0, 2)
    .forEach(function (m, i) { setTimeout(function () { api('getReport', m).then(repPut).catch(function () {}); }, 1500 + i * 1500); });
}
function loadReport(month) {
  var cached = month ? repGet(month) : null;
  if (cached && (!R.data || R.data.month !== month)) {
    if (R.data && R.data.months) cached.months = R.data.months;
    R.data = cached; R.stale = false; $('dSync').className = 'ban info hide'; renderReport();
    api('getReport', month).then(function (r) { repPut(r); if (R.data && R.data.month === r.month && JSON.stringify(r.rows) !== JSON.stringify(R.data.rows)) { R.data = r; renderReport(); } }).catch(function () {});
    return;
  }
  if (!R.data) busy(true); else { $('dSync').className = 'ban info'; $('dSync').innerHTML = ic('refresh') + ' Getting the latest figures…'; }
  api('getReport', month || '').then(function (r) {
    busy(false); $('dSync').className = 'ban info hide'; R.data = r; R.stale = false; if (r.isCurrent) { store('report', JSON.stringify(r)); prefetchMonths(r); } else repPut(r); renderReport();
  }).catch(function (e) {
    busy(false); $('dSync').className = 'ban stale';
    $('dSync').innerHTML = R.data ? '<b>' + ic('alert') + ' Could not get the latest figures</b>Showing figures saved on this device ' + (R.data.asOn ? 'as on <b style="display:inline">' + esc(R.data.asOn) + '</b>' : '') + ' – they may be old. <button class="lnk" style="display:inline;width:auto;margin:0;padding:0 4px" onclick="loadReport(R.data && !R.data.isCurrent ? R.data.month : \'\')">Try again</button>' : esc(String(e));
  });
}
function setTab(t) { R.tab = t; window.scrollTo(0, 0); renderReport(); }
function setR(k, v) { R[k] = v; renderReport(); }
function pick(r, type) {
  type = type || R.type;
  if (type === 'A') return Object.assign({}, r.A); if (type === 'C') return Object.assign({}, r.C);
  var o = {}; Object.keys(r.A).forEach(function (k) { o[k] = (typeof r.A[k] === 'number') ? r.A[k] + r.C[k] : (r.A[k] > r.C[k] ? r.A[k] : r.C[k]); }); return o;
}
function rowsF(rows, unit) { unit = unit || R.unit; return rows.filter(function (r) { return unit === 'all' || r.unit === unit; }); }
function totals(rows, unit, type) {
  var G = { cases: 0, pending: 0, recovered: 0, updated: 0, ledgerToday: 0, actions: 0, adjustable: 0, avail: 0, overdue: 0, overdueAmt: 0, adjustedLedger: 0, notChecked: 0, gA: 0, gP: 0, gC: 0, gB: 0, gN: 0, gU: 0 };
  rowsF(rows, unit).forEach(function (r) { var f = pick(r, type); for (var k in G) G[k] += f[k] || 0; });
  return G;
}
function soRows(rows) { var o = { possible: 0, done: 0, why: 0, lost: 0, open: 0, open3: 0 }; rows.forEach(function (r) { if (r.so) for (var k in o) o[k] += r.so[k] || 0; }); return o; }
function unitsOf(rows) { var u = []; rows.forEach(function (r) { if (u.indexOf(r.unit) < 0) u.push(r.unit); }); return u; }
function renderReport() {
  var d = R.data; if (!d) return;
  $('dMonth').innerHTML = d.months.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === d.month ? ' selected' : '') + '>' + m[1] + (m[0] === d.month && d.isCurrent ? '' : '') + '</option>'; }).join('');
  var units = unitsOf(d.rows);
  if (R.unit !== 'all' && units.indexOf(R.unit) < 0) R.unit = 'all';
  $('dUnit').innerHTML = '<option value="all">All Units</option>' + units.map(function (u) { return '<option' + (R.unit === u ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('');
  $('dType').value = R.type;
  $('dCmp').innerHTML = cmpRowHtml();
  [].forEach.call($('dTabs').children, function (b) { b.classList.toggle('on', b.getAttribute('data-t') === R.tab); });
  $('dAsOn').innerHTML = esc((d.isCurrent ? 'As on ' + d.asOn : d.monthLabel + ' (closed month)') + ' · Target = ' + d.targetPct + '% of pending demand of Recoverable cases') +
    ' · <button class="lnk" style="display:inline;width:auto;margin:0;padding:0 2px;font-size:12px" onclick="loadReport(R.data && !R.data.isCurrent ? R.data.month : \'\')">' + ic('refresh') + ' Refresh</button> · <span style="opacity:.7">App ' + APP_VER + '</span>' + (d.apiVer === API_NEED ? '' : ' · <b style="color:#A1182B">Script not updated (' + esc(d.apiVer || 'old') + ') – Deploy a new version of Code.gs</b>');
  var f = { ov: renderOverview, rec: renderRecovery, act: renderActions, led: renderLedgerTab, cat: renderCatTab }[R.tab];
  $('dBody').innerHTML = f();
}
function pctOf(r) { var t = r.pending * R.data.targetPct / 100; return t ? r.recovered / t : 0; }
function renderOverview() {
  var d = R.data, G = totals(d.rows), tgt = G.pending * d.targetPct / 100, p = tgt ? G.recovered / tgt : 0, html = '';
  var scope = (R.unit === 'all' ? 'Division' : R.unit) + (R.type === 'all' ? '' : R.type === 'A' ? ' · Active' : ' · Cancelled');
  html += '<div class="hl">' + ringSvg(p, 58) + '<div><span>Recovered in ' + esc(d.monthLabel) + ' · ' + esc(scope) + '</span><b>&#8377;' + short(G.recovered) + '</b><span>of &#8377;' + short(tgt) + ' target · ' + (p * 100).toFixed(1) + '%</span></div></div>';
  html += somCard();
  html += '<div class="kgrid">';
  if (d.isCurrent) {
    html += '<div class="kb"><span>Cases updated (last ' + d.freshDays + ' days)</span><b>' + G.updated + ' / ' + G.cases + '</b></div>' +
      (function () { var x = soRows(rowsF(d.rows)); return '<div class="kb"><span>Ledger set-off this month</span><b>&#8377;' + short(x.done) + ' / ' + short(x.possible) + '</b></div>'; })();
  } else html += '<div class="kb"><span>Recoverable cases</span><b>' + G.cases + '</b></div><div class="kb"><span>Pending demand</span><b>&#8377;' + short(G.pending) + '</b></div>';
  html += '<div class="kb"><span>Actions this month</span><b>' + G.actions + '</b></div>';
  if (d.isCurrent && !d.locked) {
    var pend = 0; rowsF(d.rows).forEach(function (r) { pend += r.decide + r.confirm; });
    html += '<div class="kb"><span>Category decisions pending</span><b style="color:' + (pend ? '#C33441' : '#17663A') + '">' + pend + '</b></div>';
  } else html += '<div class="kb"><span>Adjustable in ledgers</span><b>&#8377;' + short(G.adjustable) + '</b></div>';
  html += '</div>' + perfChart();
  if (d.isCurrent) {
    var noUp = rowsF(d.rows).filter(function (r) { var f = pick(r); return f.cases > 0 && f.updated === 0; });
    var od = rowsF(d.rows).map(function (r) { var f = pick(r); return { r: r, n: f.overdue, a: f.overdueAmt }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.a - a.a; });
    var odAmt = od.reduce(function (a, x) { return a + x.a; }, 0), odN = od.reduce(function (a, x) { return a + x.n; }, 0);
    var any = noUp.length || od.length;
    html += '<div class="al' + (any ? '' : ' okk') + '"><h5>' + (any ? ic('alert') + ' Needs attention' : ic('check') + ' Nothing needs attention') + '</h5>' +
      '<div class="ai"><span class="dot r"></span><span>STOs with no update in ' + d.freshDays + ' days<small>' + (noUp.length ? noUp.slice(0, 8).map(function (r) { return shortU(r.unit) + ' ' + r.sto; }).join(' · ') + (noUp.length > 8 ? ' · +' + (noUp.length - 8) : '') : 'All STOs updated') + '</small></span><b>' + noUp.length + '</b></div>' +
      '<div class="ai"><span class="dot a"></span><span>Ledger adjustable, not set off ' + d.setoffDays + '+ days<small>' + (od.length ? odN + ' cases · ' + od.slice(0, 6).map(function (x) { return shortU(x.r.unit) + ' ' + x.r.sto; }).join(' · ') : 'None') + '</small></span><b>&#8377;' + short(odAmt) + '</b></div></div>';
  }
  var AM = R.rkBy === 'amt';
  var list = rowsF(d.rows).map(function (r) { var f = pick(r); f.unit = r.unit; f.sto = r.sto; f.p = pctOf(f); return f; }).filter(function (f) { return f.cases > 0; })
    .sort(function (a, b) { return AM ? b.recovered - a.recovered || b.p - a.p : b.p - a.p || b.recovered - a.recovered; });
  var topAmt = Math.max.apply(null, list.map(function (f) { return f.recovered; }).concat([1]));
  var medal = [1, 2, 3], shown = R.showAll ? list : list.slice(0, 10);
  html += '<div class="rk"><div class="rkh"><h4>' + ic('trophy') + ' STO ranking · ' + esc(d.monthLabel) + '</h4>' + rkSeg() + '</div>' + shown.map(function (f, i) {
    var m = i < 3 && f.recovered > 0, wv = AM ? f.recovered * 100 / topAmt : f.p * 100;
    return '<div class="rr"><span class="no2">' + (m ? '<span class="md md' + medal[i] + '">' + medal[i] + '</span>' : i + 1) + '</span><span class="nm">' + shortU(f.unit) + ' · ' + esc(f.sto) + '</span><div class="bar"><i style="width:' + Math.min(100, wv).toFixed(0) + '%"></i></div><span class="p">' + (AM ? '&#8377;' + short(f.recovered) + '<small>' + (f.p * 100).toFixed(1) + '%</small>' : (f.p * 100).toFixed(1) + '%<small>&#8377;' + short(f.recovered) + '</small>') + '</span></div>';
  }).join('') + (list.length > 10 ? '<button class="lnk" onclick="R.showAll=!R.showAll;renderReport()">' + (R.showAll ? 'Show top 10' : 'View all ' + list.length + ' STOs ›') + '</button>' : '') + '</div>';
  if (R.unit === 'all') {
    var us = unitsOf(d.rows).map(function (u) { var G2 = totals(d.rows, u); return { u: u, p: pctOf(G2), rec: G2.recovered, n: G2.cases }; }).filter(function (x) { return x.n > 0; })
      .sort(function (a, b) { return AM ? b.rec - a.rec || b.p - a.p : b.p - a.p || b.rec - a.rec; });
    var uTop = Math.max.apply(null, us.map(function (x) { return x.rec; }).concat([1]));
    html += '<div class="rk"><div class="rkh"><h4>' + ic('building') + ' Unit ranking</h4>' + rkSeg() + '</div>' + us.map(function (x) {
      return '<div class="rr"><span class="nm" style="width:130px">' + esc(x.u) + '</span><div class="bar"><i style="width:' + Math.min(100, AM ? x.rec * 100 / uTop : x.p * 100).toFixed(0) + '%"></i></div><span class="p">' + (AM ? '&#8377;' + short(x.rec) + '<small>' + (x.p * 100).toFixed(1) + '%</small>' : (x.p * 100).toFixed(1) + '%<small>&#8377;' + short(x.rec) + '</small>') + '</span></div>';
    }).join('') + '</div>';
  }
  html += '<button class="share" onclick="shareSummary()">' + ic('share') + ' Share summary (WhatsApp)</button><button class="lnk" onclick="window.print()">' + ic('print') + ' Print / Save as PDF</button>';
  return html;
}
/* ---------- STO ranking (division, Active + Cancelled, Recoverable cases) ---------- */
function stoRank(rep) {
  var tp = Number(rep.targetPct) || 0;
  return rep.rows.map(function (r) {
    var pend = r.A.pending + r.C.pending, rec = r.A.recovered + r.C.recovered, tg = pend * tp / 100;
    return { unit: r.unit, sto: r.sto, cases: r.A.cases + r.C.cases, pending: pend, recovered: rec, target: tg, actions: r.A.actions + r.C.actions,
      pct: tg ? rec * 100 / tg : 0, name: (rep.names || {})[r.unit + '|' + r.sto] || '' };
  }).filter(function (x) { return x.cases > 0; }).sort(function (a, b) { return b.pct - a.pct || b.recovered - a.recovered; });
}
var TROPHY = '<svg viewBox="0 0 64 64" class="tro"><defs><linearGradient id="tG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE6A0"/><stop offset=".55" stop-color="#E2B04E"/><stop offset="1" stop-color="#A8771E"/></linearGradient></defs>' +
  '<path d="M20 10h24v14a12 12 0 0 1-24 0z" fill="url(#tG)"/><path d="M20 14h-8v4a9 9 0 0 0 9 9M44 14h8v4a9 9 0 0 1-9 9" fill="none" stroke="url(#tG)" stroke-width="3.4" stroke-linecap="round"/>' +
  '<path d="M28 35h8v8h-8z" fill="url(#tG)"/><rect x="21" y="43" width="22" height="7" rx="2" fill="url(#tG)"/><rect x="17" y="50" width="30" height="5" rx="2" fill="url(#tG)"/>' +
  '<path d="M32 15.5l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" fill="#0B2470" opacity=".75"/></svg>';
function byAmt(rep) { return stoRank(rep).filter(function (x) { return x.recovered > 0; }).sort(function (a, b) { return b.recovered - a.recovered; }); }
function rkSeg() { return '<span class="rks"><button class="' + (R.rkBy === 'amt' ? 'on' : '') + '" onclick="setR(\'rkBy\',\'amt\')">&#8377; Amount</button><button class="' + (R.rkBy === 'pct' ? 'on' : '') + '" onclick="setR(\'rkBy\',\'pct\')">% Target</button></span>'; }
function somCard() {
  var d = R.data, live = d.isCurrent, L = byAmt(d), lead = L[0], prev = null;
  if (live && d.som && d.som.top && d.som.top.length) prev = { label: d.som.monthLabel, w: d.som.top[0] };
  var who = function (x) { return esc(x.sto) + ' · ' + esc(x.unit); };
  var h = '<div class="som2">';
  // ---- main: this month's race (or the winner of a closed month) ----
  h += '<div class="s2Top"><span class="s2K">STO of the Month · ' + esc(d.monthLabel) + '</span>' + (live ? '<span class="s2As"><i class="s2Live"></i>Live · ' + esc(String(d.asOn || '').slice(0, 5)) + '</span>' : '') + '</div>';
  if (!lead) h += '<div class="s2None">' + TROPHY + '<div><b>No recovery recorded yet</b><span>The first STO to record a recovery takes the lead.</span></div></div>';
  else {
    h += '<div class="s2Lead">' + TROPHY + '<div class="s2Who"><span class="s2Tag">' + (live ? 'Leading so far' : 'Winner') + '</span><b>' + who(lead) + '</b>' + (lead.name ? '<span class="s2Nm">' + esc(lead.name) + '</span>' : '') + '</div></div>' +
      '<div class="s2Amt"><div class="s2Big"><span>Amount recovered</span><b>&#8377;' + short(lead.recovered) + '</b></div><div><span>Actions</span><b>' + (lead.actions || 0) + '</b></div><div><span>Cases</span><b>' + lead.cases + '</b></div></div>';
    var rest = L.slice(1, 3);
    if (rest.length) h += '<div class="s2Run">' + rest.map(function (x, k) {
      return '<div class="s2R"><i class="md md' + (k + 2) + '">' + (k + 2) + '</i><div class="s2Rn"><b>' + who(x) + '</b><div class="s2Bar"><i style="width:' + Math.max(3, Math.round(x.recovered * 100 / lead.recovered)) + '%"></i></div></div><span class="s2Ra">&#8377;' + short(x.recovered) + '<small>' + (k === 0 ? '' : '') + '&#8377;' + short(lead.recovered - x.recovered) + ' behind</small></span></div>';
    }).join('') + '</div>';
  }
  // ---- previous month's STO of the Month ----
  if (prev) h += '<div class="s2Prev"><span class="s2PK">' + ic('trophy') + ' Previous month · ' + esc(prev.label) + '</span><div class="s2Pw"><b>' + who(prev.w) + '</b>' + (prev.w.name ? '<span>' + esc(prev.w.name) + '</span>' : '') + '</div><b class="s2Pa">&#8377;' + short(prev.w.recovered) + '</b></div>';
  else if (live) h += '<div class="s2Prev none"><span class="s2PK">' + ic('trophy') + ' Previous month</span><div class="s2Pw"><span>The first STO of the Month will be announced when ' + esc(d.monthLabel) + ' closes.</span></div></div>';
  return h + '</div>';
}
/* Performance comparison: Units (or STOs of the selected Unit) – Recovery / Ledgers / Actions */
function perfChart() {
  var d = R.data, byUnit = R.unit === 'all', pm = R.pm || 'rec';
  var items = byUnit
    ? unitsOf(d.rows).map(function (u) { var g = totals(d.rows, u); g.lab = shortU(u); g.full = u; g.so = soRows(rowsF(d.rows, u)); return g; })
    : rowsF(d.rows).map(function (r) { var g = pick(r); g.lab = r.sto.replace('STO-', 'STO '); g.full = r.unit + ' · ' + r.sto; g.so = soRows([r]); return g; });
  items = items.filter(function (g) { return g.cases > 0; });
  items.forEach(function (g) {
    var chk = d.isCurrent ? g.cases - g.notChecked : g.cases - g.gU, tg = g.pending * d.targetPct / 100;
    if (pm === 'rec') { g.v = g.recovered; g.top = '&#8377;' + short(g.recovered); g.sub = (tg ? (g.recovered * 100 / tg).toFixed(1) : '0.0') + '% of target'; }
    else if (pm === 'led') { g.v = g.so.possible ? g.so.done / g.so.possible : 0; g.top = g.so.possible ? Math.round(g.v * 100) + '%' : '–'; g.sub = g.so.possible ? short(g.so.done) + ' of ' + short(g.so.possible) : 'none possible'; }
    else { g.v = g.actions; g.top = String(g.actions); g.sub = (g.cases ? (g.actions / g.cases).toFixed(1) : '0') + ' per case'; }
  });
  items.sort(function (a, b) { return b.v - a.v; });
  var n = Math.max(items.length, 1), W = 340, H = 214, L = 8, T = 26, B = 46, cw = (W - L * 2) / n, bw = Math.min(38, cw * 0.56);
  var max = Math.max.apply(null, items.map(function (g) { return g.v; }).concat([pm === 'led' ? 1 : 0, 1e-9]));
  var y = function (v) { return T + (H - T - B) * (1 - v / max); }, base = H - B;
  var svg = '<defs><linearGradient id="pbN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A4FB8"/><stop offset="1" stop-color="#0B2470"/></linearGradient>' +
    '<linearGradient id="pbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3D27A"/><stop offset="1" stop-color="#C9993F"/></linearGradient></defs>';
  for (var k = 1; k <= 3; k++) { var gy = (T + (base - T) * k / 4).toFixed(1); svg += '<line x1="' + L + '" x2="' + (W - L) + '" y1="' + gy + '" y2="' + gy + '" stroke="#EFEAE0" stroke-dasharray="3 3"/>'; }
  svg += '<line x1="' + L + '" x2="' + (W - L) + '" y1="' + base + '" y2="' + base + '" stroke="#D9CFB8"/>';
  items.forEach(function (g, i) {
    var cx = L + cw * i + cw / 2, h = Math.max(base - y(g.v), g.v > 0 ? 3 : 0), first = i === 0 && g.v > 0;
    svg += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (base - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="url(#' + (first ? 'pbG' : 'pbN') + ')"><title>' + esc(g.full) + '</title></rect>' +
      '<text x="' + cx.toFixed(1) + '" y="' + (base - h - 6).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + (first ? '#9A6B18' : '#0B2160') + '">' + g.top + '</text>' +
      '<text x="' + cx.toFixed(1) + '" y="' + (base + 15) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0B2160">' + esc(g.lab) + '</text>' +
      '<text x="' + cx.toFixed(1) + '" y="' + (base + 28) + '" text-anchor="middle" font-size="8.2" fill="#8A8676">' + g.sub.replace(' cases', '').replace('% of target', '%') + '</text>';
  });
  var M = { rec: ['Recovery made', 'Amount recovered in ' + esc(d.monthLabel) + ' · small figure = % of target'],
            led: ['Ledger set-off', '% set off of what was possible this month · small figure = set off of possible'],
            act: ['Actions taken', 'Actions recorded in ' + esc(d.monthLabel) + ' · small figure = actions per case'] };
  var seg = [['rec', 'Recovery'], ['led', 'Set-off'], ['act', 'Actions']].map(function (x) { return '<button class="' + (pm === x[0] ? 'on' : '') + '" onclick="setR(\'pm\',\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('');
  return '<div class="chart pc"><div class="pch"><h4>' + ic('chart') + ' ' + (byUnit ? 'Unit-wise' : esc(R.unit) + ' · STO-wise') + ' performance</h4></div>' +
    '<div class="seg pcs">' + seg + '</div><div class="pcm"><b>' + M[pm][0] + '</b> · ' + M[pm][1] + '</div>' +
    (items.length ? '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '">' + svg + '</svg>' : '<div class="empty">No cases</div>') +
    '<div class="pcl"><span><i class="g"></i>Highest</span><span><i class="n"></i>' + (byUnit ? 'Other Units' : 'Other STOs') + '</span>' + (byUnit ? '<span class="tip">Select a Unit above to compare its STOs</span>' : '') + '</div></div>';
}
function trendChart(tgt) {
  var d = R.data, m = d.month.split('-'), days = new Date(Number(m[0]), Number(m[1]), 0).getDate();
  var daily = {}; d.trend.forEach(function (t) { if ((R.unit === 'all' || t[0] === R.unit) && (R.type === 'all' || t[1] === R.type)) { var dd = Number(t[2].slice(8, 10)); if (t[2].slice(0, 7) === d.month) daily[dd] = (daily[dd] || 0) + Number(t[3]); } });
  var upto = d.isCurrent ? Number(d.today.slice(8, 10)) : days, cum = 0, pts = [], max = Math.max(tgt, 1);
  for (var i = 1; i <= upto; i++) { cum += daily[i] || 0; pts.push([i, cum]); }
  max = Math.max(max, cum) * 1.08;
  var W = 320, H = 150, x = function (v) { return 26 + (v - 1) * (W - 34) / Math.max(days - 1, 1); }, y = function (v) { return 10 + (H - 32) * (1 - v / max); };
  var grid = '', step = max / 4;
  for (var g = 0; g <= 4; g++) { var gv = step * g; grid += '<line x1="26" x2="' + (W - 6) + '" y1="' + y(gv).toFixed(1) + '" y2="' + y(gv).toFixed(1) + '" stroke="#EEE"/><text x="0" y="' + (y(gv) + 3).toFixed(1) + '" font-size="8" fill="#999">' + (gv >= 1e7 ? (gv / 1e7).toFixed(1) + 'Cr' : (gv / 1e5).toFixed(0) + 'L') + '</text>'; }
  var line = pts.map(function (p) { return x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1); }).join(' ');
  var lp = pts[pts.length - 1] || [1, 0];
  return '<div class="chart"><h4>Recovery in ' + esc(d.monthLabel) + ' vs target</h4><svg width="100%" viewBox="0 0 ' + W + ' ' + H + '" style="margin-top:6px">' + grid +
    '<line x1="' + x(1) + '" y1="' + y(0) + '" x2="' + x(days) + '" y2="' + y(tgt) + '" stroke="#C9993F" stroke-width="2" stroke-dasharray="5 4"/>' +
    '<text x="' + (x(days) - 70) + '" y="' + (y(tgt) - 5) + '" font-size="9" fill="#A87A22" font-weight="700">Target &#8377;' + short(tgt) + '</text>' +
    (pts.length > 1 ? '<polyline points="' + line + '" fill="none" stroke="#0B2470" stroke-width="2.5" stroke-linejoin="round"/>' : '') +
    '<circle cx="' + x(lp[0]).toFixed(1) + '" cy="' + y(lp[1]).toFixed(1) + '" r="3.5" fill="#0B2470"/>' +
    '<text x="' + Math.min(x(lp[0]) - 20, W - 90).toFixed(1) + '" y="' + (y(lp[1]) - 8).toFixed(1) + '" font-size="9" fill="#0B2160" font-weight="700">&#8377;' + short(lp[1]) + '</text>' +
    '<text x="' + x(1) + '" y="' + (H - 6) + '" font-size="8" fill="#999">1</text><text x="' + (x(Math.ceil(days / 2)) - 4) + '" y="' + (H - 6) + '" font-size="8" fill="#999">' + Math.ceil(days / 2) + '</text><text x="' + (x(days) - 8) + '" y="' + (H - 6) + '" font-size="8" fill="#999">' + days + '</text></svg></div>';
}
function shareSummary() {
  var d = R.data, G = totals(d.rows), tgt = G.pending * d.targetPct / 100, p = tgt ? G.recovered * 100 / tgt : 0;
  var lines = ['*Recovery Progress – ' + (R.unit === 'all' ? d.division : R.unit) + '*', d.monthLabel + (d.isCurrent ? ' · as on ' + d.asOn : ''), '',
    'Recovered: ₹' + short(G.recovered) + ' of ₹' + short(tgt) + ' target (' + p.toFixed(1) + '%)'];
  if (d.isCurrent) lines.push('Cases updated (' + d.freshDays + ' days): ' + G.updated + '/' + G.cases, 'Ledger set-off this month: ₹' + short(soRows(rowsF(d.rows)).done) + ' of ₹' + short(soRows(rowsF(d.rows)).possible));
  lines.push('Actions this month: ' + G.actions);
  if (R.unit === 'all') {
    lines.push('', '*Unit-wise*');
    unitsOf(d.rows).forEach(function (u) { var G2 = totals(d.rows, u); if (G2.cases) lines.push(u + ': ₹' + short(G2.recovered) + ' (' + (pctOf(G2) * 100).toFixed(1) + '%)'); });
  }
  lines.push('', '_STO Recovery App_');
  var text = lines.join('\n');
  if (navigator.share) navigator.share({ text: text }).catch(function () {});
  else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
}
function typeName() { return R.type === 'A' ? 'Active cases' : R.type === 'C' ? 'Cancelled cases' : 'All cases'; }
function renderRecovery() {
  var d = R.data, html = '<div class="pills"><button class="pill sub2' + (R.recView === 'unit' ? ' on' : '') + '" onclick="setR(\'recView\',\'unit\')">By Unit</button><button class="pill sub2' + (R.recView === 'rank' ? ' on' : '') + '" onclick="setR(\'recView\',\'rank\')">' + ic('trophy') + ' STO ranking</button></div>';
  var rows = rowsF(d.rows).map(function (r) { var f = pick(r); f.unit = r.unit; f.sto = r.sto; f.target = f.pending * d.targetPct / 100; f.p = f.target ? f.recovered / f.target : 0; return f; });
  if (R.recView === 'rank') {
    var AM = R.rkBy === 'amt';
    html += '<div class="rkbar">Rank by ' + rkSeg() + '</div>';
    html += rows.filter(function (r) { return r.cases > 0; }).sort(function (a, b) { return AM ? b.recovered - a.recovered || b.p - a.p : b.p - a.p || b.recovered - a.recovered; }).map(function (r, i) {
      return '<div class="rk" style="margin-top:8px;display:flex;gap:10px;align-items:center"><b style="width:26px;text-align:center;color:var(--ind)">' + (i + 1) + '</b><div style="flex:1;min-width:0"><b style="font-size:13px">' + esc(r.unit) + ' · ' + esc(r.sto) + '</b><div class="hint" style="margin:1px 0 0">&#8377;' + short(r.recovered) + ' of &#8377;' + short(r.target) + ' · ' + r.cases + ' cases</div><div class="bar"><i style="width:' + Math.min(100, r.p * 100).toFixed(0) + '%"></i></div></div><b style="color:var(--ind3);text-align:right">' + (AM ? '&#8377;' + short(r.recovered) + '<small style="display:block;font-weight:500;color:#888;font-size:11px">' + (r.p * 100).toFixed(1) + '%</small>' : (r.p * 100).toFixed(1) + '%<small style="display:block;font-weight:500;color:#888;font-size:11px">&#8377;' + short(r.recovered) + '</small>') + '</b></div>';
    }).join('');
  } else {
    unitsOf(rows).forEach(function (u) {
      var T = { cases: 0, pending: 0, recovered: 0, target: 0, updated: 0 };
      html += '<div class="sumcard"><h5>' + esc(u) + ' · ' + typeName() + '</h5><table class="sumt"><tr><th>STO</th><th>Cases</th><th>Balance</th><th>Recovered</th><th>% Target</th>' + (d.isCurrent ? '<th>Updated</th>' : '') + '</tr>';
      rows.filter(function (r) { return r.unit === u; }).forEach(function (r) { html += recLine(r.sto, r); for (var k in T) T[k] += r[k]; });
      html += recLine('Total', T, true) + '</table></div>';
    });
  }
  return html;
}
function recLine(name, r, tot) {
  var p = r.target ? r.recovered / r.target : 0, pu = r.cases ? Math.round(r.updated * 100 / r.cases) : 0, cls = pu >= 75 ? 'ok' : pu < 25 ? 'no' : 'old';
  return '<tr' + (tot ? ' class="tot"' : '') + '><td>' + esc(name) + '</td><td>' + r.cases + '</td><td>' + short(r.pending - r.recovered) + '</td><td>' + short(r.recovered) + '</td>' +
    '<td>' + (r.target ? (p * 100).toFixed(1) + '%' : '-') + '<div class="bar"><i style="width:' + Math.min(100, p * 100).toFixed(0) + '%"></i></div></td>' +
    (R.data.isCurrent ? '<td>' + (r.cases ? '<span class="tg ' + cls + '">' + r.updated + '/' + r.cases + '</span>' : '–') + '</td>' : '') + '</tr>';
}
function renderActions() {
  var d = R.data, from = '';
  if (d.isCurrent && R.per === '7') { var t = new Date(d.today + 'T12:00:00'); t.setDate(t.getDate() - 6); from = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  var html = d.isCurrent ? '<div class="pills"><button class="pill sub2' + (R.per === 'month' ? ' on' : '') + '" onclick="setR(\'per\',\'month\')">Whole ' + esc(d.monthLabel) + '</button><button class="pill sub2' + (R.per === '7' ? ' on' : '') + '" onclick="setR(\'per\',\'7\')">Last 7 days</button></div>' : '';
  var ev = d.events.filter(function (e) { return (R.unit === 'all' || e[0] === R.unit) && (R.type === 'all' || e[2] === R.type) && (!from || e[4] >= from); }).map(function (e) { return { u: e[0], s: e[1], k: actKey(e[3]) }; });
  var cnt = {}; ACTIONS.forEach(function (a) { cnt[a.k] = 0; }); ev.forEach(function (e) { cnt[e.k]++; });
  html += '<div class="tiles"><button class="tile all' + (R.act === 'all' ? ' on' : '') + '" onclick="setR(\'act\',\'all\')"><i>' + ic('bolt') + '</i><b>' + ev.length + '</b><span>All actions</span></button>' +
    ACTIONS.filter(function (a) { return a.k !== 'other' || cnt.other; }).map(function (a) { return '<button class="tile' + (R.act === a.k ? ' on' : '') + (cnt[a.k] ? '' : ' zero') + '" onclick="setR(\'act\',\'' + a.k + '\')"><i>' + a.i + '</i><b>' + cnt[a.k] + '</b><span>' + a.t + '</span></button>'; }).join('') + '</div>';
  html += '<div class="note">Actions recorded in the app (' + typeName().toLowerCase() + '). Each case + action + date is counted once. Tap a tile to see that action STO-wise.</div>';
  var byS = {}; ev.forEach(function (e) { var k = e.u + '|' + e.s; byS[k] = byS[k] || { all: 0 }; byS[k][e.k] = (byS[k][e.k] || 0) + 1; byS[k].all++; });
  var a = R.act === 'all' ? null : actOf(R.act), rows = rowsF(d.rows), max = 0;
  rows.forEach(function (r) { var o = byS[r.unit + '|' + r.sto] || {}; max = Math.max(max, o[R.act] || 0); });
  unitsOf(rows).forEach(function (u) {
    var tot = 0;
    html += '<div class="sumcard"><h5>' + esc(u) + (a ? ' · ' + a.t : ' · All actions') + '</h5><table class="sumt"><tr><th>STO</th><th>' + (a ? 'Count' : 'Actions') + '</th><th style="text-align:left">' + (a ? '' : 'Break-up') + '</th></tr>';
    rows.filter(function (r) { return r.unit === u; }).forEach(function (r) {
      var o = byS[r.unit + '|' + r.sto] || { all: 0 }, n = o[R.act] || 0, third; tot += n;
      if (a) third = '<div class="bar" style="margin:0"><i style="width:' + (max ? Math.round(n * 100 / max) : 0) + '%"></i></div>';
      else third = ACTIONS.filter(function (x) { return o[x.k]; }).sort(function (x, y) { return o[y.k] - o[x.k]; }).map(function (x) { return '<span class="chipx">' + x.i + ' ' + o[x.k] + '</span>'; }).join('') || '<span style="color:#aaa">No action</span>';
      html += '<tr><td>' + esc(r.sto) + '</td><td' + (n ? '' : ' class="zero0"') + '>' + n + '</td><td class="brk">' + third + '</td></tr>';
    });
    html += '<tr class="tot"><td>Total</td><td>' + tot + '</td><td></td></tr></table></div>';
  });
  return html;
}
function renderLedgerTab() {
  var d = R.data, rows = rowsF(d.rows), x = soRows(rows), max = Math.max(x.possible, 1), html = '';
  html += '<div class="funnel"><b class="t">Ledger set-off · ' + (R.unit === 'all' ? 'Division' : esc(R.unit)) + ' · ' + esc(d.monthLabel) + '</b>' +
    '<div class="fr"><span>Became possible</span><div class="fb"><i style="width:100%;background:#7F96D6"></i></div><b>&#8377;' + short(x.possible) + '</b></div>' +
    '<div class="fr"><span>Set off</span><div class="fb"><i style="width:' + Math.round(x.done * 100 / max) + '%;background:#7FD39C"></i></div><b>&#8377;' + short(x.done) + '</b></div>' +
    '<div class="fr"><span>Reason given</span><div class="fb"><i style="width:' + Math.round(x.why * 100 / max) + '%;background:#E0C27A"></i></div><b>&#8377;' + short(x.why) + '</b></div>' +
    '<div class="fr"><span>Lost</span><div class="fb"><i style="width:' + Math.round(x.lost * 100 / max) + '%;background:#E08A93"></i></div><b>&#8377;' + short(x.lost) + '</b></div>' +
    '<div class="fr"><span>Still open</span><div class="fb"><i style="width:' + Math.round(x.open * 100 / max) + '%;background:#D64550"></i></div><b>&#8377;' + short(x.open) + '</b></div></div>' +
    '<div class="note">GSTIN-wise, from the BOWeb ledger (or a balance entered by the STO). ' + (d.soUpload ? 'Last BOWeb upload ' + esc(d.soUpload) + '.' : 'No BOWeb upload yet.') + '</div>';
  unitsOf(rows).forEach(function (u) {
    html += '<div class="sumcard"><h5>' + esc(u) + '</h5><table class="sumt"><tr><th>STO</th><th>Possible</th><th>Set off</th><th>%</th><th>Open &gt; 3 d</th></tr>';
    rows.filter(function (r) { return r.unit === u; }).forEach(function (r) {
      var f = r.so || { possible: 0, done: 0, open3: 0 };
      html += '<tr><td>' + esc(r.sto) + '</td><td>' + short(f.possible) + '</td><td>' + short(f.done) + '</td><td>' + (f.possible ? Math.round(f.done * 100 / f.possible) + '%' : '–') + '</td><td' + (f.open3 ? ' class="zero0"' : '') + '>' + (f.open3 || '–') + '</td></tr>';
    });
    html += '</table></div>';
  });
  return html;
}
function renderCatTab() {
  var d = R.data, rows = rowsF(d.rows), html = '';
  if (d.isCurrent && !d.locked) {
    var tot = 0, dec = 0, con = 0; rows.forEach(function (r) { tot += r.total; dec += r.decide; con += r.confirm; });
    var done = tot - dec - con;
    html += '<div class="funnel"><b class="t">Category decisions · ' + (R.unit === 'all' ? 'Division' : esc(R.unit)) + '</b>' +
      '<div class="fr"><span>Decided</span><div class="fb"><i style="width:' + (tot ? Math.round(done * 100 / tot) : 0) + '%;background:#7FD39C"></i></div><b>' + done + '/' + tot + '</b></div>' +
      '<div class="fr"><span>New, to decide</span><div class="fb"><i style="width:' + (tot ? Math.round(dec * 100 / tot) : 0) + '%;background:#F28B95"></i></div><b>' + dec + '</b></div>' +
      '<div class="fr"><span>To confirm</span><div class="fb"><i style="width:' + (tot ? Math.round(con * 100 / tot) : 0) + '%;background:#C9A46A"></i></div><b>' + con + '</b></div></div>';
    var pend = rows.filter(function (r) { return r.decide + r.confirm > 0; }).sort(function (a, b) { return (b.decide + b.confirm) - (a.decide + a.confirm); });
    html += '<div class="al' + (pend.length ? '' : ' okk') + '"><h5>' + (pend.length ? ic('clock') + ' STOs with pending category decisions' : ic('check') + ' All STOs have decided') + '</h5>' +
      pend.map(function (r) { return '<div class="ai"><span>' + esc(shortU(r.unit)) + ' · ' + esc(r.sto) + '<small>' + r.decide + ' new · ' + r.confirm + ' to confirm</small></span><b style="color:#C33441">' + (r.decide + r.confirm) + '</b></div>'; }).join('') +
      (pend.length && rows.length > pend.length ? '<div class="ai" style="color:#17663A"><span>' + (rows.length - pend.length) + ' other STOs</span><b>All done</b></div>' : '') + '</div>';
  }
  var cat = {}; d.categories.forEach(function (k) { cat[k] = { n: 0, amt: 0 }; });
  rows.forEach(function (r) { d.categories.forEach(function (k) { cat[k].n += r.cat[k].n; cat[k].amt += r.cat[k].amt; }); });
  html += '<div class="sumcard"><h5>By category · ' + (R.unit === 'all' ? 'Division' : esc(R.unit)) + ' · ' + esc(d.monthLabel) + '</h5><table class="sumt"><tr><th>Category</th><th>Cases</th><th>Amount</th></tr>' +
    d.categories.map(function (k) { return '<tr><td>' + esc(CAT_SHORT[k] || k) + '</td><td>' + cat[k].n + '</td><td>&#8377;' + short(cat[k].amt) + '</td></tr>'; }).join('') + '</table></div>';
  unitsOf(rows).forEach(function (u) {
    html += '<div class="sumcard"><h5>' + esc(u) + '</h5><table class="sumt"><tr><th>STO</th><th>Recov.</th><th>Court</th><th>NCLT</th><th>Other</th><th>DRC-03</th></tr>';
    rows.filter(function (r) { return r.unit === u; }).forEach(function (r) {
      var c = r.cat;
      html += '<tr><td>' + esc(r.sto) + '</td><td>' + c['Recoverable'].n + '</td><td>' + c['Tribunal / HC / SC / Court'].n + '</td><td>' + c['NCLT / Liquidation'].n + '</td><td>' + c['Other (Rectification, Revision, Litigation)'].n + '</td><td>' + c['Paid via DRC-03 (not in DCR)'].n + '</td></tr>';
    });
    html += '</table></div>';
  });
  return html;
}

/* ---------------- install, offline, back button ---------------- */
var deferredPrompt = null;
function isInstalled() { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; }
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; $('installBox').classList.remove('hide'); $('installBtn').classList.remove('hide'); $('installHint').classList.add('hide'); });
window.addEventListener('appinstalled', function () { deferredPrompt = null; $('installBox').classList.add('hide'); toast('App installed ✓ – open it from your home screen'); });
function installApp() { if (!deferredPrompt) return; deferredPrompt.prompt(); deferredPrompt.userChoice.then(function () { deferredPrompt = null; $('installBox').classList.add('hide'); }); }
if (!isInstalled()) setTimeout(function () { if (!deferredPrompt) { $('installBox').classList.remove('hide'); $('installHint').classList.remove('hide'); } }, 2500);
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      reg.update().catch(function () {});
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reg.update().catch(function () {}); });
    }).catch(function () {});
  });
  var hadCtl = !!navigator.serviceWorker.controller, reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadCtl && !reloaded) { reloaded = true; location.reload(); } hadCtl = true; });
}
if (window.history && history.pushState) {
  history.pushState({ app: 1 }, '');
  window.addEventListener('popstate', function () {
    if (S.screen !== 'sStart') { goBack(); history.pushState({ app: 1 }, ''); }
    else history.back();
  });
}
init();

/* ================= OFFICERS (JC / DC / Unit Head / Admin) + REVIEW SHEETS ================= */
var ROLE_NAMES = { jc: 'Joint Commissioner', dc: 'Deputy Commissioner', unit: 'Unit Head', admin: 'Division Admin' };
function headDesig(unit, list, heads) { if (list && heads) { var i = list.indexOf(unit); if (i >= 0 && heads[i]) return heads[i]; } var u = (S.meta && S.meta.units || []).find(function (x) { return x.name === unit; }); return (u && u.head) || (/\b(28|29)\b/.test(unit) ? 'State Tax Officer' : 'Assistant Commissioner'); }
function openOff() {
  var r = S.role, sub = { jc: 'Divisional Head', dc: 'Range Head', unit: headDesig(S.ownUnit) + ' · ' + S.ownUnit, admin: S.meta.division }[r] + ' · ' + (S.meta.monthLabel || '');
  S.offHead = { mode: 'bar', t: ROLE_NAMES[r], s: sub };
  show('sOff', S.offHead, { reset: [{ id: 'sRole', head: { mode: 'bar', t: 'Monitoring Officers Login', s: S.meta.division } }] });
  var opts = S.meta.units.map(function (u) { return '<option' + (u.name === (S.offUnit || S.ownUnit) ? ' selected' : '') + '>' + esc(u.name) + '</option>'; }).join('');
  var ms = (S.meta.months && S.meta.months.length ? S.meta.months : [[S.meta.month, S.meta.monthLabel]]);
  var mopt = ms.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === (S.offMonth || S.meta.month) ? ' selected' : '') + '>' + esc(x[1]) + (x[0] === S.meta.month ? ' (current)' : '') + '</option>'; }).join('');
  $('offUnitBox').innerHTML = (r === 'unit' ? '' : '<div class="sec"><h4><i>' + ic('building') + '</i>Unit</h4><select id="offUnit" style="margin-top:8px" onchange="S.offUnit=this.value">' + opts + '</select><div class="hint">Used for the Unit Review Sheet and for viewing cases.</div></div>') +
    '<div class="sec"><h4><i>' + ic('calendar') + '</i>Review Sheet month</h4><select id="offMonth" style="margin-top:8px" onchange="S.offMonth=this.value">' + mopt + '</select><div class="hint">Choose an earlier month to download its Review Sheets.</div></div>';
  $('offAdmin').classList.toggle('hide', r !== 'admin');
  $('offWork').classList.toggle('hide', r !== 'unit');
  $('offUnitT').textContent = r === 'unit' ? S.ownUnit + ' · STO-wise' : 'Selected Unit · STO-wise';
}
function offUnit() { return S.role === 'unit' ? S.ownUnit : ($('offUnit') ? $('offUnit').value : S.ownUnit); }
function offViewCases() {
  var u = offUnit(); busy(true);
  api('getCases', u, 'ALL', S.pin, S.role === 'unit' ? 'unit' : S.role).then(function (d) { busy(false); S.unit = u; S.d = d; openUnitView(); }).catch(function (e) { busy(false); toast(String(e)); });
}
function offAdmin() { busy(true); api('adminInfo', S.pin).then(function (info) { busy(false); openAdmin(info); }).catch(function (e) { busy(false); toast(String(e)); }); }

var RV = { fit: true };
function openReview(scope) {
  scope = scope === 'unit' ? offUnit() : 'ALL';
  var mon = ($('offMonth') && $('offMonth').value) || S.meta.month;
  busy(true);
  Promise.all([api('getReview', S.role, S.ownUnit || '', S.pin, scope, mon), api('getSetoffReport', S.role, S.ownUnit || '', S.pin, mon).catch(function () { return null; })]).then(function (x) {
    var d = x[0]; d.so = x[1];
    busy(false); RV.d = d; RV.html = scope === 'ALL' ? divSheet(d) : unitSheet(d, scope);
    if (d.closed) RV.html = RV.html.replace('<div class="rv">', '<div class="rv"><div class="rvclosed">Month closed: ' + esc(d.monthLabel) + '. Cases and categories are as saved when the month ended; recoveries, actions and corrections are of that month. Ledger check dates and last-update dates are not kept for closed months, so those figures show as nil.</div>');
    RV.title = (scope === 'ALL' ? 'Division-Review-Sheet-' + d.division : 'Unit-Review-Sheet-' + scope).replace(/[^\w]+/g, '-') + '-' + d.monthLabel;
    show('sRev', { mode: 'bar', t: scope === 'ALL' ? 'Division Review Sheet' : 'Unit Review Sheet', s: (scope === 'ALL' ? 'Unit-wise · ' : scope + ' · STO-wise · ') + d.monthLabel });
    $('revBody').innerHTML = RV.html; revFit();
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function revFit(toggle) {
  if (toggle) RV.fit = !RV.fit;
  var w = Math.min(window.innerWidth, 560) - 20, z = RV.fit ? Math.min(1, w / 760) : 1;
  $('revBody').style.zoom = z; $('revWrap').style.overflowX = RV.fit ? 'hidden' : 'auto';
  $('revFitBtn').innerHTML = ic(RV.fit ? 'search' : 'list') + (RV.fit ? ' Actual size' : ' Fit to screen');
}
function revPdf() {
  var t = document.title; document.title = RV.title; document.body.classList.add('printing');
  $('revBody').style.zoom = 1;
  setTimeout(function () { window.print(); }, 50);
  var done = function () { document.title = t; document.body.classList.remove('printing'); revFit(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(function () { if (document.body.classList.contains('printing') && !window.matchMedia('print').matches) done(); }, 60000);
}

/* ---- review helpers ---- */
function rvDays(iso, today) { if (!iso) return null; return Math.round((new Date(today + 'T12:00:00') - new Date(iso.slice(0, 10) + 'T12:00:00')) / 864e5); }
function rvP(a, b) { return b ? a * 100 / b : 0; }
function rvR(x) { return '&#8377;' + short(x); }
function rvDmy(iso) { return iso ? iso.slice(8, 10) + '-' + iso.slice(5, 7) + '-' + iso.slice(0, 4) : '–'; }
function rvSum(a, f) { var t = 0; a.forEach(function (x) { t += f(x); }); return t; }
var RV_ACT = [['Spot visit', ['spot']], ['Notice / reminder', ['notice', 'reminder']], ['Bank attachment', ['bank']], ['ITC set-off', ['itc']], ['Third-party attachment', ['third party']],
  ['Stock attachment', ['stock']], ['Share / MF attachment', ['share', 'mutual', 'debenture']], ['Property attachment', ['property', 'auction']], ['RRC (other jurisdiction)', ['rrc', 'other jurisdiction']],
  ['Police complaint (FIR)', ['police', 'fir']], ['Payment by taxpayer', ['payment', 'drc-03']], ['Other', ['']]];
function rvKind(s) { s = String(s).toLowerCase(); for (var i = 0; i < RV_ACT.length; i++) if (RV_ACT[i][1].some(function (k) { return s.indexOf(k) >= 0; })) return RV_ACT[i][0]; return 'Other'; }
var RV_CATS = { 'Recoverable': 'Recoverable', 'Tribunal / HC / SC / Court': 'Tribunal / Court', 'NCLT / Liquidation': 'NCLT / Liquidation', 'Other (Rectification, Revision, Litigation)': 'Other', 'Paid via DRC-03 (not in DCR)': 'Paid via DRC-03' };
function rvSort(a) { return a.slice().sort(function (x, y) { return x.length - y.length || (x < y ? -1 : x > y ? 1 : 0); }); }

/* one Unit (or the Division) computed */
function rvCalc(d, unit) {
  var cs = d.cases.filter(function (c) { return !unit || c.u === unit; });
  var W = cs.filter(function (c) { return c.c === 'Recoverable' && c.s !== 'Not assigned'; });
  var recs = d.recs.filter(function (r) { return !unit || r.u === unit; }), acts = d.acts.filter(function (a) { return !unit || a.u === unit; });
  var acted = {}; acts.forEach(function (a) { acted[a.id] = 1; });
  var o = { all: cs, W: W, recs: recs, acts: acts, acted: acted };
  o.cases = W.length; o.pend = rvSum(W, function (c) { return c.p; }); o.tgt = o.pend * d.targetPct / 100; o.rec = rvSum(recs, function (r) { return r.a; }); o.p = rvP(o.rec, o.tgt);
  o.covn = W.filter(function (c) { return acted[c.id]; }).length; o.cov = rvP(o.covn, o.cases);
  o.upd = W.filter(function (c) { var x = rvDays(c.up, d.today); return x !== null && x < d.freshDays; }).length;
  o.led = W.filter(function (c) { var x = rvDays(c.lo, d.today); return x !== null && x < d.freshDays; }).length;
  o.never = W.filter(function (c) { return !c.lo; }); o.nobrk = W.filter(function (c) { return c.tax === null; });
  o.avail = rvSum(W.filter(function (c) { return c.lo; }), function (c) { return c.cash + c.cr; });
  o.adjA = W.filter(function (c) { return c.lg === 'A'; }); o.adj = rvSum(o.adjA, function (c) { return c.adj; });
  o.od = o.adjA.filter(function (c) { var x = rvDays(c.as, d.today); return x !== null && x >= d.setoffDays; }); o.odamt = rvSum(o.od, function (c) { return c.adj; });
  o.pmt = W.filter(function (c) { return c.lg === 'P'; }); o.adjm = rvSum(recs.filter(function (r) { return /ledger/i.test(r.m); }), function (r) { return r.a; });
  o.unas = cs.filter(function (c) { return c.s === 'Not assigned'; }); o.unasRec = o.unas.filter(function (c) { return c.c === 'Recoverable'; });
  o.stos = rvSort(W.map(function (c) { return c.s; }).filter(function (s, i, a) { return a.indexOf(s) === i; }));
  o.stoNoAct = o.stos.filter(function (s) { return !acts.some(function (a) { return a.s === s; }); });
  o.stoStale = o.stos.filter(function (s) { return !W.some(function (c) { var x = rvDays(c.up, d.today); return c.s === s && x !== null && x < d.freshDays; }); });
  o.act = W.filter(function (c) { return c.t === 'Active'; }); o.can = W.filter(function (c) { return c.t !== 'Active'; });
  return o;
}
function rvLast(c) {
  var a = [[c.sd, c.st], [c.sv, 'Spot visit']].filter(function (x) { return x[0]; }).sort(function (x, y) { return y[0] < x[0] ? -1 : 1; })[0];
  return a ? esc(rvStep(a[1])) + ' · ' + rvDmy(a[0]) : '<span class="mut">No action recorded</span>';
}
function rvStep(s) { s = String(s || ''); if (/notice|reminder/i.test(s)) return 'Notice / reminder'; if (/^other/i.test(s)) return 'Other'; if (/^payment/i.test(s)) return 'Payment by taxpayer'; s = stepShort(s); return s.length > 30 ? s.slice(0, 29) + '…' : s; }
function rvLed(c) {
  if (!c.lo) return '<span class="tg n">Never checked</span>';
  var g = { A: ['g', 'Adjustable ' + rvR(c.adj)], P: ['a', 'PMT-09'], C: ['r', 'Credit only'], B: ['b', 'Break-up needed'], N: ['n', 'No balance'] }[c.lg] || ['n', 'Checked'];
  return '<span class="tg ' + g[0] + '">' + g[1] + '</span>';
}
function rvHead(d, title, sub, right) {
  return '<div class="hd"><img src="logo-badge-sm.png" alt=""><div><h1>' + title + '</h1><div class="s">' + sub + '</div></div><div class="r">' + right + '</div></div>';
}
function rvK(label, val, em, hl) { return '<div class="kb' + (hl ? ' hl' : '') + '"><span>' + label + '</span><b>' + val + '</b>' + (em ? '<em>' + em + '</em>' : '') + '</div>'; }
function rvSo(d, unit, sto) {
  var so = d.so, o = { possible: 0, done: 0, why: 0, lost: 0, open: 0, open3: 0, open3Amt: 0 }; if (!so) return null;
  var ok = function (x) { return (!unit || x.unit === unit) && (!sto || x.sto === sto); };
  so.stos.forEach(function (x) { if (ok(x)) { o.possible += x.possible; o.done += x.done; o.why += x.why; o.lost += x.lost; o.open += x.open; } });
  so.open.forEach(function (x) { if (ok(x) && x.days > 3) { o.open3++; o.open3Amt += x.amount; } });
  return o;
}
function rvSoCell(x) { return x && x.possible ? short(x.done) + ' / ' + short(x.possible) : '–'; }
function rvSoOpen(x) { return x && x.open3 ? x.open3 + ' · ' + short(x.open3Amt) : '–'; }
function rvGlance(d, o) {
  return '<div class="k">' +
    '<div class="kb hx"><span>Recovered in ' + esc(d.monthLabel) + '</span><b>' + rvR(o.rec) + '</b><em>of ' + rvR(o.tgt) + ' target · ' + o.p.toFixed(1) + '%</em><div class="bar"><i style="width:' + Math.min(100, o.p).toFixed(0) + '%"></i></div></div>' +
    rvK('Recoverable cases', o.cases, 'Active ' + o.act.length + ' · Cancelled ' + o.can.length) +
    rvK('Pending demand', rvR(o.pend), 'Active ' + rvR(rvSum(o.act, function (c) { return c.p; })) + ' · Cancelled ' + rvR(rvSum(o.can, function (c) { return c.p; }))) +
    rvK('Target (' + d.targetPct + '% of pending)', rvR(o.tgt), 'Balance to target ' + rvR(Math.max(o.tgt - o.rec, 0))) +
    rvK('Cases updated · last ' + d.freshDays + ' days', o.upd + ' / ' + o.cases, rvP(o.upd, o.cases).toFixed(0) + '%') +
    rvK('Ledger set-off · ' + esc(d.monthLabel), o.so ? rvR(o.so.done) : '–', o.so ? 'of ' + rvR(o.so.possible) + ' possible · ' + (o.so.possible ? Math.round(o.so.done * 100 / o.so.possible) : 0) + '%' : 'no data') +
    rvK('Actions this month', o.acts.length, 'on ' + o.covn + ' cases · coverage ' + o.cov.toFixed(0) + '%') +
    rvK('Adjustable in ledgers', rvR(o.adj), o.adjA.length + ' cases · ' + o.od.length + ' pending ' + d.setoffDays + '+ days') + '</div>';
}
function rvH2(l, t, sm, cls) { return '<h2' + (cls ? ' class="' + cls + '"' : '') + '><i>' + l + '</i>' + t + (sm ? ' <small>· ' + sm + '</small>' : '') + '</h2>'; }
function rvRed(cond) { return cond ? ' class="red"' : ''; }
function rvTop(d, list, withUnit, n) {
  var top = list.slice().sort(function (a, b) { return b.p - a.p; }).slice(0, n);
  return { top: top, html: '<table><tr><th>#</th><th class="l">Taxpayer</th><th class="l">' + (withUnit ? 'Unit · STO' : 'STO') + '</th><th class="l">Type</th><th>Pending</th><th class="l">Last action</th><th class="l">Ledger</th><th>Recovered (' + esc(d.monthLabel.slice(0, 3)) + ')</th></tr>' +
    top.map(function (c, i) {
      var rc = rvSum(d.recs.filter(function (r) { return r.id === c.id; }), function (r) { return r.a; });
      return '<tr><td>' + (i + 1) + '</td><td class="l nm">' + esc(c.n) + ' <span class="mut sm">' + esc(c.g) + '</span></td><td class="l">' + (withUnit ? esc(c.u.replace('Ghatak ', 'G-').split(' (')[0]) + ' · ' : '') + esc(c.s) + '</td><td class="l">' + esc(c.t) + '</td><td><b>' + short(c.p) + '</b></td><td class="l">' + rvLast(c) + '</td><td class="l">' + rvLed(c) + '</td><td>' + (rc ? '<span class="grn">' + short(rc) + '</span>' : '<span class="mut">–</span>') + '</td></tr>';
    }).join('') + '</table>' };
}
function rvPts(pts) { return '<div class="pts">' + (pts.map(function (p) { return '<div class="' + p[0] + '">' + p[1] + '</div>'; }).join('') || '<div class="a">Nothing pending.</div>') + '</div>'; }
function rvFoot(d) { return '<div class="ft"><span>Generated by STO Recovery App · Developed by Mehul Ranavasiya</span><span>Target = ' + d.targetPct + '% of pending demand of Recoverable cases · Coverage = cases with at least one action this month</span></div>'; }
function rvCatTable(d, cs) {
  var rows = d.categories.map(function (k) { var x = cs.filter(function (c) { return c.c === k; }); return '<tr><td>' + esc(RV_CATS[k] || k) + '</td><td>' + x.length + '</td><td>' + rvR(rvSum(x, function (c) { return c.p; })) + '</td></tr>'; }).join('');
  var und = cs.filter(function (c) { return !c.c; });
  return '<table><tr><th>Category</th><th>Cases</th><th>Pending</th></tr>' + rows + (und.length ? '<tr><td>Not decided</td><td>' + und.length + '</td><td>' + rvR(rvSum(und, function (c) { return c.p; })) + '</td></tr>' : '') +
    '<tr class="tot"><td>Total (all cases)</td><td>' + cs.length + '</td><td>' + rvR(rvSum(cs, function (c) { return c.p; })) + '</td></tr></table>';
}
function rvModes(recs) { var m = {}; recs.forEach(function (r) { m[r.m] = m[r.m] || [0, 0]; m[r.m][0]++; m[r.m][1] += r.a; }); return Object.keys(m).sort(function (a, b) { return m[b][1] - m[a][1]; }).map(function (k) { return [k, m[k][0], m[k][1]]; }); }

/* ---- Unit Review Sheet (STO-wise) ---- */
function unitSheet(d, unit) {
  var o = rvCalc(d, unit), F = d.freshDays, rank = d.rank.indexOf(unit) + 1, H = [];
  o.so = rvSo(d, unit);
  var sc = o.stos.map(function (s) {
    var cs = o.W.filter(function (c) { return c.s === s; }), p = rvSum(cs, function (c) { return c.p; }), t = p * d.targetPct / 100, rc = rvSum(o.recs.filter(function (r) { return r.s === s; }), function (r) { return r.a; });
    var ac = o.acts.filter(function (a) { return a.s === s; }), covn = cs.filter(function (c) { return o.acted[c.id]; }).length, od = o.od.filter(function (c) { return c.s === s; });
    var last = cs.map(function (c) { return c.up; }).filter(String).sort().pop() || '';
    return { sto: s, cases: cs.length, pend: p, tgt: t, rec: rc, p: rvP(rc, t), acts: ac.length, covn: covn, cov: rvP(covn, cs.length), od: od.length, odamt: rvSum(od, function (c) { return c.adj; }), last: last,
      upd: cs.filter(function (c) { var x = rvDays(c.up, d.today); return x !== null && x < F; }).length, led: cs.filter(function (c) { var x = rvDays(c.lo, d.today); return x !== null && x < F; }).length };
  }).sort(function (a, b) { return b.p - a.p || b.rec - a.rec; });
  H.push(rvHead(d, 'Unit Review Sheet · ' + esc(unit), 'Pending 90+ days Recovery · ' + esc(d.division) + ' · Unit Head: ' + esc(headDesig(unit, d.units, d.heads)),
    'Month: <b>' + esc(d.monthLabel) + '</b><br>As on: <b>' + rvDmy(d.today) + '</b><br>Rank among ' + d.units.length + ' Units: <b>' + (rank || '–') + '</b>'));
  H.push(rvH2('A', 'Position at a glance', 'Recoverable cases with STO assigned') + rvGlance(d, o));
  var modes = rvModes(o.recs);
  H.push('<div class="two"><div class="av">' + rvH2('B', 'Category position', 'all ' + o.all.length + ' cases') + rvCatTable(d, o.all) + '</div><div class="av">' + rvH2('C', 'Recovery by mode') +
    '<table><tr><th>Mode of recovery</th><th>Entries</th><th>Amount</th></tr>' + (modes.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td>' + m[1] + '</td><td>' + rvR(m[2]) + '</td></tr>'; }).join('') || '<tr><td colspan="3" class="mut">No recovery this month</td></tr>') +
    '<tr class="tot"><td>Total</td><td>' + o.recs.length + '</td><td>' + rvR(o.rec) + '</td></tr></table></div></div>');
  H.push(rvH2('D', 'STO scorecard', 'ranked by % of target') + '<table><tr><th>#</th><th class="l">STO</th><th>Cases</th><th>Pending</th><th>Target</th><th>Recovered</th><th>% Target</th><th>Actions</th><th>Coverage</th><th>Updated ' + F + 'd</th><th>Set off / possible</th><th>Set-off open &gt;3d</th><th>Last update</th></tr>' +
    sc.map(function (x, i) { x.so = rvSo(d, unit, x.sto);
      return '<tr><td>' + (i + 1) + '</td><td class="l"><b>' + esc(x.sto) + '</b></td><td>' + x.cases + '</td><td>' + short(x.pend) + '</td><td>' + short(x.tgt) + '</td><td>' + short(x.rec) + '</td><td>' + x.p.toFixed(1) + '%</td><td' + rvRed(!x.acts) + '>' + x.acts + '</td><td' + rvRed(x.cov < 25) + '>' + x.cov.toFixed(0) + '%</td><td>' + x.upd + '/' + x.cases + '</td><td>' + rvSoCell(x.so) + '</td><td' + rvRed(x.so && x.so.open3) + '>' + rvSoOpen(x.so) + '</td><td>' + (x.last ? rvDmy(x.last).slice(0, 5) : '–') + '</td></tr>';
    }).join('') + '<tr class="tot"><td></td><td class="l">Unit total</td><td>' + o.cases + '</td><td>' + short(o.pend) + '</td><td>' + short(o.tgt) + '</td><td>' + short(o.rec) + '</td><td>' + o.p.toFixed(1) + '%</td><td>' + o.acts.length + '</td><td>' + o.cov.toFixed(0) + '%</td><td>' + o.upd + '/' + o.cases + '</td><td>' + rvSoCell(o.so) + '</td><td>' + rvSoOpen(o.so) + '</td><td></td></tr></table>');
  var pts = [];
  sc.forEach(function (x) { if (x.od) pts.push(['r', '<b>' + esc(x.sto) + '</b>: ' + rvR(x.odamt) + ' adjustable in ledger in ' + x.od + ' case' + (x.od > 1 ? 's' : '') + ', not set off for ' + d.setoffDays + '+ days.']); });
  var z = sc.filter(function (x) { return !x.acts; }); if (z.length) pts.push(['r', '<b>No action this month</b>: ' + z.map(function (x) { return esc(x.sto) + ' (' + x.cases + ' cases, ' + rvR(x.pend) + ')'; }).join(', ') + '.']);
  var lo = sc.filter(function (x) { return x.acts && x.cov < 25; }); if (lo.length) pts.push(['a', '<b>Low coverage</b> (action in under 25% of cases): ' + lo.map(function (x) { return esc(x.sto) + ' ' + x.covn + ' of ' + x.cases; }).join(', ') + '.']);
  var st = sc.filter(function (x) { var k = rvDays(x.last, d.today); return k === null || k >= F; }); if (st.length) pts.push(['a', '<b>No case updated in the last ' + F + ' days</b>: ' + st.map(function (x) { return esc(x.sto) + (x.last ? ' (last ' + rvDmy(x.last).slice(0, 5) + ')' : ' (never)'); }).join(', ') + '.']);
  var nl = sc.filter(function (x) { return x.so && x.so.open3; }); if (nl.length) pts.push(['a', '<b>Set-off possible but open more than 3 days</b> with: ' + nl.map(function (x) { return esc(x.sto) + ' (' + x.so.open3 + ' · ₹' + short(x.so.open3Amt) + ')'; }).join(', ') + '.']);
  if (o.unasRec.length) pts.push(['a', o.unasRec.length + ' Recoverable case' + (o.unasRec.length > 1 ? 's' : '') + ' (' + rvR(rvSum(o.unasRec, function (c) { return c.p; })) + ') have no STO assigned – not being worked.']);
  var T = rvTop(d, o.W, false, 10), tna = T.top.filter(function (c) { return !o.acted[c.id]; });
  if (tna.length) pts.push(['a', tna.length + ' of the top 10 cases (' + rvR(rvSum(tna, function (c) { return c.p; })) + ') have no action this month.']);
  if (o.p < 50) pts.push(['a', 'Recovery is ' + o.p.toFixed(1) + '% of the monthly target; ' + rvR(Math.max(o.tgt - o.rec, 0)) + ' more needed to reach it.']);
  H.push(rvH2('E', 'Points for review', 'generated from the data') + rvPts(pts));
  H.push(rvH2('F', 'Recoveries recorded in ' + esc(d.monthLabel), o.recs.length + ' entries · ' + rvR(o.rec), 'pb') + '<table><tr><th>Date</th><th class="l">Taxpayer</th><th class="l">STO</th><th class="l">Mode</th><th>Amount</th></tr>' +
    (o.recs.slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; }).map(function (r) { return '<tr><td>' + rvDmy(r.d) + '</td><td class="l">' + esc(r.n) + '</td><td class="l">' + esc(r.s) + '</td><td class="l">' + esc(r.m) + '</td><td>' + inr(r.a) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="mut">No recovery recorded</td></tr>') +
    '<tr class="tot"><td></td><td class="l">Total</td><td></td><td></td><td>' + inr(o.rec) + '</td></tr></table>');
  var so = o.so || { possible: 0, done: 0, why: 0, lost: 0, open: 0 }, ol = d.so ? d.so.open.filter(function (x) { return x.unit === unit; }) : [];
  H.push(rvH2('G', 'Ledger set-off position', 'GSTIN-wise, from the BOWeb ledger' + (d.so && d.so.lastUpload ? ' · last upload ' + esc(d.so.lastUpload) : '')) + '<div class="k k5">' + rvK('Became possible', rvR(so.possible)) + rvK('Set off', rvR(so.done), so.possible ? Math.round(so.done * 100 / so.possible) + '%' : '') + rvK('Reason given', rvR(so.why)) + rvK('Lost', '<span class="red">' + rvR(so.lost) + '</span>') + rvK('Still open', rvR(so.open), ol.length + ' GSTINs') + '</div>' +
    '<table style="margin-top:7px"><tr><th class="l">Taxpayer</th><th class="l">GSTIN</th><th class="l">STO</th><th>Can set off</th><th>Open since (days)</th></tr>' +
    (ol.map(function (x) { return '<tr><td class="l nm">' + esc(x.name) + '</td><td class="l">' + esc(x.gstin) + '</td><td class="l">' + esc(x.sto) + '</td><td><b>' + inr(x.amount) + '</b></td><td' + rvRed(x.days > 3) + '>' + x.days + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="mut">Nothing open for set-off</td></tr>') +
    '</table>');
  var kinds = RV_ACT.map(function (k) { return k[0]; }).filter(function (k) { return o.acts.some(function (a) { return rvKind(a.a) === k; }); });
  if (!kinds.length) kinds = ['Spot visit'];
  var tot = {}, tn = 0, tna2 = [];
  H.push('<div class="av">' + rvH2('H', 'Actions taken in ' + esc(d.monthLabel) + ' · STO-wise', 'each case + action + date counted once') + '<table><tr><th class="l">STO</th>' + kinds.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '<th>Total</th><th>Cases with no action</th></tr>' +
    o.stos.map(function (s) {
      var ac = o.acts.filter(function (a) { return a.s === s; }), cnt = {}; ac.forEach(function (a) { var k = rvKind(a.a); cnt[k] = (cnt[k] || 0) + 1; tot[k] = (tot[k] || 0) + 1; }); tn += ac.length;
      var na = o.W.filter(function (c) { return c.s === s && !o.acted[c.id]; }); tna2 = tna2.concat(na);
      return '<tr><td class="l"><b>' + esc(s) + '</b></td>' + kinds.map(function (k) { return '<td>' + (cnt[k] || '<span class="mut">–</span>') + '</td>'; }).join('') + '<td' + rvRed(!ac.length) + '><b>' + ac.length + '</b></td><td>' + na.length + ' · ' + short(rvSum(na, function (c) { return c.p; })) + '</td></tr>';
    }).join('') + '<tr class="tot"><td class="l">Total</td>' + kinds.map(function (k) { return '<td>' + (tot[k] || 0) + '</td>'; }).join('') + '<td>' + tn + '</td><td>' + tna2.length + ' · ' + short(rvSum(tna2, function (c) { return c.p; })) + '</td></tr></table></div>');
  var tp = rvSum(T.top, function (c) { return c.p; });
  H.push(rvH2('I', 'Top 10 Recoverable cases by pending demand', rvR(tp) + ' = ' + rvP(tp, o.pend).toFixed(0) + '% of Unit pending') + T.html);
  H.push(rvH2('J', 'Data gaps') + '<table><tr><th class="l">Item</th><th>Cases</th><th>Amount</th><th class="l">Action needed</th></tr>' +
    '<tr><td class="l">Ledger never checked (Recoverable)</td><td>' + o.never.length + '</td><td>' + rvR(rvSum(o.never, function (c) { return c.p; })) + '</td><td class="l">STO to check cash &amp; credit ledger</td></tr>' +
    '<tr><td class="l">Demand break-up (Tax / Interest / Penalty) not entered</td><td>' + o.nobrk.length + '</td><td>' + rvR(rvSum(o.nobrk, function (c) { return c.p; })) + '</td><td class="l">Enter once from DRC-07 – needed for credit set-off</td></tr>' +
    '<tr><td class="l">Cases with no STO assigned (all categories)</td><td>' + o.unas.length + '</td><td>' + rvR(rvSum(o.unas, function (c) { return c.p; })) + '</td><td class="l">Assign STO in the Google Sheet</td></tr>' +
    '<tr><td class="l">&nbsp;&nbsp;of which Recoverable</td><td' + rvRed(o.unasRec.length) + '>' + o.unasRec.length + '</td><td>' + rvR(rvSum(o.unasRec, function (c) { return c.p; })) + '</td><td class="l">Not being worked by anyone</td></tr></table>');
  H.push('<div class="av">' + rvH2('K', 'Directions of the reviewing officer') + '<div class="dir"></div><div class="sig"><div>' + esc(headDesig(unit, d.units, d.heads)) + '<br>(Unit Head) · ' + esc(unit.split(' (')[0]) + '</div><div>Deputy Commissioner<br>(Range Head)</div><div>Joint Commissioner<br>(Divisional Head)</div></div></div>');
  H.push(rvFoot(d));
  return '<div class="rv">' + H.join('') + '</div>';
}

/* ---- Division Review Sheet (Unit-wise) ---- */
function divSheet(d) {
  var D = rvCalc(d, null), F = d.freshDays, H = [], U = {};
  d.units.forEach(function (u) { U[u] = rvCalc(d, u); U[u].u = u; U[u].so = rvSo(d, u); });
  D.so = rvSo(d);
  var order = d.units.slice().sort(function (a, b) { return U[b].p - U[a].p || U[b].rec - U[a].rec; });
  H.push(rvHead(d, 'Division Review Sheet · ' + esc(d.division), 'Pending 90+ days Recovery · Unit-wise review · ' + d.units.length + ' Units',
    'Month: <b>' + esc(d.monthLabel) + '</b><br>As on: <b>' + rvDmy(d.today) + '</b><br>Review: <b>DC (Range) · JC (Division)</b>'));
  H.push(rvH2('A', 'Division at a glance', 'Recoverable cases with STO assigned') + rvGlance(d, D));
  var nsto = 0, nnoact = 0;
  H.push(rvH2('B', 'Unit scorecard', 'ranked by % of target') + '<table><tr><th>#</th><th class="l">Unit</th><th>STOs</th><th>Cases</th><th>Pending</th><th>Target</th><th>Recovered</th><th>% Target</th><th>Actions</th><th>Coverage</th><th>Updated ' + F + 'd</th><th>Set off / possible</th><th>Set-off open &gt;3d</th><th>STOs no action</th></tr>' +
    order.map(function (u, i) {
      var x = U[u]; nsto += x.stos.length; nnoact += x.stoNoAct.length;
      return '<tr><td>' + (i + 1) + '</td><td class="l"><b>' + esc(u) + '</b></td><td>' + x.stos.length + '</td><td>' + x.cases + '</td><td>' + short(x.pend) + '</td><td>' + short(x.tgt) + '</td><td>' + short(x.rec) + '</td><td><b>' + x.p.toFixed(1) + '%</b><div class="bar"><i style="width:' + Math.min(100, x.p * 3).toFixed(0) + '%"></i></div></td><td' + rvRed(!x.acts.length) + '>' + x.acts.length + '</td><td' + rvRed(x.cov < 25) + '>' + x.cov.toFixed(0) + '%</td><td>' + x.upd + '/' + x.cases + '</td><td>' + rvSoCell(x.so) + '</td><td' + rvRed(x.so && x.so.open3) + '>' + rvSoOpen(x.so) + '</td><td' + rvRed(x.stoNoAct.length) + '>' + x.stoNoAct.length + ' of ' + x.stos.length + '</td></tr>';
    }).join('') + '<tr class="tot"><td></td><td class="l">Division</td><td>' + nsto + '</td><td>' + D.cases + '</td><td>' + short(D.pend) + '</td><td>' + short(D.tgt) + '</td><td>' + short(D.rec) + '</td><td>' + D.p.toFixed(1) + '%</td><td>' + D.acts.length + '</td><td>' + D.cov.toFixed(0) + '%</td><td>' + D.upd + '/' + D.cases + '</td><td>' + rvSoCell(D.so) + '</td><td>' + rvSoOpen(D.so) + '</td><td>' + nnoact + ' of ' + nsto + '</td></tr></table>' +
    '<div class="mut sm" style="margin-top:3px">Bar under % Target is scaled ×3 for visibility. Coverage = cases with at least one action this month.</div>');
  var pts = [];
  order.forEach(function (u) {
    var x = U[u], b = [];
    if (x.od.length) b.push(rvR(x.odamt) + ' adjustable in ledger in ' + x.od.length + ' cases not set off for ' + d.setoffDays + '+ days');
    if (x.stoNoAct.length) b.push('no action this month by ' + x.stoNoAct.join(', '));
    if (x.cases && x.cov < 25) b.push('action coverage only ' + x.cov.toFixed(0) + '% (' + x.covn + ' of ' + x.cases + ' cases)');
    if (x.stoStale.length) b.push('no update in ' + F + ' days by ' + x.stoStale.join(', '));
    if (x.so && x.so.open3) b.push('set-off open more than 3 days in ' + x.so.open3 + ' GSTIN' + (x.so.open3 > 1 ? 's' : '') + ' (₹' + short(x.so.open3Amt) + ')');
    if (x.unasRec.length) b.push(x.unasRec.length + ' Recoverable cases (' + rvR(rvSum(x.unasRec, function (c) { return c.p; })) + ') without STO');
    if (b.length) pts.push([x.od.length || x.stoNoAct.length ? 'r' : 'a', '<b>' + esc(u) + '</b> (' + x.p.toFixed(1) + '% of target): ' + esc(b.join('; ')).replace(/&amp;#8377;/g, '&#8377;') + '.']);
  });
  var lag = order.filter(function (u) { return U[u].p < 1; }); if (lag.length) pts.push(['r', '<b>Below 1% of target</b>: ' + lag.map(esc).join(', ') + '.']);
  pts.push(['a', '<b>Division</b>: recovery ' + D.p.toFixed(1) + '% of the monthly target; ' + rvR(Math.max(D.tgt - D.rec, 0)) + ' more needed to reach it.']);
  H.push(rvH2('C', 'Points for review · Unit-wise', 'generated from the data') + rvPts(pts));
  var cats = d.categories, CT = {};
  H.push(rvH2('D', 'Category position · Unit-wise', 'all cases (cases / pending)', 'pb') + '<table><tr><th class="l">Unit</th>' + cats.map(function (k) { return '<th>' + esc(RV_CATS[k] || k) + '</th>'; }).join('') + '<th>Total</th></tr>' +
    d.units.map(function (u) {
      return '<tr><td class="l"><b>' + esc(u) + '</b></td>' + cats.concat(['__']).map(function (k) {
        var x = U[u].all.filter(function (c) { return k === '__' || c.c === k; }), a = rvSum(x, function (c) { return c.p; });
        CT[k] = CT[k] || [0, 0]; CT[k][0] += x.length; CT[k][1] += a;
        return x.length ? '<td>' + x.length + '<br><span class="mut">' + short(a) + '</span></td>' : '<td class="mut">–</td>';
      }).join('') + '</tr>';
    }).join('') + '<tr class="tot"><td class="l">Division</td>' + cats.concat(['__']).map(function (k) { return '<td>' + CT[k][0] + '<br>' + short(CT[k][1]) + '</td>'; }).join('') + '</tr></table>');
  var modes = rvModes(D.recs).map(function (m) { return m[0]; });
  H.push(rvH2('E', 'Recovery by mode · Unit-wise') + '<table><tr><th class="l">Unit</th>' + modes.map(function (m) { return '<th>' + esc(m) + '</th>'; }).join('') + '<th>Entries</th><th>Total</th><th class="l">Largest recovery</th></tr>' +
    order.map(function (u) {
      var rr = U[u].recs, big = rr.slice().sort(function (a, b) { return b.a - a.a; })[0];
      return '<tr><td class="l"><b>' + esc(u) + '</b></td>' + modes.map(function (m) { var x = rr.filter(function (r) { return r.m === m; }); return '<td>' + (x.length ? short(rvSum(x, function (r) { return r.a; })) : '<span class="mut">–</span>') + '</td>'; }).join('') +
        '<td>' + rr.length + '</td><td><b>' + short(U[u].rec) + '</b></td><td class="l">' + (big ? short(big.a) + ' · ' + esc(big.n.slice(0, 26)) : '<span class="mut">No recovery</span>') + '</td></tr>';
    }).join('') + '<tr class="tot"><td class="l">Division</td>' + modes.map(function (m) { return '<td>' + short(rvSum(D.recs.filter(function (r) { return r.m === m; }), function (r) { return r.a; })) + '</td>'; }).join('') + '<td>' + D.recs.length + '</td><td>' + short(D.rec) + '</td><td></td></tr></table>');
  H.push(rvH2('F', 'Ledger set-off position · Unit-wise', 'GSTIN-wise, from the BOWeb ledger' + (d.so && d.so.lastUpload ? ' · last upload ' + esc(d.so.lastUpload) : '')) + '<table><tr><th class="l">Unit</th><th>Became possible</th><th>Set off</th><th>%</th><th>Reason given</th><th>Lost</th><th>Still open</th><th>Open &gt;3 days</th></tr>' +
    order.map(function (u) { var x = U[u].so || {}; return '<tr><td class="l"><b>' + esc(u) + '</b></td><td>' + short(x.possible) + '</td><td>' + short(x.done) + '</td><td>' + (x.possible ? Math.round(x.done * 100 / x.possible) + '%' : '–') + '</td><td>' + short(x.why) + '</td><td' + rvRed(x.lost) + '>' + short(x.lost) + '</td><td>' + short(x.open) + '</td><td' + rvRed(x.open3) + '>' + rvSoOpen(x) + '</td></tr>'; }).join('') +
    (function () { var x = D.so || {}; return '<tr class="tot"><td class="l">Division</td><td>' + short(x.possible) + '</td><td>' + short(x.done) + '</td><td>' + (x.possible ? Math.round(x.done * 100 / x.possible) + '%' : '–') + '</td><td>' + short(x.why) + '</td><td>' + short(x.lost) + '</td><td>' + short(x.open) + '</td><td>' + rvSoOpen(x) + '</td></tr></table>'; })());
  var kinds = RV_ACT.map(function (k) { return k[0]; }).filter(function (k) { return D.acts.some(function (a) { return rvKind(a.a) === k; }); }); if (!kinds.length) kinds = ['Spot visit'];
  var tot = {};
  H.push('<div class="av">' + rvH2('G', 'Actions taken in ' + esc(d.monthLabel) + ' · Unit-wise', 'each case + action + date counted once') + '<table><tr><th class="l">Unit</th>' + kinds.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '<th>Total</th><th>Cases with no action</th></tr>' +
    order.map(function (u) {
      var x = U[u], cnt = {}; x.acts.forEach(function (a) { var k = rvKind(a.a); cnt[k] = (cnt[k] || 0) + 1; tot[k] = (tot[k] || 0) + 1; });
      var na = x.W.filter(function (c) { return !x.acted[c.id]; });
      return '<tr><td class="l"><b>' + esc(u) + '</b></td>' + kinds.map(function (k) { return '<td>' + (cnt[k] || '<span class="mut">–</span>') + '</td>'; }).join('') + '<td' + rvRed(!x.acts.length) + '><b>' + x.acts.length + '</b></td><td>' + na.length + ' · ' + short(rvSum(na, function (c) { return c.p; })) + '</td></tr>';
    }).join('') + (function () { var na = D.W.filter(function (c) { return !D.acted[c.id]; }); return '<tr class="tot"><td class="l">Division</td>' + kinds.map(function (k) { return '<td>' + (tot[k] || 0) + '</td>'; }).join('') + '<td>' + D.acts.length + '</td><td>' + na.length + ' · ' + short(rvSum(na, function (c) { return c.p; })) + '</td></tr>'; })() + '</table></div>');
  var T = rvTop(d, D.W, true, 15), tp = rvSum(T.top, function (c) { return c.p; });
  H.push(rvH2('H', 'Top 15 Recoverable cases of the Division', rvR(tp) + ' = ' + rvP(tp, D.pend).toFixed(0) + '% of Division pending', 'pb') + T.html);
  H.push(rvH2('I', 'Data gaps · Unit-wise') + '<table><tr><th class="l">Unit</th><th>Ledger never checked</th><th>Break-up not entered</th><th>Cases without STO</th><th>of which Recoverable</th></tr>' +
    d.units.map(function (u) { var x = U[u]; return '<tr><td class="l"><b>' + esc(u) + '</b></td><td>' + x.never.length + ' · ' + short(rvSum(x.never, function (c) { return c.p; })) + '</td><td>' + x.nobrk.length + '</td><td>' + x.unas.length + ' · ' + short(rvSum(x.unas, function (c) { return c.p; })) + '</td><td' + rvRed(x.unasRec.length) + '>' + (x.unasRec.length ? x.unasRec.length + ' · ' + short(rvSum(x.unasRec, function (c) { return c.p; })) : '–') + '</td></tr>'; }).join('') +
    '<tr class="tot"><td class="l">Division</td><td>' + D.never.length + '</td><td>' + D.nobrk.length + '</td><td>' + D.unas.length + '</td><td>' + D.unasRec.length + '</td></tr></table>');
  H.push('<div class="av">' + rvH2('J', 'Directions / decisions in the review meeting') + '<div class="dir" style="height:150px"></div><div class="sig s2"><div>Deputy Commissioner<br>(Range Head)</div><div>Joint Commissioner<br>(Divisional Head)</div></div></div>');
  H.push(rvFoot(d));
  return '<div class="rv">' + H.join('') + '</div>';
}

/* ================= ADMIN: MONTHLY CATEGORY LIST (upload / confirm / download) ================= */
var UP = {};
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (UP.loading) return UP.loading;
  UP.loading = new Promise(function (ok, no) {
    var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = function () { ok(window.XLSX); }; s.onerror = function () { UP.loading = null; no('Could not load the Excel reader. Check the internet and try again.'); };
    document.head.appendChild(s);
  });
  return UP.loading;
}
function upPick() { $('upFile').value = ''; $('upFile').click(); }
function upFileChosen(inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  $('upName').textContent = f.name; $('upPrev').innerHTML = ''; busy(true);
  loadXlsx().then(function (X) {
    return f.arrayBuffer().then(function (buf) {
      var wb = X.read(buf, { type: 'array' }), table = null;
      wb.SheetNames.some(function (n) {               // first sheet that has a "Demand ID" header
        var rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '', dateNF: 'dd-mm-yyyy' });
        if (rows.slice(0, 15).some(function (r) { return r.some(function (c) { return String(c).replace(/\s+/g, '').toLowerCase() === 'demandid'; }); })) { table = rows; UP.sheet = n; return true; }
        return false;
      });
      if (!table) throw 'No sheet with a "Demand ID" column found in this file.';
      UP.table = upTrim(table);
      return api('previewUpload', S.pin, UP.table);
    });
  }).then(function (p) { busy(false); UP.prev = p; renderUpPrev(); })
    .catch(function (e) { busy(false); $('upPrev').innerHTML = '<div class="ban" style="margin:10px 0 0;background:#FBE1E3;border-color:#F3C3C8;color:#A1182B"><b>' + ic('alert') + ' File not accepted</b>' + esc(String(e)) + '</div>'; });
}
/** keep only the columns the app needs (smaller upload) */
function upTrim(rows) {
  var want = ['unit', 'sto', 'stoseries', 'demandid', 'recoveryid', 'dateofdemandorder', 'gstin/temporaryid', 'legalname', 'mobileno.', 'section/act', 'demandstatus', 'originaldemandinrs.', 'pendingdemandinrs.', 'status(active/cancel)', 'tradename', 'sourceofdemand', 'days', 'todate'];
  var key = function (s) { return String(s).replace(/\s+/g, '').toLowerCase(); }, cols = null, out = [];
  rows.forEach(function (r) {
    var ks = r.map(key);
    if (ks.indexOf('demandid') >= 0) { cols = []; ks.forEach(function (k, i) { if (want.indexOf(k) >= 0 || k.indexOf('recoverystatusason') === 0 || k.indexOf('taxperiod') === 0) cols.push(i); }); out.push(cols.map(function (i) { return r[i]; })); return; }
    if (cols && r.some(function (c) { return String(c).trim(); })) out.push(cols.map(function (i) { return r[i] == null ? '' : r[i]; }));
  });
  return out;
}
function renderUpPrev() {
  var p = UP.prev, bad = p.badCatCount > 0, html = '';
  var what = p.mode === 'new' ? 'Starts <b>' + esc(p.monthLabel) + '</b>. ' + esc(p.curLabel) + ' will be closed and saved (it stays viewable on the Dashboard).' :
    p.mode === 'update' ? 'Updates the current month <b>' + esc(p.monthLabel) + '</b> (recoveries and actions already entered are kept).' :
    p.mode === 'first' ? 'First list of the app – loads <b>' + esc(p.monthLabel) + '</b>.' : '<b style="color:#A1182B">' + esc(p.monthLabel) + ' is older than the current month ' + esc(p.curLabel) + ' – cannot be loaded.</b>';
  html += '<div class="upbox"><div class="uph">' + ic('sheet') + '<div><b>' + esc(p.catHeader) + '</b><span>' + p.cases + ' cases · ₹' + short(p.pending) + ' pending</span></div></div><div class="upw">' + what + '</div>';
  html += '<table class="upt"><tr><th>Category</th><th>Cases</th><th>Pending</th></tr>' + p.categories.map(function (c) {
    return '<tr' + (c.cat === 'Recoverable' ? ' class="rc"' : c.cat === 'Not understood' ? ' class="bd"' : c.cat === 'To be decided by STO' ? ' class="td"' : '') + '><td>' + esc(CAT_SHORT[c.cat] || c.cat) + '</td><td>' + c.n + '</td><td>₹' + short(c.amt) + '</td></tr>';
  }).join('') + '</table>';
  html += '<table class="upt"><tr><th>Unit</th><th>Cases</th><th>Recoverable</th></tr>' + p.units.map(function (u) {
    var r = u.cat['Recoverable'] || { n: 0, amt: 0 }; return '<tr><td>' + esc(u.unit) + '</td><td>' + u.cases + '</td><td>' + r.n + ' · ₹' + short(r.amt) + '</td></tr>';
  }).join('') + '</table>';
  if (p.mode !== 'first') html += '<div class="upc"><span><b>' + p.newCases + '</b>new case' + (p.newCases === 1 ? '' : 's') + '</span><span><b>' + p.gone + '</b>no longer in list</span><span><b>' + p.catChanged + '</b>category changed</span><span><b>' + p.stoChanged + '</b>STO changed</span></div>';
  if (bad) html += '<div class="ban" style="margin:10px 0 0;background:#FBE1E3;border-color:#F3C3C8;color:#A1182B"><b>' + ic('alert') + ' ' + p.badCatCount + (p.badCatCount > 1 ? ' cases' : ' case') + ': category not understood</b>' +
    p.badCat.map(function (b) { return esc(b.unit) + ' · ' + esc(b.demandId) + ' · ' + esc(b.name) + ' – "' + esc(b.text) + '"'; }).join('<br>') + '<br>Use one of: Recoverable · Tribunal/HC/SC/Court case · NCLT, Liquidation Case · Any Other (Rectification, Revision, Litigation etc.) · Payment made through DRC-03 which is not shown in DCR. Correct the file and upload again.</div>';
  if (p.blankNew || p.blankOld) html += '<div class="ban info" style="margin:10px 0 0"><b>Category left blank in the list</b>' + (p.blankNew ? p.blankNew + (p.blankNew > 1 ? ' new cases' : ' new case') + ': the STO will decide the category (shown as NEW).' : '') + (p.blankNew && p.blankOld ? '<br>' : '') + (p.blankOld ? p.blankOld + (p.blankOld > 1 ? ' cases' : ' case') + ' of last month: last month\'s category is proposed.' : '') + '</div>';
  if (p.noStoCount) html += '<div class="ban" style="margin:10px 0 0"><b>' + p.noStoCount + (p.noStoCount > 1 ? ' cases' : ' case') + ' without STO SERIES</b>They keep last month\'s STO; a completely new case without STO goes to "Not assigned".</div>';
  if (p.newCombos.length) html += '<div class="ban info" style="margin:10px 0 0"><b>New Unit / STO in the list</b>' + p.newCombos.map(esc).join(', ') + ' – will be added to the Lists tab (set PIN there).</div>';
  var ok = !bad && p.mode !== 'old';
  html += '<button class="btn" ' + (ok ? '' : 'disabled ') + 'onclick="upApply()">' + ic('check') + ' Load proposed categories &amp; ' + (p.mode === 'new' ? 'start ' : 'update ') + esc(p.monthLabel) + '</button>' +
    '<div class="hint" style="text-align:center">STOs will then <b>Confirm</b> or <b>Change</b> (with reason) each category. Lock the month when done.</div></div>';
  $('upPrev').innerHTML = html;
}
function upApply() {
  var p = UP.prev;
  if (!confirm((p.mode === 'new' ? 'Start ' + p.monthLabel + ' and close ' + p.curLabel + '?' : 'Load the categories for ' + p.monthLabel + '?') + '\n\n' + p.cases + ' cases. STOs will confirm or change the proposed categories.')) return;
  busy(true);
  api('applyUpload', S.pin, UP.table, p.month).then(function (r) {
    busy(false); UP.prev = null; toast(r.monthLabel + ' loaded ✓');
    $('upPrev').innerHTML = '<div class="ban ok" style="margin:10px 0 0"><b>' + ic('check') + ' ' + esc(r.monthLabel) + (r.started ? ' – proposed categories loaded' : ' – list updated') + '</b>' + r.cases + ' cases · <b>' + r.recoverable + ' Recoverable</b> (₹' + short(r.recoverablePending) + ')' + (r.started ? ' · STOs now confirm or change the categories' : ' · case details refreshed, entries and STO decisions kept') + (r.toDecide ? ' · <b>' + r.toDecide + ' new ' + (r.toDecide > 1 ? 'cases' : 'case') + ' for STOs to decide</b>' : '') +
      (r.newCases ? ' · ' + r.newCases + ' new' : '') + (r.archived ? ' · ' + r.archived + ' no longer in list (moved to "Archived Cases")' : '') + (r.noSto ? ' · <b style="color:#A1182B">' + r.noSto + ' without STO – fill in the Cases sheet</b>' : '') +
      (r.combosAdded ? '<br>' + r.combosAdded + ' new Unit/STO added to the Lists tab – set their PINs.' : '') + '</div>' +
      '<div class="hint" style="text-align:center;margin-top:8px">Follow progress in Dashboard → Categories. When all STOs have decided, tap <b>Lock categories</b> below and download the final lists.</div>';
    $('upName').textContent = 'No file chosen';
    try { localStorage.removeItem('rec2_report'); } catch (e) {}
    api('adminInfo', S.pin).then(function (info) { renderAdmin(info); }).catch(function () {});
  }).catch(function (e) { busy(false); toast(String(e)); });
}
/* ================= ADMIN: CORRECTED CATEGORIES (replace STO decisions, then lock) ================= */
var CF = {};
function cfPick() { $('cfFile').value = ''; $('cfFile').click(); }
/** any sheet with "Demand ID" + a category column → [demandId, category, details|null] */
function cfParse(rows) {
  var key = function (s) { return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase(); };
  var hi = rows.findIndex(function (r, i) { return i < 30 && r.map(key).indexOf('demandid') >= 0; });
  if (hi < 0) return null;
  var ks = rows[hi].map(key), di = ks.indexOf('demandid');
  var score = function (k) {                       // which column holds the corrected category
    if (/before|proposed|stodecision|previous|old/.test(k)) return 0;
    if (/(corrected|final|revised|admin|new)category/.test(k) || /category\(corrected|category\(final/.test(k)) return 4;
    if (k === 'category') return 3;
    if (k.indexOf('recoverystatusason') === 0) return 2;
    if (/^category/.test(k) && k.indexOf('details') < 0) return 1;
    return 0; };
  var ci = -1, best = 0; ks.forEach(function (k, i) { var sc = score(k); if (sc > best) { best = sc; ci = i; } });
  if (ci < 0) throw 'A category column was not found next to "Demand ID". Name it "Category" (or "Corrected Category").';
  var ti = ks.findIndex(function (k) { return k === 'categorydetails' || k === 'details' || k === 'correctedcategorydetails'; });
  CF.col = String(rows[hi][ci]).trim(); CF.detCol = ti >= 0 ? String(rows[hi][ti]).trim() : '';
  var out = [];
  rows.slice(hi + 1).forEach(function (r) { var id = String(r[di] == null ? '' : r[di]).trim(); if (!id || key(id) === 'demandid') return; out.push([id, String(r[ci] == null ? '' : r[ci]).trim(), ti >= 0 ? String(r[ti] == null ? '' : r[ti]).trim() : null]); });
  return out;
}
function cfFileChosen(inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  $('cfName').textContent = f.name; $('cfPrev').innerHTML = ''; busy(true);
  loadXlsx().then(function (X) {
    return f.arrayBuffer().then(function (buf) {
      var wb = X.read(buf, { type: 'array' }), data = null;
      var names = wb.SheetNames.slice().sort(function (a, b) { return (b === 'All cases') - (a === 'All cases'); });   // the app's own download: use "All cases"
      names.some(function (n) { data = cfParse(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' })); return !!data; });
      if (!data) throw 'No sheet with a "Demand ID" column found in this file.';
      if (!data.length) throw 'The sheet has no rows below the header.';
      CF.rows = data;
      return api('previewCatFix', S.pin, data);
    });
  }).then(function (p) { busy(false); CF.prev = p; cfRender(p); }).catch(function (e) { busy(false); cfErr(e); });
}
function cfErr(e) {
  if (/Unknown request/.test(String(e))) { $('cfPrev').innerHTML = verBan('older'); return; }
  $('cfPrev').innerHTML = '<div class="ban" style="margin:10px 0 0;background:#FBE1E3;border-color:#F3C3C8;color:#A1182B"><b>' + ic('alert') + ' File not accepted</b>' + esc(String(e)) + '</div>';
}
function cfRender(p) {
  if (p.apiVer !== API_NEED) { $('cfPrev').innerHTML = verBan(p.apiVer); return; }
  var done = p.saved != null, bad = p.badCount > 0, html = '<div class="upbox"><div class="uph">' + ic('sheet') + '<div><b>Corrected categories · ' + esc(p.monthLabel) + '</b><span>' + p.inFile + ' rows · column "' + esc(CF.col || 'Category') + '"' + (CF.detCol ? ' · details from "' + esc(CF.detCol) + '"' : '') + '</span></div></div>';
  html += '<div class="upc"><span><b>' + p.changed + '</b>categor' + (p.changed === 1 ? 'y' : 'ies') + (done ? ' corrected' : ' will change') + '</span><span><b>' + p.same + '</b>already correct</span><span><b>' + p.notInAppCount + '</b>not in app</span><span><b>' + (p.badCount + p.blank) + '</b>blank / not understood</span></div>';
  if (p.moves.length) html += '<table class="upt"><tr><th>Change</th><th>Cases</th></tr>' + p.moves.map(function (m) { var a = m.move.split(' → '); return '<tr' + (a[1] === 'Recoverable' ? ' class="rc"' : '') + '><td>' + esc(CAT_SHORT[a[0]] || a[0]) + ' → <b>' + esc(CAT_SHORT[a[1]] || a[1]) + '</b></td><td>' + m.n + '</td></tr>'; }).join('') + '</table>';
  if (p.units.length) html += '<table class="upt"><tr><th>Unit</th><th>Cases in file</th><th>Corrected</th></tr>' + p.units.map(function (u) { return '<tr><td>' + esc(u.unit) + '</td><td>' + u.cases + '</td><td>' + (u.changed ? '<b>' + u.changed + '</b> · ₹' + short(u.amt) : '–') + '</td></tr>'; }).join('') + '</table>';
  if (p.stos.length) html += '<table class="upt"><tr><th>STO (mistakes)</th><th>Corrected</th><th>of</th></tr>' + p.stos.map(function (x) { return '<tr><td>' + esc(x.unit) + ' · ' + esc(x.sto) + '</td><td><b>' + x.changed + '</b></td><td>' + x.cases + '</td></tr>'; }).join('') + '</table>';
  if (p.list.length) html += '<details class="cfl"><summary>See the ' + p.list.length + ' case' + (p.list.length > 1 ? 's' : '') + '</summary><div style="overflow-x:auto"><table class="upt"><tr><th>Unit · STO</th><th>Demand ID · Name</th><th>From → To</th></tr>' + p.list.map(function (c) { return '<tr><td>' + esc(c.unit) + '<br><small>' + esc(c.sto) + '</small></td><td>' + esc(c.demandId) + '<br><small>' + esc(c.name) + ' · ₹' + short(c.pending) + '</small></td><td><small>' + esc(CAT_SHORT[c.from] || c.from) + (c.by === 'proposed' ? ' (not decided)' : '') + '</small><br><b>' + esc(CAT_SHORT[c.to] || c.to) + '</b></td></tr>'; }).join('') + '</table></div></details>';
  if (bad) html += '<div class="ban" style="margin:10px 0 0;background:#FBE1E3;border-color:#F3C3C8;color:#A1182B"><b>' + ic('alert') + ' ' + p.badCount + (p.badCount > 1 ? ' cases' : ' case') + ': category not understood – left as they are</b>' +
    p.bad.map(function (b) { return esc(b.unit) + ' · ' + esc(b.demandId) + ' · ' + esc(b.name) + ' – "' + esc(b.text) + '"'; }).join('<br>') + (p.badCount > p.bad.length ? '<br>…' : '') + '<br>Use one of: Recoverable · NCLT / Liquidation · Tribunal / HC / SC / Court · Other (Rectification, Revision, Litigation) · Paid via DRC-03 (not in DCR).</div>';
  if (p.blank) html += '<div class="ban info" style="margin:10px 0 0"><b>' + p.blank + ' rows with blank category</b>Left as they are.</div>';
  if (p.notInAppCount) html += '<div class="ban info" style="margin:10px 0 0"><b>Not in the app (' + p.notInAppCount + ') – left out</b><span style="word-break:break-all">' + p.notInApp.map(esc).join(', ') + (p.notInAppCount > p.notInApp.length ? ' …' : '') + '</span></div>';
  if (done) {
    html += '<div class="ban ok" style="margin:10px 0 0"><b>' + ic('check') + ' Saved: ' + p.saved + ' categories corrected' + (p.lockedNow ? ' · categories locked' : '') + '</b>' + (p.locked ? 'STOs now see the corrected categories as final. Download the final lists below.' : 'Not locked yet – STOs could still change them. Lock below when ready.') + ' Each correction is in the Category Log as "Corrected by Admin" (with the STO\'s category).</div>';
  } else if (p.changed || p.same) {
    html += (p.locked ? '' : '<label class="oifull"><input type="checkbox" id="cfLock" checked> <span><b>Lock categories for ' + esc(p.monthLabel) + ' after saving</b> – undecided cases not in this file become Recoverable; STOs cannot change categories this month.</span></label>') +
      '<button class="btn" onclick="cfApply()">' + ic('check') + ' Save ' + p.changed + ' correction' + (p.changed === 1 ? '' : 's') + (p.locked ? '' : ' &amp; lock') + '</button>' +
      '<div class="hint" style="text-align:center">Admin\'s category replaces the STO\'s decision. ' + (p.locked ? 'Categories are already locked – the correction still applies.' : '') + '</div>';
  }
  $('cfPrev').innerHTML = html + '</div>';
  if (!done && !p.locked) { var cb = $('cfLock'), b = $('cfPrev').querySelector('.btn'); cb.onchange = function () { b.innerHTML = ic('check') + ' Save ' + p.changed + ' correction' + (p.changed === 1 ? '' : 's') + (cb.checked ? ' &amp; lock' : ''); }; }
}
function cfApply() {
  var p = CF.prev; if (!p || !CF.rows) return;
  var lk = !p.locked && $('cfLock') && $('cfLock').checked;
  if (!confirm('Save ' + p.changed + ' corrected categories for ' + p.monthLabel + '?' + (lk ? '\n\nCategories will then be LOCKED – STOs cannot change them this month.' : ''))) return;
  busy(true);
  api('applyCatFix', S.pin, CF.rows, lk).then(function (r) {
    busy(false); CF.rows = null; CF.prev = null; cfRender(r); toast('Saved ✓');
    try { localStorage.removeItem('rec2_report'); } catch (e) {}
    api('adminInfo', S.pin).then(function (info) { renderAdmin(info); }).catch(function () {});
  }).catch(function (e) { busy(false); cfErr(e); });
}
function dlLists() {
  busy(true);
  Promise.all([loadXlsx(), api('monthList', S.pin)]).then(function (a) {
    var X = a[0], d = a[1], wb = X.utils.book_new(), ci = d.headers.indexOf('Category'), ui = 0, pi = d.headers.indexOf('Pending Demand (Rs)');
    var units = d.rows.map(function (r) { return r[ui]; }).filter(function (u, i, x) { return x.indexOf(u) === i; }).sort();
    var cats = d.categories.concat(d.rows.some(function (r) { return d.categories.indexOf(r[ci]) < 0; }) ? ['Not decided'] : []);
    var sum = [[d.division + ' · Pending 90+ days · Category lists · ' + d.monthLabel], [], ['Unit'].concat(cats.reduce(function (a, c) { return a.concat([(CAT_SHORT[c] || c) + ' (cases)', (CAT_SHORT[c] || c) + ' (Rs)']); }, [])).concat(['Total cases', 'Total (Rs)'])];
    var tot = cats.map(function () { return [0, 0]; }), T = [0, 0];
    units.forEach(function (u) {
      var row = [u], rs = d.rows.filter(function (r) { return r[ui] === u; });
      cats.forEach(function (c, k) { var x = rs.filter(function (r) { return r[ci] === c; }), amt = x.reduce(function (s, r) { return s + (r[pi] || 0); }, 0); row.push(x.length, amt); tot[k][0] += x.length; tot[k][1] += amt; });
      var all = rs.reduce(function (s, r) { return s + (r[pi] || 0); }, 0); row.push(rs.length, all); T[0] += rs.length; T[1] += all; sum.push(row);
    });
    sum.push(['Total'].concat(tot.reduce(function (a, x) { return a.concat(x); }, [])).concat(T));
    var ws = X.utils.aoa_to_sheet(sum); ws['!cols'] = [{ wch: 22 }].concat(sum[2].slice(1).map(function () { return { wch: 16 }; })); X.utils.book_append_sheet(wb, ws, 'Summary');
    var add = function (name, rows) { var s = X.utils.aoa_to_sheet([d.headers].concat(rows)); s['!cols'] = [22, 8, 10, 18, 18, 12, 17, 40, 12, 9, 30, 16, 16, 30, 30, 30, 26, 40, 18, 30].map(function (w) { return { wch: w }; }); s['!autofilter'] = { ref: 'A1:' + X.utils.encode_col(d.headers.length - 1) + (rows.length + 1) }; X.utils.book_append_sheet(wb, s, name); };
    var sorted = d.rows.slice().sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : (b[pi] || 0) - (a[pi] || 0); });
    add('All cases', sorted);
    var SN = { 'Recoverable': 'Recoverable', 'Tribunal / HC / SC / Court': 'Tribunal-HC-SC-Court', 'NCLT / Liquidation': 'NCLT-Liquidation', 'Other (Rectification, Revision, Litigation)': 'Other (Rect-Rev-Litig)', 'Paid via DRC-03 (not in DCR)': 'Paid DRC-03 not in DCR', 'Not decided': 'Not decided' };
    cats.forEach(function (c) { add(SN[c] || c.slice(0, 30), sorted.filter(function (r) { return r[ci] === c; })); });
    var di = d.headers.indexOf('STO decision'); if (di >= 0) { var chg = sorted.filter(function (r) { return r[di] === 'Changed by STO'; }); if (chg.length) add('Changed by STOs', chg); var adm = sorted.filter(function (r) { return r[di] === 'Corrected by Admin'; }); if (adm.length) add('Corrected by Admin', adm); }
    X.writeFile(wb, ('Category-Lists-' + (d.locked ? 'FINAL-' : 'PROVISIONAL-') + d.division + '-' + d.monthLabel).replace(/[^\w-]+/g, '-') + '.xlsx');
    busy(false); toast('Category lists downloaded ✓');
  }).catch(function (e) { busy(false); toast(String(e)); });
}

/* ================= ADMIN: IMPORT ENTRIES OF THE OLD APP (Excel) ================= */
var OI = {};
function oiPick() { $('oiFile').value = ''; $('oiFile').click(); }
/* ================= ADMIN: SHEETS FROM THE BO PORTAL (Demand break-up / Ledger balance) ================= */
var BO = {};
function boPick(k) { $('boFile_' + k).value = ''; $('boFile_' + k).click(); }
function boDay(v) {                                   // Excel date number → 'dd/mm/yyyy hh:mm'
  if (typeof v !== 'number' || v < 30000) return String(v == null ? '' : v);
  var t = new Date(Math.round((v - 25569) * 864e5)), p = function (n) { return ('0' + n).slice(-2); };
  return p(t.getUTCDate()) + '/' + p(t.getUTCMonth() + 1) + '/' + t.getUTCFullYear() + ' ' + p(t.getUTCHours()) + ':' + p(t.getUTCMinutes());
}
function boKey(v) { return String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase(); }
function boErr(k, e) { if (/Unknown request/.test(String(e))) { $('boPrev_' + k).innerHTML = verBan('older'); return; } $('boPrev_' + k).innerHTML = '<div class="ban" style="margin:10px 0 0;background:#FBE1E3;border-color:#F3C3C8;color:#A1182B"><b>' + ic('alert') + ' File not accepted</b>' + esc(String(e)) + '</div>'; }
/** Demand Break-up tool sheet → [gstin, demandId, [I tax,int,pen,fee,oth], [C…], [S…], [X…], status, fetchedOn] */
function boParseBrk(rows) {
  var hi = rows.findIndex(function (r, i) { var k = r.map(boKey); return i < 30 && k.indexOf('gstin') >= 0 && k.indexOf('demandid') >= 0; });
  if (hi < 0) return null;
  var top = rows[hi].map(boKey), sub = (rows[hi + 1] || []).map(boKey), gi = top.indexOf('gstin'), di = top.indexOf('demandid');
  var si = top.indexOf('status'), fi = top.findIndex(function (k) { return k.indexOf('fetched') === 0; }), heads = {};
  top.forEach(function (k, i) {
    var h = /^integrated/.test(k) ? 'I' : /^central/.test(k) ? 'C' : /^state/.test(k) ? 'S' : /^cess/.test(k) ? 'X' : '';
    if (!h || heads[h]) return;
    var col = {}; for (var j = i; j < i + 6; j++) if (col[sub[j]] == null) col[sub[j]] = j;
    heads[h] = ['tax', 'interest', 'penalty', 'fee', 'others'].map(function (f) { return col[f]; });
  });
  if (!heads.I || !heads.C || !heads.S) throw 'The heads Integrated Tax / Central Tax / State/UT Tax with Tax, Interest, Penalty, Fee, Others were not found under the header row.';
  var out = [];
  rows.slice(hi + 2).forEach(function (r) {
    var id = String(r[di] || '').trim(); if (!id) return;
    var h = ['I', 'C', 'S', 'X'].map(function (k) { return heads[k] ? heads[k].map(function (c) { return c == null ? 0 : r[c]; }) : [0, 0, 0, 0, 0]; });
    out.push([String(r[gi] || '').trim(), id].concat(h).concat([si >= 0 ? String(r[si] || '') : null, fi >= 0 ? (boWhen(r[fi]) || boDay(r[fi])) : '']));
  });
  return out;
}
/** Ledger Balance sheet → [gstin, [cash I,C,S,X], [credit I,C,S,X], fetchedOn] */
function boParseLed(rows) {
  var hi = rows.findIndex(function (r, i) { var k = r.map(boKey); return i < 30 && k.indexOf('gstin') >= 0 && k.some(function (x) { return x.indexOf('cash') >= 0; }); });
  if (hi < 0) return null;
  var top = rows[hi].map(boKey), sub = (rows[hi + 1] || []).map(boKey), gi = top.indexOf('gstin');
  var ci = top.findIndex(function (k) { return k.indexOf('cash') >= 0; }), ki = top.findIndex(function (k) { return k.indexOf('credit') >= 0; });
  if (ki < 0) throw 'The "Electronic Credit Ledger" heading was not found.';
  var pick = function (s0) {                     // headings like I / IGST / IGST(₹) · C / CGST · S / SGST/UTGST · CESS
    var m = {};
    for (var j = s0; j < s0 + 6; j++) {
      var w = String(sub[j] || '').replace(/[^a-z]/g, ''), h = /^i(gst)?$/.test(w) ? 'I' : /^c(gst)?$/.test(w) ? 'C' : /^(s|sgst|utgst|sgstutgst)$/.test(w) ? 'S' : w === 'cess' ? 'X' : w === 'total' ? 'T' : '';
      if (h === 'T') break; if (h && m[h] == null) m[h] = j;
    }
    return [m.I, m.C, m.S, m.X]; };
  var cc = pick(ci), kc = pick(ki);
  if (cc.slice(0, 3).some(function (x) { return x == null; }) || kc.slice(0, 3).some(function (x) { return x == null; })) throw 'Under Cash / Credit ledger the columns I, C, S, CESS were not found.';
  var last = Math.max.apply(null, kc.filter(function (x) { return x != null; })) + 1, out = [];
  rows.slice(hi + 2).forEach(function (r) {
    var g = String(r[gi] || '').trim().toUpperCase(); if (!/^[0-9A-Z]{15}$/.test(g)) return;
    var on = ''; for (var j = last; j < r.length; j++) if (/\d{1,2}\/\d{1,2}\/\d{4}/.test(String(r[j]))) { on = String(r[j]); break; }
    var cash = cc.map(function (c) { return c == null ? 0 : r[c]; }), cr = kc.map(function (c) { return c == null ? 0 : r[c]; });
    if (!cash.concat(cr).some(function (x) { return x !== '' && isFinite(Number(String(x).replace(/,/g, ''))); })) return;   // row not fetched (blank / error)
    out.push([g, cash, cr, on]);
  });
  return out;
}
/** Date cell from the tools → 'dd/mm/yyyy hh:mm'. Excel may have read dd/mm as mm/dd: take the reading closest to today (not in the future). */
function boWhen(v) {
  var p = function (n) { return ('0' + n).slice(-2); }, d = null, alt = null, now = Date.now() + 864e5;
  if (typeof v === 'number' && v > 30000) { var t = new Date(Math.round((v - 25569) * 864e5)); d = [t.getUTCDate(), t.getUTCMonth() + 1, t.getUTCFullYear(), t.getUTCHours(), t.getUTCMinutes()]; alt = [d[1], d[0]].concat(d.slice(2)); }
  else { var x = String(v == null ? '' : v).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/); if (!x) return ''; d = [+x[1], +x[2], +x[3], +(x[4] || 12), +(x[5] || 0)]; }
  var ms = function (a) { return a && a[1] >= 1 && a[1] <= 12 && a[0] >= 1 && a[0] <= 31 ? new Date(a[2], a[1] - 1, a[0], a[3], a[4]).getTime() : null; };
  var a = ms(d), b = ms(alt);
  if (b != null && b <= now && (a == null || a > now || b > a)) d = alt;
  return p(d[0]) + '/' + p(d[1]) + '/' + d[2] + ' ' + p(d[3]) + ':' + p(d[4]);
}
/** Combined BOWeb Fetcher file: sheets "CREDIT LEDGER" (IGST, CGST, SGST/UTGST, CESS) + "CASH LEDGER" (head-wise Total) → [gstin, [cash I,C,S,X], [credit I,C,S,X], fetchedOn] */
function boParseCombo(X, wb) {
  var get = function (n) { return X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }); };
  var hdr = function (rows, test) { return rows.findIndex(function (r, i) { var k = r.map(boKey); return i < 10 && k.indexOf('gstin') >= 0 && test(k); }); };
  var crN = null, caN = null;
  wb.SheetNames.forEach(function (n) {
    var rows = get(n);
    if (!crN && hdr(rows, function (k) { return k.some(function (x) { return x.indexOf('creditledger') >= 0; }); }) >= 0) crN = n;
    else if (!caN && /cash/i.test(n) && hdr(rows, function (k) { return k.some(function (x) { return /^integrated/.test(x); }); }) >= 0) caN = n;
  });
  if (!crN || !caN) return null;
  var cr = get(crN), ca = get(caN), out = [], cash = {};
  var hc = hdr(ca, function (k) { return k.some(function (x) { return /^integrated/.test(x); }); }), top = ca[hc].map(boKey), sub = (ca[hc + 1] || []).map(boKey), tot = {};
  var mc = {};                                               // minor-head columns: tax, interest, penalty, fee, others
  top.forEach(function (k, i) { var h = /^integrated/.test(k) ? 0 : /^central/.test(k) ? 1 : /^state/.test(k) ? 2 : /^cess/.test(k) ? 3 : -1; if (h < 0 || tot[h] != null) return;
    var c = {}; for (var j = i; j < i + 7; j++) { if (sub[j] === 'total') { tot[h] = j; break; } if (c[sub[j]] == null) c[sub[j]] = j; }
    mc[h] = ['tax', 'interest', 'penalty', 'fee', 'others'].map(function (f) { return c[f]; }); });
  if ([0, 1, 2].some(function (h) { return tot[h] == null; })) throw 'CASH LEDGER: the heads Integrated / Central / State/UT Tax with a "Total" column were not found.';
  var cs = top.indexOf('status'), cf = top.findIndex(function (k) { return k.indexOf('fetched') === 0; });
  ca.slice(hc + 2).forEach(function (r) {
    var g = String(r[0] || '').trim().toUpperCase(); if (!/^[0-9A-Z]{15}$/.test(g)) return;
    if (cs >= 0 && !/^done/i.test(String(r[cs]).trim())) return;
    var cm = [0, 1, 2, 3].map(function (h) { return (mc[h] || []).map(function (c) { return c == null ? 0 : r[c]; }).concat([0, 0, 0, 0, 0]).slice(0, 5); });
    var full = [0, 1, 2].every(function (h) { return mc[h] && mc[h].every(function (c) { return c != null; }); });
    cash[g] = { v: [0, 1, 2, 3].map(function (h) { return tot[h] == null ? 0 : r[tot[h]]; }), cm: full ? cm : null, on: cf >= 0 ? boWhen(r[cf]) : '' };
  });
  var hk = hdr(cr, function (k) { return k.some(function (x) { return x.indexOf('creditledger') >= 0; }); }), ktop = cr[hk].map(boKey), ksub = (cr[hk + 1] || []).map(boKey), col = {};
  ksub.forEach(function (w, j) { w = w.replace(/[^a-z]/g, ''); var h = /^i(gst)?$/.test(w) ? 0 : /^c(gst)?$/.test(w) ? 1 : /^(s|sgst|utgst|sgstutgst)$/.test(w) ? 2 : w === 'cess' ? 3 : -1; if (h >= 0 && col[h] == null) col[h] = j; });
  if ([0, 1, 2].some(function (h) { return col[h] == null; })) throw 'CREDIT LEDGER: the columns IGST, CGST, SGST/UTGST, CESS were not found.';
  var ks = ktop.indexOf('status'), kf = ktop.findIndex(function (k) { return k.indexOf('fetched') === 0; });
  CF.noCash = 0;
  cr.slice(hk + 2).forEach(function (r) {
    var g = String(r[0] || '').trim().toUpperCase(); if (!/^[0-9A-Z]{15}$/.test(g)) return;
    if (ks >= 0 && !/^done/i.test(String(r[ks]).trim())) return;            // not fetched – keep the earlier balance
    if (!cash[g]) { CF.noCash++; return; }                                  // cash not fetched for this GSTIN – left out
    out.push([g, cash[g].v, [0, 1, 2, 3].map(function (h) { return col[h] == null ? 0 : r[col[h]]; }), cash[g].on || (kf >= 0 ? boWhen(r[kf]) : ''), cash[g].cm]);
  });
  return out;
}
function boFileChosen(k, inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  $('boName_' + k).textContent = f.name; $('boPrev_' + k).innerHTML = ''; busy(true);
  loadXlsx().then(function (X) {
    return f.arrayBuffer().then(function (buf) {
      var wb = X.read(buf, { type: 'array', cellFormula: false, cellStyles: false }), data = null;
      var names = wb.SheetNames.slice().sort(function (a, b) { return (b === 'Desk') - (a === 'Desk'); });
      names.some(function (n) {
        var rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' });
        data = k === 'brk' ? boParseBrk(rows) : boParseLed(rows); return !!data;
      });
      if (!data && k === 'led') data = boParseCombo(X, wb);              // BOWeb Fetcher file (CREDIT LEDGER + CASH LEDGER sheets)
      if (!data) throw k === 'brk' ? 'No sheet with the columns GSTIN and Demand ID (and the heads Integrated / Central / State/UT Tax / Cess) found.' : 'No sheet with GSTIN and "Electronic Cash Ledger" / "Electronic Credit Ledger" found (or the sheets CREDIT LEDGER and CASH LEDGER of the BOWeb Fetcher file).';
      if (!data.length) throw 'The sheet has no rows below the header.';
      BO[k] = data;
      return api('boUpload', S.pin, k, data, false);
    });
  }).then(function (p) { busy(false); boRender(k, p); }).catch(function (e) { busy(false); boErr(k, e); });
}
function boRender(k, p) {
  if (p.apiVer !== API_NEED) { $('boPrev_' + k).innerHTML = verBan(p.apiVer); return; }
  var brk = k === 'brk', html = '<div class="upbox"><div class="uph">' + ic('sheet') + '<div><b>' + (brk ? 'Demand break-up (Closing Balance)' : 'Ledger balance (Cash / Credit)') + '</b><span>' + p.inFile + ' rows in the file' + (p.last ? ' · last upload ' + esc(p.last.at) : '') + '</span></div></div>';
  html += '<div class="upc"><span><b>' + p.cases + '</b>case' + (p.cases === 1 ? '' : 's') + ' will be updated</span><span><b>' + p.notInAppCount + '</b>' + (brk ? 'Demand ID' : 'GSTIN') + ' not in app</span>' +
    (brk ? '<span><b>' + p.skippedCount + '</b>not fetched (skipped)</span><span><b>' + p.differ + '</b>BO balance ≠ app</span>' : '<span><b>' + p.matched + '</b>GSTINs matched</span><span><b>' + p.units.length + '</b>Units</span>') + '</div>';
  if (p.units.length) html += '<table class="upt"><tr><th>Unit</th><th>Cases</th></tr>' + p.units.map(function (u) { return '<tr><td>' + esc(u.unit) + '</td><td>' + u.n + '</td></tr>'; }).join('') + '</table>';
  if (brk && p.nil) html += '<div class="ban" style="margin:10px 0 0"><b>' + p.nil + (p.nil > 1 ? ' demands show' : ' demand shows') + ' NIL closing balance on BOWeb</b>They may already be paid. The STO sees this note in the case.</div>';
  if (p.notInAppCount) html += '<div class="ban info" style="margin:10px 0 0"><b>Not in the app (' + p.notInAppCount + ') – left out</b><span style="word-break:break-all">' + p.notInApp.map(esc).join(', ') + (p.notInAppCount > p.notInApp.length ? ' …' : '') + '</span></div>';
  if (brk && p.skippedCount) html += '<div class="ban info" style="margin:10px 0 0"><b>Not fetched by the tool (' + p.skippedCount + ') – left out</b>' + p.skipped.map(esc).join('<br>') + (p.skippedCount > p.skipped.length ? '<br>…' : '') + '</div>';
  if (p.saved != null) html += '<div class="ban ok" style="margin:10px 0 0"><b>' + ic('check') + ' Saved: ' + p.saved + ' cases updated</b>' + (brk ? 'STOs and staff now see the break-up in each case.' : 'Cash and Credit balances are now shown head-wise in each case.') + '</div>';
  else if (p.cases) html += '<button class="btn" onclick="boApply(\'' + k + '\')">' + ic('check') + ' Update ' + p.cases + ' cases</button>';
  $('boPrev_' + k).innerHTML = html + '</div>';
}
function boApply(k) {
  if (!BO[k]) return; busy(true);
  api('boUpload', S.pin, k, BO[k], true).then(function (p) { busy(false); BO[k] = null; boRender(k, p); toast('Saved ✓'); })
    .catch(function (e) { busy(false); boErr(k, e); });
}
function oiFileChosen(inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  $('oiName').textContent = f.name; $('oiPrev').innerHTML = ''; busy(true);
  loadXlsx().then(function (X) {
    return f.arrayBuffer().then(function (buf) {
      var wb = X.read(buf, { type: 'array' }), table = null;
      var names = wb.SheetNames.slice().sort(function (a, b) { return (b === 'Updates') - (a === 'Updates'); });
      names.some(function (n) {
        var rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' });
        if (rows.slice(0, 5).some(function (r) { var k = r.map(function (c) { return String(c).trim(); }); return k.indexOf('Timestamp') >= 0 && k.indexOf('Demand ID') >= 0; })) { table = rows; return true; }
        return false;
      });
      if (!table) throw 'The tab "Updates" (with Timestamp and Demand ID) was not found. Download the OLD app\'s Google Sheet as Excel and choose that file.';
      var hi = table.findIndex(function (r) { return r.map(function (c) { return String(c).trim(); }).indexOf('Timestamp') >= 0; });
      var dcols = table[hi].map(function (c, i) { return ['Timestamp', 'Spot Visit Date', 'Step Date', 'Recovery Date'].indexOf(String(c).trim()) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
      var wall = function (v) {                        // Excel date number -> "yyyy-mm-ddThh:mm:ss" (as shown in the sheet)
        var t = new Date(Math.round((v - 25569) * 864e5)), p = function (n) { return ('0' + n).slice(-2); };
        return t.getUTCFullYear() + '-' + p(t.getUTCMonth() + 1) + '-' + p(t.getUTCDate()) + 'T' + p(t.getUTCHours()) + ':' + p(t.getUTCMinutes()) + ':' + p(t.getUTCSeconds());
      };
      OI.table = table.slice(hi).map(function (r, k) { return k === 0 ? r : r.map(function (c, i) { return dcols.indexOf(i) >= 0 && typeof c === 'number' && c > 20000 ? wall(c) : c; }); });
      return api('previewOldImport', S.pin, OI.table, $('oiFull').checked);
    });
  }).then(function (p) { busy(false); OI.prev = p; renderOiPrev(); })
    .catch(function (e) { busy(false); $('oiPrev').innerHTML = '<div class="ban" style="margin:10px 0 0;background:#FBE1E3;border-color:#F3C3C8;color:#A1182B"><b>' + ic('alert') + ' File not accepted</b>' + esc(String(e)) + '</div>'; });
}
function oiFullChanged() {
  if (!OI.table) return; busy(true);
  api('previewOldImport', S.pin, OI.table, $('oiFull').checked).then(function (p) { busy(false); OI.prev = p; renderOiPrev(); }).catch(function (e) { busy(false); toast(String(e)); });
}
function verBan(v) {
  return '<div class="ban stale" style="margin:10px 0 0"><b>' + ic('alert') + ' The Google Apps Script is still the OLD version</b>The app needs script ' + API_NEED + ' but the script is ' + esc(v || (OI.prev && OI.prev.apiVer) || 'older') + '. Nothing was changed. ' +
    'In the Google Sheet: Extensions → Apps Script → paste the new Code.gs → Save → <b style="display:inline">Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy</b>. Then choose the file again.</div>';
}
function renderOiPrev() {
  if (OI.prev && OI.prev.apiVer !== API_NEED) { $('oiPrev').innerHTML = verBan(); return; }
  var p = OI.prev, html = '<div class="upbox"><div class="uph">' + ic('refresh') + '<div><b>Old app entries after ' + esc(p.from) + '</b><span>' + (p.rows ? p.rows + (p.rows === 1 ? ' new entry' : ' new entries') + ' · up to ' + esc(p.to) : 'nothing new') + '</span></div></div>';
  var remBox = '';
  if (p.remDup || p.remOld) {
    remBox = '<div class="ban rmv" style="margin:10px 0 0"><b>' + ic('alert') + ' Recoveries that will NOT be counted: ' + (p.remDup + p.remOld) + ' (₹' + short(p.removedAmt) + ')</b>' +
      (p.remDup ? '• <b style="display:inline">' + p.remDup + ' duplicate' + (p.remDup > 1 ? 's' : '') + '</b> – same case, same amount, same date (₹' + short(p.remDupAmt) + ')<br>' : '') +
      (p.remOld ? '• <b style="display:inline">' + p.remOld + ' dated before 01-10-2026</b> (₹' + short(p.remOldAmt) + ')<br>' : '') +
      '<table class="upt rmt"><tr><th>Date</th><th>Taxpayer · STO</th><th>Amount</th><th>Why</th></tr>' + p.removed.map(function (x) {
        return '<tr><td>' + esc(x.d.slice(0, 5)) + (x.d ? '<small>' + esc(x.d.slice(6)) + '</small>' : '') + '</td><td style="text-align:left">' + esc(x.n) + '<br><small style="color:#5E6580">' + esc(shortU(x.u)) + ' · ' + esc(x.s) + '</small></td><td>₹' + short(x.a) + '</td><td>' + (/^Dup/.test(x.w) ? 'Duplicate' : 'Before Oct') + '</td></tr>';
      }).join('') + '</table>' + ((p.remDup + p.remOld) > p.removed.length ? '<small>… full list in the sheet "Removed Recoveries" after applying.</small>' : '') + '</div>';
  }
  if (!p.rows && !p.full && !remBox) { $('oiPrev').innerHTML = html + '<div class="upw">No entries after the last import and nothing to clean. (To re-check everything, tick "Re-check ALL old app entries" above.)</div></div>'; return; }
  html += remBox;
  if (p.full) html += '<div class="upw"><b>Full re-check:</b> ' + p.rows + ' old app entries checked · <b>' + p.rec + ' recoveries (₹' + short(p.recAmt) + ') missing in this app</b> will be added' + (p.monthFixed ? ' · ' + p.monthFixed + ' earlier entries moved to the month they were reported' : '') + ' · ' + p.dup + ' already present. Old app total recovery from 01-10-2026, duplicates removed: <b>₹' + short(p.oldTotal || 0) + '</b>' + (p.oldTotalRaw > p.oldTotal ? ' (old app showed ₹' + short(p.oldTotalRaw) + ')' : '') + '.</div>';
  html += '<div class="upc"><span><b>' + p.rec + '</b>recoveries</span><span><b>₹' + short(p.recAmt) + '</b>recovered</span><span><b>' + p.act + '</b>actions</span><span><b>' + p.led + '</b>ledger</span></div>';
  if (p.dup) html += '<div class="upw">' + p.dup + ' entries are already in this app – they will be skipped.</div>';
  if (p.sample.length) html += '<table class="upt"><tr><th>Date</th><th>Taxpayer · STO</th><th>Amount</th></tr>' + p.sample.map(function (x) { return '<tr><td>' + esc(x.d.slice(0, 5)) + '</td><td style="text-align:left">' + esc(x.n) + '<br><small style="color:#5E6580">' + esc(shortU(x.u)) + ' · ' + esc(x.s) + ' · ' + esc(x.m) + '</small></td><td>₹' + short(x.a) + '</td></tr>'; }).join('') + '</table>';
  var st = Object.keys(p.stos).sort();
  if (st.length) html += '<div class="upw"><b>Entries by STO:</b> ' + st.map(function (k) { return esc(k.replace('Ghatak ', 'G-').replace(/ \([^)]*\)/, '')) + ' ' + p.stos[k]; }).join(' · ') + '</div>';
  if (p.unmatched.length) html += '<div class="ban" style="margin:10px 0 0"><b>' + p.unmatched.length + ' entr' + (p.unmatched.length > 1 ? 'ies' : 'y') + ' for cases not in the current list</b>' + p.unmatched.slice(0, 10).map(esc).join('<br>') + (p.unmatched.length > 10 ? '<br>…' : '') + '<br>They are kept in the sheet "Old App Import".</div>';
  html += '<button class="btn" onclick="oiApply()">' + ic('check') + (p.full ? ' Re-check &amp; fix' : p.rows ? ' Import ' + p.rows + ' entries' + (remBox ? ' &amp; remove ' + (p.remDup + p.remOld) : '') : ' Remove ' + (p.remDup + p.remOld) + ' entries') + '</button></div>';
  $('oiPrev').innerHTML = html;
}
function oiApply() {
  var P = OI.prev, rm = (P.remDup || 0) + (P.remOld || 0);
  if (!confirm((P.full ? 'Re-check all old app entries and add the missing ones?' : P.rows ? 'Import ' + P.rows + ' entries of the old app into this app?' : 'Clean the old app recoveries?') +
    (rm ? '\n\n' + rm + ' recoveries (₹' + short(P.removedAmt) + ') will not be counted: ' + (P.remDup ? P.remDup + ' duplicates' : '') + (P.remDup && P.remOld ? ', ' : '') + (P.remOld ? P.remOld + ' dated before 01-10-2026' : '') + '.' : ''))) return;
  busy(true);
  api('applyOldImport', S.pin, OI.table, !!OI.prev.full).then(function (r) {
    busy(false); OI = {}; $('oiName').textContent = 'No file chosen';
    try { localStorage.removeItem('rec2_report'); } catch (e) {}
    $('oiPrev').innerHTML = '<div class="ban ok" style="margin:10px 0 0"><b>' + ic('check') + ' Imported</b>' + r.rec + (r.rec === 1 ? ' recovery' : ' recoveries') + ' (₹' + short(r.recAmt) + ') · ' + clN(r.act, 'action') + ' · ' + r.led + (r.led === 1 ? ' ledger entry' : ' ledger entries') + (r.unmatched.length ? ' · ' + r.unmatched.length + ' not found (see sheet "Old App Import")' : '') + (r.monthFixed ? ' · month corrected for ' + r.monthFixed + ' earlier entries' : '') +
      ((r.remDup || r.remOld) ? '<br><b style="display:inline">Removed: ' + (r.remDup ? r.remDup + ' duplicate' + (r.remDup > 1 ? 's' : '') + ' (₹' + short(r.remDupAmt) + ')' : '') + (r.remDup && r.remOld ? ' · ' : '') + (r.remOld ? r.remOld + ' dated before 01-10-2026 (₹' + short(r.remOldAmt) + ')' : '') + '</b> – listed in the sheet "Removed Recoveries"' : '') +
      '<br>Old app recovery from 01-10-2026, duplicates removed <b>₹' + short(r.oldTotal || 0) + '</b> · this app <b>₹' + short(r.appTotal || 0) + '</b> (includes entries made directly in this app)' + (r.unmatchedAmt ? ' · ₹' + short(r.unmatchedAmt) + ' is on cases not in the current list' : '') + '</div>';
    $('oiFull').checked = false;
  }).catch(function (e) { busy(false); toast(String(e)); });
}

/* ================= CASE LISTS (JC / DC / Unit Head / Admin) ================= */
var CL = { tab: 'rec', sub: { rec: 'made', act: 'done', led: 'A', cat: 'Recoverable' }, unit: 'all', sto: 'all', type: 'all', akind: 'all', q: '', lim: 50 };
function openCaseLists() {
  var scope = S.role === 'unit' ? S.ownUnit : 'ALL'; busy(true);
  api('getReview', S.role, S.ownUnit || '', S.pin, scope).then(function (d) {
    busy(false); CL.d = d; CL.unit = S.role === 'unit' ? S.ownUnit : 'all'; CL.sto = 'all'; CL.lim = 50; CL.cache = {};
    var rec = {}, act = {};
    d.recs.forEach(function (r) { var x = rec[r.id] = rec[r.id] || { amt: 0, n: 0, d: '', m: '' }; x.amt += r.a; x.n++; if (r.d >= x.d) { x.d = r.d; x.m = r.m; } });
    d.acts.forEach(function (a) { (act[a.id] = act[a.id] || []).push(a); });
    Object.keys(act).forEach(function (k) { act[k].sort(function (a, b) { return a.d < b.d ? 1 : -1; }); });
    CL.rec = rec; CL.act = act;
    show('sLists', { mode: 'bar', t: 'Case lists', s: (scope === 'ALL' ? d.division : scope) + ' · ' + d.monthLabel });
    clFilters(); renderCL();
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function clFilters() {
  var d = CL.d, units = d.units.filter(function (u) { return d.cases.some(function (c) { return c.u === u; }); });
  $('clUnit').innerHTML = (S.role === 'unit' ? '' : '<option value="all">All Units</option>') + units.map(function (u) { return '<option' + (u === CL.unit ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('');
  clStoOpts();
}
function clStoOpts() {
  var stos = rvSort(CL.d.cases.filter(function (c) { return CL.unit === 'all' || c.u === CL.unit; }).map(function (c) { return c.s; }).filter(function (s, i, a) { return a.indexOf(s) === i; }));
  if (CL.unit === 'all') CL.sto = 'all';
  $('clSto').innerHTML = '<option value="all">All STOs</option>' + (CL.unit === 'all' ? '' : stos.map(function (s) { return '<option' + (s === CL.sto ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join(''));
  $('clSto').disabled = CL.unit === 'all';
}
function clSet(k, v) { CL[k] = v; CL.lim = 50; if (k === 'unit') clStoOpts(); if (k === 'tab') { $('clQ').value = ''; CL.q = ''; } renderCL(); }
function clSub(v) { CL.sub[CL.tab] = v; CL.lim = 50; renderCL(); }
function clBase() {
  return CL.d.cases.filter(function (c) {
    return (CL.unit === 'all' || c.u === CL.unit) && (CL.sto === 'all' || c.s === CL.sto) && (CL.type === 'all' || (CL.type === 'A' ? c.t === 'Active' : c.t !== 'Active'));
  });
}
function clQ(list) {
  var q = CL.q.trim().toLowerCase(); if (!q) return list;
  return list.filter(function (c) { return (c.n + ' ' + c.g + ' ' + c.id).toLowerCase().indexOf(q) >= 0; });
}
function clWho(c) { return esc(shortU(c.u)) + ' · ' + esc(c.s) + ' · ' + esc(c.t); }
function clRow(c, right, sub, rank) {
  return '<div class="cl" onclick="clOpen(\'' + esc(c.id) + '\')">' + (rank ? '<span class="clr">' + rank + '</span>' : '') + '<div class="clm"><b>' + esc(c.n) + '</b><span>' + clWho(c) + '</span>' + (sub ? '<div class="cls">' + sub + '</div>' : '') + '</div><div class="clv">' + right + '</div></div>';
}
function renderCL() {
  [].forEach.call($('clTabs').children, function (b) { b.classList.toggle('on', b.getAttribute('data-t') === CL.tab); });
  if (CL.tab === 'cor') {
    var q0 = (CL.q || '').toLowerCase(), cr = (CL.d.corr || []).filter(function (c) { return (CL.unit === 'all' || c.u === CL.unit) && (CL.sto === 'all' || c.s === CL.sto) && (!q0 || (c.n + ' ' + c.id).toLowerCase().indexOf(q0) >= 0); });
    var hh = clHead(clN(cr.length, 'correction') + ' by STOs · ' + esc(CL.d.monthLabel), 'view only') + cr.map(function (c) {
      return '<div class="apr"><div class="t"><b>' + esc(shortU(c.u)) + ' · ' + esc(c.s) + ' · ' + esc(c.n) + '</b><span>' + esc(c.on) + '</span></div><div class="w">' + esc(c.k) + ' · ' + esc(c.id) + ' · by ' + esc(c.b) + '</div>' +
        '<div class="cmp">' + (c.c === 'Deleted' ? '<span class="chipP no" style="margin:0">Deleted</span><span class="old">' + esc(c.o) + '</span>' : '<span class="old">' + esc(c.o) + '</span><span>→</span><span class="new">' + esc(c.w) + '</span>') + '</div><div class="rs"><b>Reason:</b> ' + esc(c.rs) + '</div></div>';
    }).join('') + (cr.length ? '' : '<div class="empty">No corrections this month</div>');
    CL.xl = { cols: ['Corrected on', 'Unit', 'STO', 'Demand ID', 'Legal Name', 'Entry', 'Change', 'Old', 'New', 'Reason', 'By'], rows: cr.map(function (c) { return [c.on, c.u, c.s, c.id, c.n, c.k, c.c, c.o, c.w, c.rs, c.b]; }), name: 'Corrections' };
    $('clPills').innerHTML = ''; $('clSrch').classList.remove('hide'); $('clBody').innerHTML = hh; return;
  }
  var d = CL.d, base = clBase(), W = base.filter(function (c) { return c.c === 'Recoverable'; }), sub = CL.sub[CL.tab], pills = [], list = [], html = '', rows = [], cols = [], F = d.freshDays;
  var P = function (k, t, n) { pills.push('<button class="pill' + (sub === k ? ' on' : '') + '" onclick="clSub(\'' + k + '\')">' + t + (n != null ? ' <em>' + n + '</em>' : '') + '</button>'); };
  var sum = function (a, f) { return a.reduce(function (s, x) { return s + f(x); }, 0); };
  if (CL.tab === 'rec') {
    var made = W.filter(function (c) { return CL.rec[c.id]; });
    P('made', 'Recovery made', made.length); P('unit', 'By Unit'); P('sto', 'STO ranking'); P('none', 'Highest pending · no recovery');
    if (sub === 'made') {
      list = clQ(made).sort(function (a, b) { return CL.rec[b.id].amt - CL.rec[a.id].amt; });
      html = clHead(clN(list.length, 'case'), '₹' + short(sum(list, function (c) { return CL.rec[c.id].amt; })) + ' recovered');
      html += list.slice(0, CL.lim).map(function (c, i) { var r = CL.rec[c.id]; return clRow(c, '<b class="grn">₹' + short(r.amt) + '</b><small>of ₹' + short(c.p) + '</small>', esc(r.m) + ' · ' + rvDmy(r.d) + (r.n > 1 ? ' · ' + r.n + ' entries' : ''), i + 1); }).join('');
      cols = ['#', 'Unit', 'STO', 'Type', 'Demand ID', 'GSTIN', 'Legal Name', 'Pending (Rs)', 'Recovered this month (Rs)', 'Entries', 'Last mode', 'Last date'];
      rows = list.map(function (c, i) { var r = CL.rec[c.id]; return [i + 1, c.u, c.s, c.t, c.id, c.g, c.n, c.p, r.amt, r.n, r.m, rvDmy(r.d)]; });
    } else if (sub === 'unit' || sub === 'sto') {
      var groups = {};
      W.forEach(function (c) { var k = sub === 'unit' ? c.u : c.u + '|' + c.s; var g = groups[k] = groups[k] || { u: c.u, s: c.s, cases: 0, pend: 0, rec: 0, made: 0 }; g.cases++; g.pend += c.p; if (CL.rec[c.id]) { g.rec += CL.rec[c.id].amt; g.made++; } });
      CL.groups = { sub: sub };
      list = Object.keys(groups).map(function (k) { var g = groups[k]; g.tgt = g.pend * d.targetPct / 100; g.p = g.tgt ? g.rec * 100 / g.tgt : 0; return g; }).sort(function (a, b) { return b.rec - a.rec || b.p - a.p; });
      CL.groups.list = list;
      html = clHead(list.length + (sub === 'unit' ? ' Units' : ' STOs'), '₹' + short(sum(list, function (g) { return g.rec; })) + ' recovered');
      html += list.map(function (g, i) {
        return '<div class="cl" onclick="clGo(' + i + ')"><span class="clr' + (i < 3 && g.rec ? ' md md' + (i + 1) : '') + '">' + (i + 1) + '</span><div class="clm"><b>' + esc(sub === 'unit' ? g.u : shortU(g.u) + ' · ' + g.s) + '</b><span>' + g.made + ' of ' + g.cases + ' cases recovered · target ₹' + short(g.tgt) + '</span><div class="bar"><i style="width:' + Math.min(100, g.p).toFixed(0) + '%"></i></div></div><div class="clv"><b class="grn">₹' + short(g.rec) + '</b><small>' + g.p.toFixed(1) + '% of target</small></div></div>';
      }).join('');
      cols = ['#', 'Unit'].concat(sub === 'sto' ? ['STO'] : []).concat(['Recoverable cases', 'Cases with recovery', 'Pending (Rs)', 'Target (Rs)', 'Recovered (Rs)', '% of target']);
      rows = list.map(function (g, i) { return [i + 1, g.u].concat(sub === 'sto' ? [g.s] : []).concat([g.cases, g.made, g.pend, Math.round(g.tgt), g.rec, Number(g.p.toFixed(1))]); });
    } else {
      list = clQ(W.filter(function (c) { return !CL.rec[c.id]; })).sort(function (a, b) { return b.p - a.p; });
      html = clHead(clN(list.length, 'case') + ' without recovery', '₹' + short(sum(list, function (c) { return c.p; })) + ' pending');
      html += list.slice(0, CL.lim).map(function (c, i) { return clRow(c, '<b>₹' + short(c.p) + '</b><small>pending</small>', 'Last action: ' + rvLast(c) + ' · ' + rvLed(c), i + 1); }).join('');
      cols = ['#', 'Unit', 'STO', 'Type', 'Demand ID', 'GSTIN', 'Legal Name', 'Pending (Rs)', 'Ledger status'];
      rows = list.map(function (c, i) { return [i + 1, c.u, c.s, c.t, c.id, c.g, c.n, c.p, c.lo ? ({ A: 'Adjustable', P: 'PMT-09', C: 'Credit only', B: 'Break-up needed', N: 'No balance' }[c.lg] || '') : 'Never checked']; });
    }
  } else if (CL.tab === 'act') {
    var done = W.filter(function (c) { return CL.act[c.id]; }), kinds = {};
    done.forEach(function (c) { CL.act[c.id].forEach(function (a) { var k = rvKind(a.a); kinds[k] = (kinds[k] || 0) + 1; }); });
    P('done', 'Actions taken', done.length); P('none', 'No action this month', W.length - done.length);
    if (sub === 'done') {
      html += '<div class="clk"><select onchange="CL.akind=this.value;CL.lim=50;renderCL()"><option value="all">All action types</option>' + RV_ACT.map(function (k) { return kinds[k[0]] ? '<option value="' + esc(k[0]) + '"' + (CL.akind === k[0] ? ' selected' : '') + '>' + esc(k[0]) + ' (' + kinds[k[0]] + ')</option>' : ''; }).join('') + '</select></div>';
      var hasK = function (c) { return CL.akind === 'all' || CL.act[c.id].some(function (a) { return rvKind(a.a) === CL.akind; }); };
      list = clQ(done.filter(hasK)).sort(function (a, b) { return CL.act[b.id][0].d < CL.act[a.id][0].d ? -1 : 1; });
      html += clHead(clN(list.length, 'case'), clN(sum(list, function (c) { return CL.act[c.id].length; }), 'action'));
      html += list.slice(0, CL.lim).map(function (c) {
        var A = CL.act[c.id];
        return clRow(c, '<b>' + A.length + '</b><small>action' + (A.length > 1 ? 's' : '') + '</small>', A.slice(0, 3).map(function (a) { return '<span class="chipx">' + ic(rvIcon(a.a)) + ' ' + esc(rvStep(a.a)) + ' · ' + rvDmy(a.d).slice(0, 5) + '</span>'; }).join('') + (A.length > 3 ? ' +' + (A.length - 3) : '') + (A[0].r ? '<br><i class="clrm">' + esc(A[0].r) + '</i>' : ''));
      }).join('');
      cols = ['Unit', 'STO', 'Type', 'Demand ID', 'GSTIN', 'Legal Name', 'Pending (Rs)', 'Actions this month', 'Action', 'Date', 'Remarks', 'By'];
      list.forEach(function (c) { CL.act[c.id].forEach(function (a) { rows.push([c.u, c.s, c.t, c.id, c.g, c.n, c.p, CL.act[c.id].length, a.a, rvDmy(a.d), a.r || '', a.b || '']); }); });
    } else {
      list = clQ(W.filter(function (c) { return !CL.act[c.id]; })).sort(function (a, b) { return b.p - a.p; });
      html = clHead(clN(list.length, 'case') + ' without action', '₹' + short(sum(list, function (c) { return c.p; })) + ' pending');
      html += list.slice(0, CL.lim).map(function (c) { return clRow(c, '<b>₹' + short(c.p) + '</b><small>pending</small>', 'Last action: ' + rvLast(c)); }).join('');
      cols = ['Unit', 'STO', 'Type', 'Demand ID', 'GSTIN', 'Legal Name', 'Pending (Rs)', 'Last step', 'Last step date', 'Spot visit date'];
      rows = list.map(function (c) { return [c.u, c.s, c.t, c.id, c.g, c.n, c.p, c.st, rvDmy(c.sd), rvDmy(c.sv)]; });
    }
  } else if (CL.tab === 'led') {
    var due = function (c) { var x = rvDays(c.as, d.today); return c.lg === 'A' && x !== null && x >= d.setoffDays; };
    var stale = function (c) { var x = rvDays(c.lo, d.today); return !c.lo || x >= F; };
    var LG = [['A', 'Adjustable now', function (c) { return c.lg === 'A'; }], ['due', 'Set-off due ' + d.setoffDays + '+ days', due], ['P', 'PMT-09 needed', function (c) { return c.lg === 'P'; }],
      ['C', 'Credit only (int./penalty)', function (c) { return c.lg === 'C'; }], ['B', 'Break-up needed', function (c) { return c.lg === 'B'; }], ['N', 'No balance', function (c) { return c.lo && c.lg === 'N'; }],
      ['never', 'Never checked', function (c) { return !c.lo; }], ['stale', 'Not checked ' + F + '+ days', stale]];
    LG.forEach(function (g) { P(g[0], g[1], W.filter(g[2]).length); });
    var g = LG.find(function (x) { return x[0] === sub; }) || LG[0];
    list = clQ(W.filter(g[2])).sort(function (a, b) { return (b.adj - a.adj) || (b.cash + b.cr - a.cash - a.cr) || (b.p - a.p); });
    var adjT = sum(list, function (c) { return c.adj; });
    html = clHead(clN(list.length, 'case'), adjT ? '₹' + short(adjT) + ' adjustable' : '₹' + short(sum(list, function (c) { return c.p; })) + ' pending');
    html += list.slice(0, CL.lim).map(function (c) {
      var x = rvDays(c.as, d.today), y = rvDays(c.lo, d.today);
      var right = c.lg === 'A' ? '<b class="grn">₹' + short(c.adj) + '</b><small>' + (x !== null ? (x >= d.setoffDays ? '<span class="red">' + x + ' days</span>' : x + ' days') : '') + '</small>' : '<b>₹' + short(c.p) + '</b><small>pending</small>';
      return clRow(c, right, c.lo ? 'Cash ₹' + short(c.cash) + ' · Credit ₹' + short(c.cr) + ' · checked ' + (y === 0 ? 'today' : y + ' days ago') + (c.na ? '<br><i class="clrm">' + esc(c.na) + '</i>' : '') : '<span class="red">Ledger never checked</span>');
    }).join('');
    cols = ['Unit', 'STO', 'Type', 'Demand ID', 'GSTIN', 'Legal Name', 'Pending (Rs)', 'Cash (Rs)', 'Credit (Rs)', 'Adjustable (Rs)', 'Adjustable since', 'Checked on', 'Reason not adjusted'];
    rows = list.map(function (c) { return [c.u, c.s, c.t, c.id, c.g, c.n, c.p, c.lo ? c.cash : '', c.lo ? c.cr : '', c.adj, rvDmy(c.as), rvDmy(c.lo), c.na]; });
  } else {
    var isChg = function (c) { return c.ds === 'done' && c.cp && c.cp !== c.c; }, isPend = function (c) { return c.ds !== 'done'; };
    d.categories.forEach(function (k) { P(k, RV_CATS[k] || k, base.filter(function (c) { return c.c === k; }).length); });
    P('chg', 'Changed by STOs', base.filter(isChg).length);
    var np = base.filter(isPend).length; if (np || sub === 'pend') P('pend', 'Pending with STO', np);
    list = clQ(base.filter(sub === 'chg' ? isChg : sub === 'pend' ? isPend : function (c) { return c.c === sub; })).sort(function (a, b) { return b.p - a.p; });
    html = clHead(clN(list.length, 'case'), '₹' + short(sum(list, function (c) { return c.p; })) + ' pending');
    html += list.slice(0, CL.lim).map(function (c) {
      var info = sub === 'chg' ? '<span class="chipx">' + esc(RV_CATS[c.cp] || c.cp) + ' → <b>' + esc(RV_CATS[c.c] || c.c) + '</b></span>' + (c.rs ? '<br><i class="clrm">Reason: ' + esc(c.rs) + '</i>' : '') : sub === 'pend' ? 'Proposed: ' + esc(RV_CATS[c.c] || c.c) : (c.cd ? esc(c.cd) : '');
      return clRow(c, '<b>₹' + short(c.p) + '</b><small>pending</small>', info);
    }).join('');
    cols = ['Unit', 'STO', 'Type', 'Demand ID', 'GSTIN', 'Legal Name', 'Pending (Rs)', 'Category', 'Details', 'Proposed category', 'Reason for change'];
    rows = list.map(function (c) { return [c.u, c.s, c.t, c.id, c.g, c.n, c.p, c.c, c.cd, c.cp, c.rs]; });
  }
  if (list.length > CL.lim && !(CL.tab === 'rec' && (sub === 'unit' || sub === 'sto'))) html += '<button class="lnk" onclick="CL.lim+=100;renderCL()">Show more (' + (list.length - CL.lim) + ' more) ›</button>';
  if (!list.length) html += '<div class="empty">No cases in this list</div>';
  CL.xl = { cols: cols, rows: rows, name: ({ rec: 'Recovery', act: 'Actions', led: 'Ledger', cat: 'Category' }[CL.tab]) + '-' + (pills.length ? sub : '') };
  $('clPills').innerHTML = pills.join('');
  $('clSrch').classList.toggle('hide', CL.tab === 'rec' && (sub === 'unit' || sub === 'sto'));
  $('clBody').innerHTML = html;
}
function clGo(i) {
  var g = CL.groups.list[i]; if (!g) return;
  if (S.role !== 'unit') { CL.unit = g.u; $('clUnit').value = g.u; }
  clStoOpts(); CL.sto = CL.groups.sub === 'sto' ? g.s : 'all'; $('clSto').value = CL.sto;
  CL.sub.rec = 'made'; CL.lim = 50; renderCL(); window.scrollTo(0, 0);
}
function rvIcon(s) { var k = rvKind(s); return { 'Spot visit': 'pin', 'Notice / reminder': 'mail', 'Bank attachment': 'bank', 'ITC set-off': 'swap', 'Third-party attachment': 'users', 'Stock attachment': 'box', 'Share / MF attachment': 'trend', 'Property attachment': 'home', 'RRC (other jurisdiction)': 'globe', 'Police complaint (FIR)': 'siren', 'Payment by taxpayer': 'card' }[k] || 'edit'; }
function clN(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
function clHead(a, b) { return '<div class="clh"><div><b>' + a + '</b><span>' + b + '</span></div><button onclick="clXl()">' + ic('download') + ' Excel</button></div>'; }
function clXl() {
  var x = CL.xl; if (!x || !x.rows.length) { toast('Nothing to download'); return; }
  busy(true);
  loadXlsx().then(function (X) {
    var ws = X.utils.aoa_to_sheet([x.cols].concat(x.rows)); ws['!cols'] = x.cols.map(function (c) { return { wch: /Name/.test(c) ? 38 : /Unit/.test(c) ? 20 : /Remarks|Reason|Details|Action$/.test(c) ? 34 : 15 }; });
    var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'List');
    var scope = (CL.unit === 'all' ? 'All-Units' : CL.unit) + (CL.sto === 'all' ? '' : '-' + CL.sto);
    X.writeFile(wb, (x.name + '-' + scope + '-' + CL.d.monthLabel).replace(/[^\w-]+/g, '-') + '.xlsx'); busy(false);
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function clOpen(id) {
  var c = CL.d.cases.find(function (x) { return x.id === id; }); if (!c) return;
  var go = function (data) { S.unit = c.u; S.d = data; openCase(id); };
  if (CL.cache[c.u]) return go(CL.cache[c.u]);
  busy(true);
  api('getCases', c.u, 'ALL', S.pin, S.role).then(function (data) { busy(false); CL.cache[c.u] = data; go(data); }).catch(function (e) { busy(false); toast(String(e)); });
}

/* =====================================================================
   STAFF (STI / Clerks) & CASE ALLOCATION  – version 2.35
   STO: My staff · Allocate cases · New month allocation · Work pending
   Staff: own login (Unit → STO → name → PIN), sees only allocated cases
   Unit Head: Work pending with staff (no ranking)
   ===================================================================== */
var DESIG = { 'State Tax Inspector': 'STI', 'Senior Clerk': 'Sr. Clerk', 'Junior Clerk': 'Jr. Clerk' };
var DESIG_LIST = ['State Tax Inspector', 'Senior Clerk', 'Junior Clerk'];
var TEAM_COL = ['#0B2470', '#3E63C9', '#C9993F', '#1E7A4A', '#8A3FA0', '#C24E4E', '#2A8C9A', '#7A5A1E'];
function dShort(d) { return DESIG[d] || d; }
function isClerk(d) { return /Clerk/.test(d || ''); }
function inits(n) { var w = String(n || '').replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); }
function avH(name, desig, big) { return '<span class="zav' + (desig === 'STO' ? ' g' : isClerk(desig) ? ' c' : '') + (big ? ' big' : '') + '">' + esc(inits(name)) + '</span>'; }
function tagH(d) { return '<span class="ztag ' + (d === 'STO' ? 'g' : isClerk(d) ? 'k' : 's') + '">' + esc(dShort(d)) + '</span>'; }
function staffList() { return (S.d && S.d.staff) || []; }
function staffById(id) { return staffList().find(function (x) { return x.id === id; }); }
function teamCounts() {
  var n = {}, me = 0; (S.d.cases || []).forEach(function (c) { if (c.alloc && staffById(c.alloc)) n[c.alloc] = (n[c.alloc] || 0) + 1; else me++; });
  return { per: n, me: me };
}
function colOf(id) { var i = staffList().findIndex(function (x) { return x.id === id; }); return TEAM_COL[(i < 0 ? 0 : i) % TEAM_COL.length]; }
function refreshCases() {
  return api('getCases', S.unit, S.sto, S.pin, 'sto').then(function (d) {
    if (!S.staff && d.stoName) S.by = d.stoName;
    S.d = d; cachePut(); if (S.cur) S.cur = caseById(S.cur.demandId) || S.cur; return d;
  });
}

/* ---------- STO name (asked only once) ---------- */
function stoMeta(unit, sto) {
  var u = S.meta && S.meta.units.find(function (x) { return x.name === unit; });
  return u && u.stos.find(function (x) { return x.name === sto; });
}
function stoNameKnown() { var s = stoMeta($('unit').value, $('sto').value); return s && s.stoName ? s.stoName : ''; }
function byBox() {
  var k = stoNameKnown();
  $('byWrap').classList.toggle('hide', !!k); $('byKnown').classList.toggle('hide', !k);
  $('byKnown').innerHTML = k ? 'Logging in as <b>' + esc(k) + '</b> · you can change your name in My staff' : '';
}
function metaSetName(unit, sto, name) {
  var s = stoMeta(unit, sto); if (s) { s.stoName = name; store('meta', JSON.stringify(S.meta)); }
}

/* ---------- Staff login (nothing is stored on the device) ---------- */
function openStaffLogin() {
  $('sfPin').value = ''; $('sfErr').textContent = '';
  show('sStaffLogin', { mode: 'bar', t: 'Staff Login', s: 'State Tax Inspector · Senior / Junior Clerk' });
  $('sfUnit').value = ''; sfFill(0);
  api('getMeta').then(function (m) { S.meta = m; store('meta', JSON.stringify(m)); if (S.screen === 'sStaffLogin') sfFill(0, true); }).catch(function () {});
}
function sfFill(level, keep) {
  var m = S.meta; if (!m) return;
  var u0 = $('sfUnit').value, s0 = $('sfSto').value, n0 = $('sfName').value;
  if (level === 0) {
    $('sfUnit').innerHTML = '<option value="">-- Select Unit --</option>' + m.units.map(function (u) { return '<option>' + esc(u.name) + '</option>'; }).join('');
    if (keep) $('sfUnit').value = u0;
  }
  var u = m.units.find(function (x) { return x.name === $('sfUnit').value; });
  if (level <= 1) {
    $('sfSto').innerHTML = '<option value="">-- Select your STO --</option>' + (u ? u.stos.filter(function (s) { return (s.staff || []).length; }).map(function (s) {
      return '<option value="' + esc(s.name) + '">' + esc(s.name + (s.stoName ? ' · ' + s.stoName : '')) + '</option>'; }).join('') : '');
    if (keep || level === 0) $('sfSto').value = s0; if (!$('sfSto').value) $('sfSto').value = '';
  }
  var s = u && u.stos.find(function (x) { return x.name === $('sfSto').value; });
  $('sfName').innerHTML = '<option value="">-- Select your name --</option>' + (s ? s.staff.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name + ' · ' + dShort(x.desig)) + '</option>'; }).join('') : '');
  if (keep) $('sfName').value = n0; if (!$('sfName').value) $('sfName').value = '';
  $('sfHint').textContent = u && !u.stos.some(function (x) { return (x.staff || []).length; }) ? 'No staff has been added in this Unit yet. Your STO adds you in "My staff".' :
    s ? 'Names added by ' + s.name + ' in "My staff".' : '';
}
function loginStaff() {
  var u = $('sfUnit').value, s = $('sfSto').value, id = $('sfName').value, pin = $('sfPin').value.trim(), e = $('sfErr'); e.textContent = '';
  if (!u || !s) { e.textContent = 'Please select the Unit and your STO.'; return; }
  if (!id) { e.textContent = 'Please select your name.'; return; }
  if (!/^\d{4}$/.test(pin)) { e.textContent = 'Please enter your 4-digit PIN.'; return; }
  busy(true);
  api('getCases', u, s, pin, 'staff|' + id).then(function (d) {
    busy(false); $('sfPin').value = ''; $('sfName').value = '';
    S.role = 'sto'; S.unit = u; S.sto = s; S.pin = pin; S.staff = d.staffMe; S.by = d.staffMe.label; S.d = d; S.rep = null; S.stack = [];
    goHome();
  }).catch(function (x) { busy(false); e.textContent = x; });
}

/* ---------- STO home: team card ---------- */
function renderTeamCard() {
  var el = $('teamCard');
  if (S.staff || !S.d || !S.d.staff) { el.classList.add('hide'); return; }
  el.classList.remove('hide'); el.className = 'zcard';
  var st = staffList();
  if (!st.length) {
    el.innerHTML = '<h4>' + ic('users') + ' My staff &amp; case allocation</h4><p>Add your STI and clerks, give each a PIN and allocate cases. Each one logs in with own PIN and sees only the cases you give.</p>' +
      '<div class="zb2"><button class="btn" onclick="openStaff()">' + ic('plus') + ' Add my staff</button></div>';
    return;
  }
  var t = teamCounts(), n = S.d.cases.length || 1;
  var seg = st.map(function (x) { return '<i style="width:' + ((t.per[x.id] || 0) * 100 / n) + '%;background:' + colOf(x.id) + '"></i>'; }).join('') + '<i style="width:' + (t.me * 100 / n) + '%;background:#D8D2C2"></i>';
  el.innerHTML = '<h4>' + ic('users') + ' My staff &amp; case allocation</h4><p>' + st.length + ' staff · ' + S.d.cases.length + ' cases · ' + t.me + ' with you</p>' +
    (S.d.newMonth ? '<div class="znm" onclick="openNewMon()"><b>' + ic('calendar') + ' New month – decide ' + esc(S.d.monthLabel) + ' allocation</b><span>›</span></div>' : '') +
    '<div class="zbar">' + seg + '</div><div class="zlg">' + st.map(function (x) { return '<span style="--c:' + colOf(x.id) + '">' + esc(x.name) + ' ' + (t.per[x.id] || 0) + '</span>'; }).join('') + '<span style="--c:#D8D2C2">With me ' + t.me + '</span></div>' +
    '<div class="zb3"><button class="btn sec2" onclick="openStaff()">' + ic('users') + ' My staff</button><button class="btn" onclick="openAlloc(\'none\')">' + ic('list') + ' Allocate</button><button class="btn sec2" onclick="openWork(\'sto\')">' + ic('clock') + ' Work pending</button></div>';
}

/* ---------- My staff ---------- */
var STF = { edit: false, list: [], saved: [], nameEdit: false };
function openStaff() {
  busy(true);
  api('getStaff', S.unit, S.sto, S.pin).then(function (r) {
    busy(false); STF.saved = r.staff; STF.list = r.staff.map(function (x) { return Object.assign({}, x); }); STF.edit = !r.staff.length; STF.nameEdit = false; STF.err = '';
    if (r.stoName) S.by = r.stoName;
    show('sStaff', { mode: 'bar', t: 'My staff', s: S.unit + ' · ' + S.sto + ' · ' + S.by });
    renderStaff();
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function stfCases(id) { return (S.d.cases || []).filter(function (c) { return c.alloc === id; }).length; }
function renderStaff() {
  var h = '<div class="zsto">' + avH(S.by, 'STO', 1) + '<div class="x">' + (STF.nameEdit ?
      '<input id="stoNm" value="' + esc(S.by) + '" maxlength="60"><div class="zrow"><button class="btn sec2" onclick="STF.nameEdit=false;renderStaff()">Cancel</button><button class="btn" onclick="saveStoName()">Save name</button></div>' :
      '<b>' + esc(S.by) + ' ' + tagH('STO') + '</b><span>' + esc(S.sto) + ' · your name (shown to staff &amp; officers)</span>') + '</div>' +
    (STF.nameEdit ? '' : '<button class="zlnk" onclick="STF.nameEdit=true;renderStaff()">' + ic('edit') + ' Change name</button>') + '</div>';
  var t = teamCounts();
  if (!STF.edit) {
    h += '<div class="zlock"><span class="ib sm">' + ic('lock') + '</span><div><b>Staff list locked</b><span>Stays the same until you change it</span></div><button class="btn sec2" onclick="STF.edit=true;renderStaff()">' + ic('edit') + ' Edit</button></div>' +
      '<div class="ban"><b>' + S.d.cases.length + ' cases · ' + (S.d.cases.length - t.me) + ' allocated · ' + t.me + ' with you</b>Each case is handled by one person; their entries are saved in their name. You can still work on every case yourself.</div>' +
      STF.saved.map(function (x) {
        return '<div class="zstf" onclick="openAlloc(\'' + esc(x.id) + '\')">' + avH(x.name, x.desig) + '<div class="x"><b>' + esc(x.name) + ' ' + tagH(x.desig) + '</b><span>' + esc(x.desig) + ' · PIN ••••</span></div><div class="n"><b>' + (t.per[x.id] || 0) + '</b><span>cases ›</span></div></div>';
      }).join('') +
      '<div class="zrow" style="margin:14px 14px 0"><button class="btn" onclick="openAlloc(\'none\')">' + ic('list') + ' Allocate cases</button><button class="btn sec2" onclick="openWork(\'sto\')">' + ic('clock') + ' Work pending</button></div>' +
      '<div class="hint" style="margin:12px 16px">Staff log in from <b>Staff Login</b> on the opening screen: Unit → your STO series → their name → their PIN.</div>';
  } else {
    h += '<div class="ban" style="margin-top:10px"><b>' + (STF.saved.length ? 'Editing staff list' : 'Add your staff') + '</b>Add or remove your STIs and clerks and set each one\'s 4-digit PIN. Tap <b style="display:inline">Save &amp; lock</b> when done.</div>' +
      STF.list.map(function (x, i) {
        var n = x.id ? stfCases(x.id) : 0;
        return '<div class="zer"><div class="t">' + avH(x.name || '?', x.desig) + '<b>' + (x.id ? n + ' case' + (n === 1 ? '' : 's') : 'New') + '</b><a class="rm" onclick="stfRemove(' + i + ')">✕ Remove</a></div>' + stfFields('s' + i, x, i) + '</div>';
      }).join('') +
      '<div class="zadd"><h5>+ Add staff</h5>' + stfFields('n', { name: '', desig: '', pin: '' }) + '<button class="btn sec2" style="margin-top:10px" onclick="stfAdd()">Add</button></div>' +
      '<div id="stfErr" class="err" style="margin:10px 16px">' + esc(STF.err || '') + '</div>' +
      '<div class="savebar"><button class="btn sec2" onclick="stfCancel()">Cancel</button><button class="btn" onclick="saveStaffList()">' + ic('lock') + ' Save &amp; lock</button></div>';
  }
  $('sStaff').innerHTML = h;
}
function stfFields(p, x, i) {
  var on = i == null ? '' : ' oninput="stfSet(' + i + ',this)" onchange="stfSet(' + i + ',this)"';
  return '<div class="zg3"><div><label>Name</label><input id="' + p + 'N" data-k="name" value="' + esc(x.name) + '" placeholder="e.g. A. K. Joshi" maxlength="60"' + on + '></div>' +
    '<div><label>Designation</label><select id="' + p + 'D" data-k="desig"' + on + '><option value="">— Select —</option>' + DESIG_LIST.map(function (d) { return '<option' + (x.desig === d ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></div>' +
    '<div><label>PIN</label><input id="' + p + 'P" data-k="pin" value="' + esc(x.pin) + '" inputmode="numeric" maxlength="4" placeholder="4 digits"' + on + '></div></div>';
}
function stfSet(i, el) { STF.list[i][el.getAttribute('data-k')] = el.value; }
function stfAdd() {
  var x = { name: $('nN').value.trim(), desig: $('nD').value, pin: $('nP').value.trim() };
  STF.err = '';
  if (x.name.length < 3) STF.err = 'Please enter the name.';
  else if (!x.desig) STF.err = 'Please select the designation.';
  else if (!/^\d{4}$/.test(x.pin)) STF.err = 'PIN must be 4 digits.';
  if (!STF.err) STF.list.push(x);
  renderStaff();
}
function stfRemove(i) {
  var x = STF.list[i], n = x.id ? stfCases(x.id) : 0;
  if (n && !confirm('Remove ' + (x.name || 'this staff member') + '?\nHis / her ' + n + ' case' + (n === 1 ? '' : 's') + ' will come back to you (STO) when you Save & lock.')) return;
  STF.list.splice(i, 1); renderStaff();
}
function stfCancel() {
  if (!STF.saved.length) { goBack(); return; }
  STF.list = STF.saved.map(function (x) { return Object.assign({}, x); }); STF.edit = false; STF.err = ''; renderStaff();
}
function saveStaffList() {
  var e = '';
  STF.list.forEach(function (x, i) {
    if (e) return; var w = (x.name || 'Staff ' + (i + 1)) + ': ';
    if (String(x.name || '').trim().length < 3) e = 'Staff ' + (i + 1) + ': please enter the name.';
    else if (!x.desig) e = w + 'please select the designation.';
    else if (!/^\d{4}$/.test(String(x.pin || '').trim())) e = w + 'PIN must be 4 digits.';
  });
  if (!e && $('nN') && $('nN').value.trim()) e = 'You typed a new name under "Add staff" – tap Add first (or clear it).';
  if (e) { STF.err = e; renderStaff(); return; }
  busy(true);
  api('saveStaff', { unit: S.unit, sto: S.sto, pin: S.pin, staff: STF.list }).then(function (r) {
    STF.saved = r.staff; STF.list = r.staff.map(function (x) { return Object.assign({}, x); }); STF.edit = false; STF.err = '';
    return refreshCases();
  }).then(function () { busy(false); renderStaff(); toast('Staff list saved & locked ✓'); })
    .catch(function (x) { busy(false); STF.err = String(x); renderStaff(); });
}
function saveStoName() {
  var n = $('stoNm').value.replace(/\s+/g, ' ').trim();
  if (n.length < 3) { toast('Please enter your name.'); return; }
  busy(true);
  api('setStoName', S.unit, S.sto, S.pin, n).then(function (r) {
    busy(false); S.by = r.name; if (S.d) S.d.stoName = r.name; metaSetName(S.unit, S.sto, r.name); cachePut();
    STF.nameEdit = false; S.head.s = S.unit + ' · ' + S.sto + ' · ' + S.by; setHead(S.head); renderStaff(); toast('Name saved ✓');
  }).catch(function (e) { busy(false); toast(String(e)); });
}

/* ---------- Allocate cases ---------- */
var ALC = { tab: 'none', sel: {}, q: '', cat: 'all', sec: 'all', sort: 'amt', newIds: null };
function openAlloc(tab) {
  if (!staffList().length) { toast('Add your staff first.'); openStaff(); return; }
  ALC.tab = tab || 'none'; ALC.sel = {}; ALC.q = ''; ALC.cat = 'all'; ALC.sec = 'all';
  show('sAlloc', { mode: 'bar', t: 'Allocate cases', s: S.unit + ' · ' + S.sto + ' · ' + S.by });
  var secs = {}; S.d.cases.forEach(function (c) { if (c.section) secs[c.section] = 1; });
  $('sAlloc').innerHTML = '<div class="pills" id="alPills"></div><div id="alHead"></div>' +
    '<div class="zflt"><select onchange="ALC.cat=this.value;renderAlloc()"><option value="all">All categories</option>' + (S.meta.categories || []).map(function (c) { return '<option value="' + esc(c) + '">' + esc(CAT_SHORT[c] || c) + '</option>'; }).join('') + '<option value="">Not decided</option></select>' +
    '<select onchange="ALC.sec=this.value;renderAlloc()"><option value="all">All sections</option>' + Object.keys(secs).sort().map(function (s) { return '<option value="' + esc(s) + '">Sec ' + esc(s) + '</option>'; }).join('') + '</select>' +
    '<select onchange="ALC.sort=this.value;renderAlloc()"><option value="amt">Highest amount</option><option value="low">Lowest amount</option><option value="name">Name A–Z</option></select></div>' +
    '<div class="srch"><input type="search" placeholder="Search taxpayer, GSTIN or Demand ID" oninput="ALC.q=this.value;renderAlloc()"></div>' +
    '<div id="alSelAll" class="zsa"></div><div id="alList"></div><div style="height:150px"></div><div id="alBar" class="zasb hide"></div>';
  renderAlloc();
}
function alTabCases(tab) {
  var cs = S.d.cases;
  if (tab === 'none') return cs.filter(function (c) { return !c.alloc || !staffById(c.alloc); });
  if (tab === 'new') { var k = {}; (ALC.newIds || []).forEach(function (i) { k[i] = 1; }); return cs.filter(function (c) { return k[c.demandId]; }); }
  if (tab === 'all') return cs.slice();
  return cs.filter(function (c) { return c.alloc === tab; });
}
function alShown() {
  var q = ALC.q.trim().toLowerCase();
  var list = alTabCases(ALC.tab).filter(function (c) {
    if (ALC.cat !== 'all' && (c.cat || '') !== ALC.cat) return false;
    if (ALC.sec !== 'all' && String(c.section) !== ALC.sec) return false;
    return !q || (c.name + ' ' + c.gstin + ' ' + c.demandId).toLowerCase().indexOf(q) >= 0;
  });
  list.sort(ALC.sort === 'name' ? function (a, b) { return String(a.name).localeCompare(String(b.name)); } : ALC.sort === 'low' ? function (a, b) { return a.balance - b.balance; } : function (a, b) { return b.balance - a.balance; });
  return list;
}
function renderAlloc() {
  if (!$('alList')) return;
  var t = teamCounts(), st = staffList();
  if (ALC.tab !== 'none' && ALC.tab !== 'all' && ALC.tab !== 'new' && !staffById(ALC.tab)) ALC.tab = 'none';
  var P = function (k, l, n) { return '<button class="pill' + (ALC.tab === k ? ' on' : '') + '" onclick="ALC.tab=\'' + esc(k) + '\';ALC.sel={};renderAlloc()">' + esc(l) + ' ' + n + '</button>'; };
  $('alPills').innerHTML = P('none', 'Not allocated', t.me) + (ALC.newIds && ALC.newIds.length ? P('new', 'New this month', ALC.newIds.length) : '') +
    st.map(function (x) { return P(x.id, x.name, t.per[x.id] || 0); }).join('') + P('all', 'All', S.d.cases.length);
  var sx = staffById(ALC.tab);
  $('alHead').innerHTML = sx ? '<div class="zwho">' + avH(sx.name, sx.desig) + '<div><b>' + esc(sx.name) + ' · ' + esc(dShort(sx.desig)) + '</b><span>' + (t.per[sx.id] || 0) + ' cases · &#8377;' + short(alTabCases(sx.id).reduce(function (a, c) { return a + c.balance; }, 0)) + ' balance pending</span></div></div>' :
    (ALC.tab === 'none' || ALC.tab === 'new') && alShown().length ? '<div class="zqs"><div><b>Quick share</b><span>Share these cases equally by number of cases</span></div><button class="btn sec2" onclick="qsOpen()">' + ic('users') + ' Quick share</button></div>' : '';
  var list = alShown(), nSel = Object.keys(ALC.sel).length;
  $('alSelAll').innerHTML = list.length ? '<a onclick="alSelAll(1)">Select all ' + list.length + ' shown</a> · <a onclick="alSelAll(0)">Clear</a>' : '';
  $('alList').innerHTML = list.length ? list.slice(0, 400).map(function (c) {
    var on = !!ALC.sel[c.demandId], who = c.alloc && staffById(c.alloc);
    return '<div class="zal' + (on ? ' on' : '') + '" onclick="alTog(\'' + esc(c.demandId) + '\')"><span class="zchk' + (on ? ' on' : '') + '">' + (on ? '✓' : '') + '</span><div class="x"><b>' + esc(c.name) + '</b>' + idLine(c) +
      '<span class="zto' + (who ? '' : ' n') + '">' + (c.cat && c.cat !== 'Recoverable' ? esc(CAT_SHORT[c.cat] || c.cat) + ' · ' : !c.cat ? 'Category not decided · ' : '') + (who ? esc(who.name) + ' (' + esc(dShort(who.desig)) + ')' : 'With STO (not allocated)') + '</span></div><span class="amt">&#8377;' + short(c.balance) + '</span></div>';
  }).join('') + (list.length > 400 ? '<div class="hint" style="margin:10px 16px">Showing 400 of ' + list.length + ' – use the filters or search.</div>' : '') :
    '<div class="empty">' + (ALC.tab === 'none' ? 'All cases are allocated ✓' : 'No cases here.') + '</div>';
  alBar();
}
function alTog(id) { if (ALC.sel[id]) delete ALC.sel[id]; else ALC.sel[id] = 1; renderAlloc(); }
function alSelAll(on) { ALC.sel = {}; if (on) alShown().slice(0, 400).forEach(function (c) { ALC.sel[c.demandId] = 1; }); renderAlloc(); }
function alBar() {
  var ids = Object.keys(ALC.sel), b = $('alBar');
  if (!ids.length) { b.classList.add('hide'); return; }
  var amt = 0, anyAl = false; ids.forEach(function (i) { var c = caseById(i); if (c) { amt += c.balance; if (c.alloc) anyAl = true; } });
  var n = ids.length + ' case' + (ids.length === 1 ? '' : 's');
  b.classList.remove('hide');
  b.innerHTML = '<div class="cnt"><b>' + n + ' selected</b> · &#8377;' + short(amt) + '</div><div class="zrow">' +
    (anyAl ? '<button class="btn sec2" onclick="alTakeBack()">↩ Take back</button>' : '') +
    '<button class="btn" onclick="alPick()">' + (anyAl ? 'Move to… ›' : 'Allocate ' + n + ' to… ›') + '</button></div>';
}
function alPick() {
  var ids = Object.keys(ALC.sel), amt = 0; ids.forEach(function (i) { var c = caseById(i); if (c) amt += c.balance; });
  pickPerson('Allocate ' + ids.length + ' case' + (ids.length === 1 ? '' : 's') + ' (₹' + short(amt) + ') to', 'Each case goes to one person only', '', false, function (to) {
    var a = {}; ids.forEach(function (i) { a[i] = to; }); doAssign(a, to);
  });
}
function alTakeBack() {
  var ids = Object.keys(ALC.sel).filter(function (i) { var c = caseById(i); return c && c.alloc; });
  if (!confirm('Take back ' + ids.length + ' case' + (ids.length === 1 ? '' : 's') + ' to yourself (STO)?')) return;
  var a = {}; ids.forEach(function (i) { a[i] = ''; }); doAssign(a, '');
}
function doAssign(a, to) {
  var n = Object.keys(a).length; busy(true);
  api('allocate', { unit: S.unit, sto: S.sto, pin: S.pin, assign: a }).then(function () { return refreshCases(); }).then(function () {
    busy(false); ALC.sel = {}; var x = to && staffById(to);
    toast('✓ ' + n + ' case' + (n === 1 ? '' : 's') + (x ? ' allocated to ' + x.name : ' with you (STO)'));
    if (S.screen === 'sAlloc') renderAlloc(); else if (S.screen === 'sCase' && S.cur) openCase(S.cur.demandId, true);
  }).catch(function (e) { busy(false); toast(String(e)); });
}
/** Bottom sheet to choose a staff member. withSto: also "Keep with me (STO)". cb(staffId | '') */
function pickPerson(title, sub, cur, withSto, cb) {
  var t = teamCounts(), sel = cur || '';
  var ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'pickOv';
  var opt = function (id, name, desig, n) {
    return '<div class="zop' + (id === sel ? ' on' : '') + '" data-id="' + esc(id) + '" onclick="pickSel(this)"><span class="zrd"></span>' + avH(name, desig) + '<div class="x"><b>' + esc(name) + '</b><span>' + esc(desig === 'STO' ? 'STO (keep with me)' : desig) + '</span></div><div class="r"><b>' + n + '</b>cases now</div></div>'; };
  ov.innerHTML = '<div class="sheet"><div class="grab"></div><b class="zst">' + esc(title) + '</b><div class="zss">' + esc(sub) + '</div><div class="zops">' +
    (withSto ? opt('', S.by, 'STO', t.me) : '') + staffList().map(function (x) { return opt(x.id, x.name, x.desig, t.per[x.id] || 0); }).join('') + '</div>' +
    '<div class="two"><button class="btn sec2" onclick="pickClose()">Cancel</button><button class="btn" id="pickGo">Allocate</button></div></div>';
  ov.onclick = function (e) { if (e.target === ov) pickClose(); };
  document.body.appendChild(ov);
  var go = function () { var o = ov.querySelector('.zop.on'); $('pickGo').classList.toggle('dis', !o); $('pickGo').textContent = !o ? 'Select a person' : o.getAttribute('data-id') ? 'Allocate to ' + o.querySelector('b').textContent : 'Keep with me (STO)'; };
  pickSel.go = go; go();
  $('pickGo').onclick = function () { var o = ov.querySelector('.zop.on'); if (!o) return; var id = o.getAttribute('data-id'); if (id === (cur || '') && cur != null && withSto) { pickClose(); return; } pickClose(); cb(id); };
}
function pickSel(el) { [].forEach.call(document.querySelectorAll('#pickOv .zop'), function (x) { x.classList.toggle('on', x === el); }); pickSel.go(); }
function pickClose() { var o = $('pickOv'); if (o) o.remove(); }

/* Quick share – equally by number of cases (highest amount first, one by one) */
function qsCases() {
  var ids = Object.keys(ALC.sel), list = ids.length ? ids.map(caseById).filter(function (c) { return c && !c.alloc; }) : alShown().filter(function (c) { return !c.alloc; });
  return list.sort(function (a, b) { return b.balance - a.balance; });
}
function qsOpen() {
  var list = qsCases(); if (!list.length) { toast('No cases to share.'); return; }
  QS = { on: {} }; staffList().forEach(function (x) { QS.on[x.id] = 1; });
  var ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'pickOv'; ov.onclick = function (e) { if (e.target === ov) pickClose(); };
  document.body.appendChild(ov); qsRender();
}
var QS = { on: {} };
function qsRender() {
  var list = qsCases(), who = staffList().filter(function (x) { return QS.on[x.id]; }), k = who.length, n = list.length, t = teamCounts();
  var each = k ? Math.floor(n / k) : 0, extra = k ? n % k : 0;
  $('pickOv').innerHTML = '<div class="sheet"><div class="grab"></div><b class="zst">Quick share · ' + n + ' case' + (n === 1 ? '' : 's') + '</b><div class="zss">Shared equally by number of cases · tick who should get cases</div><div class="zops">' +
    staffList().map(function (x, i) {
      var j = who.indexOf(x), add = j < 0 ? 0 : each + (j < extra ? 1 : 0), now = t.per[x.id] || 0;
      return '<div class="zop' + (QS.on[x.id] ? ' on' : '') + '" onclick="QS.on[\'' + esc(x.id) + '\']=!QS.on[\'' + esc(x.id) + '\'];qsRender()"><span class="zchk' + (QS.on[x.id] ? ' on' : '') + '">' + (QS.on[x.id] ? '✓' : '') + '</span>' + avH(x.name, x.desig) + '<div class="x"><b>' + esc(x.name) + '</b><span>' + esc(x.desig) + '</span></div><div class="r"><b>' + (add ? '+' + add : '–') + '</b>' + now + (add ? ' → ' + (now + add) : '') + '</div></div>';
    }).join('') + '</div>' +
    '<div class="hint" style="margin-top:8px">' + (k ? n + ' ÷ ' + k + ' = ' + each + ' each' + (extra ? ', ' + extra + (extra === 1 ? ' extra goes' : ' extra go') + ' one by one from the top' : '') + '. Highest amount first, given in turn. You can still move any case afterwards.' : 'Tick at least one person.') + '</div>' +
    '<div class="two"><button class="btn sec2" onclick="pickClose()">Cancel</button><button class="btn' + (k ? '' : ' dis') + '" onclick="qsGo()">Share ' + n + ' case' + (n === 1 ? '' : 's') + '</button></div></div>';
}
function qsGo() {
  var list = qsCases(), who = staffList().filter(function (x) { return QS.on[x.id]; }); if (!who.length) return;
  var a = {}; list.forEach(function (c, i) { a[c.demandId] = who[i % who.length].id; });
  pickClose(); doAssign(a, '');
}

/* ---------- Case details: who has the case ---------- */
function renderHubAlloc(c, h) {
  var el = $('hubAlloc'), st = staffList(), who = c.alloc && (staffById(c.alloc) || { name: c.allocName, desig: '' });
  if (S.role !== 'sto' && !c.allocName) { el.classList.add('hide'); return; }
  if (S.role === 'sto' && !S.staff && !st.length) { el.classList.add('hide'); return; }
  el.className = 'zalc';
  var btn = S.role === 'sto' && !S.staff ? '<button class="zlnk" onclick="hubRealloc()">' + (who ? 'Change' : 'Allocate') + '</button>' : '';
  var hist = h && h.allocs && h.allocs.length ? '<div class="zah">' + h.allocs.slice(0, 4).map(function (a) {
    return '<div>' + esc(a.from) + ' → <b>' + esc(a.to) + '</b><i>' + esc(dmy(a.on.slice(0, 10)) + ' ' + a.on.slice(11)) + ' · by ' + esc(a.by) + '</i></div>'; }).join('') + '</div>' : '';
  el.innerHTML = '<div class="t">' + (who ? avH(who.name, who.desig) : avH(c.sto, 'STO')) + '<div class="x"><small>' + (S.staff ? 'Allocated to you' : 'Allocated to') + '</small><b>' +
    (who ? esc(who.name) + (who.desig ? ' · ' + esc(dShort(who.desig)) : '') : 'STO (not allocated)') + '</b><span>' + (S.staff ? 'by your STO · ' + esc(S.sto) : 'The STO can also make entries in this case') + '</span></div>' + btn + '</div>' + hist;
}
function hubRealloc() {
  var c = S.cur;
  pickPerson(c.name, 'Who should handle this case?', c.alloc || '', true, function (to) { var a = {}; a[c.demandId] = to; doAssign(a, to); });
}

/* ---------- New month: allocation decision ---------- */
var NM = { cont: 'keep', nw: 'share', share: {} };
function openNewMon() {
  if (!S.d || !S.d.newMonth) { goHome(); return; }
  S.nmSeen = true; NM = { cont: 'keep', nw: S.d.newMonth.nw ? 'share' : 'keep', share: {} }; staffList().forEach(function (x) { NM.share[x.id] = 1; });
  show('sNewMon', { mode: 'bar', t: S.unit + ' · ' + S.sto, s: S.by + ' · ' + S.d.monthLabel });
  renderNewMon();
}
function renderNewMon() {
  var m = S.d.newMonth, st = staffList(), who = st.filter(function (x) { return NM.share[x.id]; }), k = who.length;
  var each = k ? Math.floor(m.nw / k) : 0, ex = k ? m.nw % k : 0, split = who.map(function (x, j) { return each + (j < ex ? 1 : 0); }).join(' · ');
  var op = function (grp, v, t, s) { return '<div class="zop' + (NM[grp] === v ? ' on' : '') + '" onclick="NM.' + grp + '=\'' + v + '\';renderNewMon()"><span class="zrd"></span><div class="x"><b>' + t + '</b><span>' + s + '</span></div></div>'; };
  $('sNewMon').innerHTML = '<div class="ban" style="margin-top:12px"><b>New month: ' + esc(S.d.monthLabel) + ' list uploaded</b>Decide how your ' + S.d.cases.length + ' cases should be allocated this month.</div>' +
    '<div class="zcard"><h4>' + m.cont + ' case' + (m.cont === 1 ? '' : 's') + ' continue from ' + esc(m.prev) + '</h4><p>' + m.contAlloc + ' of them are with your staff</p>' +
    (m.contAlloc ? '<div class="zlg" style="margin-top:8px">' + st.map(function (x) { return '<span style="--c:' + colOf(x.id) + '">' + esc(x.name) + ' ' + (m.per[x.id] || 0) + '</span>'; }).join('') + '</div>' : '') +
    op('cont', 'keep', 'Keep ' + esc(m.prev) + ' allocation', 'Each case stays with the same person') + op('cont', 'change', 'Change allocation', 'Start from ' + esc(m.prev) + ' allocation and edit') + '</div>' +
    '<div class="zcard"><h4>' + m.nw + ' new case' + (m.nw === 1 ? '' : 's') + ' in ' + esc(S.d.monthLabel) + '</h4><p>' + (m.nw ? 'Not in last month\'s list · &#8377;' + short(m.nwAmt) : 'No new cases this month') + '</p>' +
    (m.nw ? op('nw', 'share', 'Quick share', k ? 'Equally by number: ' + split + ' between ' + k + ' staff' : 'Tick at least one person below') +
      (NM.nw === 'share' ? '<div class="zchips">' + st.map(function (x) { return '<span class="' + (NM.share[x.id] ? 'on' : '') + '" onclick="NM.share[\'' + esc(x.id) + '\']=!NM.share[\'' + esc(x.id) + '\'];renderNewMon()">' + (NM.share[x.id] ? '☑ ' : '☐ ') + esc(x.name) + '</span>'; }).join('') + '</div>' : '') +
      op('nw', 'self', 'Allocate myself', 'Open Allocate cases with the ' + m.nw + ' new cases') + op('nw', 'keep', 'Keep with me for now', 'Allocate later') : '') + '</div>' +
    '<div class="hint" style="margin:8px 16px 0">Cases closed / not in the ' + esc(S.d.monthLabel) + ' list are removed from staff automatically.</div>' +
    '<div class="zrow" style="margin:14px 14px 24px"><button class="btn sec2" onclick="goBack()">Later</button><button class="btn" onclick="confirmNewMon()">Confirm ' + esc(S.d.monthLabel) + ' allocation</button></div>';
}
function confirmNewMon() {
  var share = NM.nw === 'share' ? staffList().filter(function (x) { return NM.share[x.id]; }).map(function (x) { return x.id; }) : [];
  if (NM.nw === 'share' && S.d.newMonth.nw && !share.length) { toast('Tick at least one person for Quick share.'); return; }
  busy(true);
  api('confirmAllocMonth', { unit: S.unit, sto: S.sto, pin: S.pin, share: share }).then(function (r) {
    ALC.newIds = r.newIds; return refreshCases().then(function () { return r; });
  }).then(function (r) {
    busy(false); toast('✓ ' + S.d.monthLabel + ' allocation confirmed' + (r.shared ? ' · ' + r.shared + ' new cases shared' : ''));
    S.stack = [{ id: 'sStart', head: { mode: 'hero', t: 'Recovery – ' + S.meta.division, s: 'Choose how you want to open the app' } }];
    if (NM.nw === 'self' && r.newIds.length) { goHome(); openAlloc('new'); }
    else if (NM.cont === 'change') { goHome(); openAlloc('all'); }
    else goHome();
  }).catch(function (e) { busy(false); toast(String(e)); });
}

/* ---------- Work pending with staff (STO: own staff · Unit Head: own Unit) ---------- */
var WK = { d: null, sto: 'all', open: {}, mode: 'sto' };
function openWork(mode) {
  busy(true); WK.mode = mode; WK.open = {}; WK.sto = 'all';
  var p = mode === 'unit' ? api('getStaffWork', 'unit', S.ownUnit, '', S.pin) : api('getStaffWork', 'sto', S.unit, S.sto, S.pin);
  p.then(function (d) {
    busy(false); WK.d = d;
    show('sWork', { mode: 'bar', t: 'Work pending with staff', s: d.unit + (mode === 'sto' ? ' · ' + S.sto : ' · Unit Head') + ' · ' + d.monthLabel });
    renderWork();
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function wkCls(p) { return p <= 25 ? 'zok' : p <= 50 ? 'zmd' : 'zlo'; }
function renderWork() {
  var d = WK.d, groups = d.stos.filter(function (g) { return g.staff.length; }), none = d.stos.filter(function (g) { return !g.staff.length; });
  var h = '';
  if (WK.mode === 'unit' && groups.length > 1) h += '<div class="pills">' + ['all'].concat(groups.map(function (g) { return g.sto; })).map(function (k) {
    return '<button class="pill' + (WK.sto === k ? ' on' : '') + '" onclick="WK.sto=\'' + esc(k) + '\';renderWork()">' + (k === 'all' ? 'All STOs' : esc(k)) + '</button>'; }).join('') + '</div>';
  if (!groups.length) h += '<div class="empty">' + (WK.mode === 'sto' ? 'No staff added yet. Add them in My staff.' : 'No STO of this Unit has added staff yet.') + '</div>';
  groups.filter(function (g) { return WK.sto === 'all' || g.sto === WK.sto; }).forEach(function (g) {
    var A = 0, P = 0; g.staff.forEach(function (s) { A += s.allocated; P += s.pending; });
    h += '<div class="zwg"><div class="zwh"><b>' + esc(g.sto) + (g.stoName ? ' · ' + esc(g.stoName) : '') + '</b><span>' + g.withSto + ' case' + (g.withSto === 1 ? '' : 's') + ' with STO (not allocated)</span></div>' +
      '<div class="zwt"><table><tr><th>Staff</th><th>Alloc.</th><th>Pend.</th><th>%</th><th>Set-off</th><th>Action</th><th>Cat.</th></tr>' +
      g.staff.map(function (s) {
        var k = g.sto + '|' + s.id, op = WK.open[k];
        return '<tr class="zr' + (op ? ' zopn' : '') + '" onclick="WK.open[\'' + esc(k) + '\']=!WK.open[\'' + esc(k) + '\'];renderWork()"><td>' + esc(s.name) + ' ' + tagH(s.desig) + ' <span class="zarr">' + (op ? '▴' : '▾') + '</span></td><td>' + s.allocated + '</td><td>' + s.pending + '</td><td><span class="zp ' + wkCls(s.pct) + '">' + (s.allocated ? s.pct + '%' : '–') + '</span></td><td>' + (s.so || 0) + '</td><td>' + (s.actCounts ? s.act : '–') + '</td><td>' + s.cat + '</td></tr>';
      }).join('') +
      '<tr class="tot"><td>' + esc(g.sto) + ' staff</td><td>' + A + '</td><td>' + P + '</td><td><span class="zp ' + wkCls(A ? P * 100 / A : 0) + '">' + (A ? Math.round(P * 100 / A) + '%' : '–') + '</span></td><td colspan="3"></td></tr></table></div>' +
      g.staff.filter(function (s) { return WK.open[g.sto + '|' + s.id]; }).map(function (s) {
        return '<div class="zpl"><div class="zplh">' + avH(s.name, s.desig) + '<b>' + esc(s.name) + ' · ' + s.pending + ' pending of ' + s.allocated + '</b><a onclick="WK.open[\'' + esc(g.sto + '|' + s.id) + '\']=false;renderWork()">✕</a></div>' +
          (s.list.length ? s.list.map(function (c) {
            var can = WK.mode === 'sto' && caseById(c.id);
            return '<div class="zpc"' + (can ? ' onclick="openCase(\'' + esc(c.id) + '\')"' : '') + '><div><b>' + esc(c.n) + '</b><small>' + esc(c.id) + ' · Bal &#8377;' + short(c.b) + '</small></div><div class="zw">' +
              (c.w.indexOf('S') >= 0 ? '<span>Set-off</span>' : '') + (c.w.indexOf('A') >= 0 ? '<span>Action</span>' : '') + (c.w.indexOf('C') >= 0 ? '<span>Category</span>' : '') + '</div></div>'; }).join('') : '<div class="hint">Nothing pending ✓</div>') + '</div>';
      }).join('') + '</div>';
  });
  if (WK.mode === 'unit' && none.length && groups.length) h += '<div class="hint" style="margin:10px 16px 0">No staff added by: ' + none.map(function (g) { return esc(g.sto); }).join(', ') + '</div>';
  h += '<div class="zlegend"><b>Pending</b> = an allocated case with any of: set-off possible but open more than 3 days (no reason given) · no action this month (STI only – clerks show –) · category not confirmed' + (d.locked ? ' (categories are final this month)' : '') + '.<br>Tap a name to see the pending cases. No ranking – staff are listed STO-wise.' +
    '<br><span class="zp zok">≤ 25%</span> <span class="zp zmd">≤ 50%</span> <span class="zp zlo">above 50%</span></div>';
  $('sWork').innerHTML = h;
}

/* =====================================================================
   COMPARISON (v2.36) – Monitoring Officers / Admin only
   Dashboard → small "Comparison ›" → details (real time)
   → only if wanted: "Image for WhatsApp" (drawn on a canvas, 1080 px wide)
   ===================================================================== */
var CMP = { rep: null, act: null, scope: 'div', all: false, img: null };
var CMP_DAYS = 6;                                        // "no update in the last 6 days"
function isOff() { return ['unit', 'jc', 'dc', 'admin'].indexOf(S.role) >= 0 && !!S.pin; }
function offLabel() { return { unit: 'Unit Head', jc: 'JC', dc: 'DC', admin: 'Admin' }[S.role] || ''; }
function cmpRowHtml() {
  return isOff() ? '<div class="cmpRow"><span class="cmpWho">' + ic('check') + ' ' + esc(offLabel()) + ' login</span><span style="display:flex;gap:6px"><button class="cmpBtn" onclick="openSoRep()">Set-off report &#8250;</button><button class="cmpBtn" onclick="openCmp()">Comparison &#8250;</button></span></div>' : '';
}
function openCmp() {
  if (!isOff()) return;
  busy(true);
  Promise.all([api('getReport', ''), api('getActivity', S.role, S.role === 'unit' ? (S.ownUnit || '') : '', S.pin)]).then(function (x) {
    busy(false); CMP.rep = x[0]; CMP.act = x[1]; CMP.all = false;
    CMP.scope = S.role === 'unit' ? S.ownUnit : (CMP.scope && CMP.scope !== 'div' && unitsOf(CMP.rep.rows).indexOf(CMP.scope) >= 0 ? CMP.scope : 'div');
    show('sCmp', { mode: 'bar', t: 'Comparison', s: (CMP.rep.division || '') + ' · ' + CMP.rep.monthLabel + ' · real time' });
    renderCmp();
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function cmpSet(sc) { CMP.scope = sc; CMP.all = false; renderCmp(); }

/* ---------- figures (same as the Dashboard: Recoverable cases, Active + Cancelled) ---------- */
var CMP_K = { rec: 'Recovery', so: 'Set-off', act: 'Actions' };
function cmpPick() { var p = null; try { p = JSON.parse(recall('cmpPick') || 'null'); } catch (e) {} return p && (p.rec || p.so || p.act) ? p : { rec: true, so: true, act: true }; }
function cmpData(pk) {
  pk = pk || { rec: true, so: true, act: true };
  var rep = CMP.rep, act = CMP.act, div = CMP.scope === 'div', tp = rep.targetPct;
  var items = div
    ? unitsOf(rep.rows).map(function (u) { var g = totals(rep.rows, u, 'all'); g.lab = shortU(u); g.full = u; return g; })
    : rep.rows.filter(function (r) { return r.unit === CMP.scope; }).map(function (r) { var g = pick(r, 'all'); g.lab = r.sto; g.full = r.sto; g.sto = r.sto; return g; });
  items = items.filter(function (g) { return g.cases > 0; });
  items.forEach(function (g) { g.chk = g.cases - g.notChecked; g.tg = g.pending * tp / 100; g.pct = g.tg ? g.recovered * 100 / g.tg : 0; });
  var has = {}; rep.rows.forEach(function (r) { if (pick(r, 'all').cases > 0 || r.total > 0) has[r.unit + '|' + r.sto] = 1; });
  var names = rep.names || {}, today = act.today;
  var days = function (iso) { return iso ? Math.round((new Date(today + 'T12:00:00') - new Date(iso + 'T12:00:00')) / 864e5) : null; };
  var A = act.rows.filter(function (a) { return has[a.unit + '|' + a.sto] && (div || a.unit === CMP.scope); }).map(function (a) {
    var k = a.k || { rec: {}, act: {}, so: {} }, ks = ['rec', 'so', 'act'].filter(function (x) { return pk[x]; });
    var all = ks.length === 3, last = all ? a.last : ks.reduce(function (m, x) { return k[x].last && k[x].last > m ? k[x].last : m; }, '');
    var wkN = all ? a.wk : ks.reduce(function (s0, x) { return s0 + (k[x].wkN || 0); }, 0), mon = all ? a.mon : ks.reduce(function (s0, x) { return s0 + (k[x].mon || 0); }, 0);
    return { unit: a.unit, sto: a.sto, name: a.name || names[a.unit + '|' + a.sto] || '', d: days(last), wk: wkN, wkRec: a.wkRec, mon: mon, k: k, so: a.so };
  });
  var soLate = function (a) { return pk.so && a.so && a.so.open3 > 0; };
  var att = A.filter(function (a) { return a.d == null || a.d >= CMP_DAYS || soLate(a); }).map(function (a) {
      a.val = soLate(a) ? '₹' + kShort(a.so.open3) + ' open · ' + a.so.days + 'd' : a.d == null ? 'no entry' : a.d + ' d'; return a; })
    .sort(function (a, b) { return (soLate(b) ? 1e5 + b.so.open3 / 1e9 : b.d == null ? 9999 : b.d) - (soLate(a) ? 1e5 + a.so.open3 / 1e9 : a.d == null ? 9999 : a.d); });
  var score = function (a) { return (pk.rec ? a.k.rec.wkN || 0 : 0) + (pk.act ? a.k.act.wkN || 0 : 0) + (pk.so ? a.k.so.wkN || 0 : 0); };
  var top = A.filter(function (a) { return score(a) > 0; }).sort(function (a, b) { return score(b) - score(a) || (b.k.rec.wk || 0) - (a.k.rec.wk || 0); }).slice(0, div ? 4 : 3)
    .map(function (a) { var v = []; if (pk.rec && a.k.rec.wk) v.push('₹' + kShort(a.k.rec.wk) + ' rec'); if (pk.so && a.k.so.wk) v.push('₹' + kShort(a.k.so.wk) + ' set off'); if (pk.act && a.k.act.wkN) v.push(a.k.act.wkN + ' action' + (a.k.act.wkN > 1 ? 's' : ''));
      if (!v.length) v.push(score(a) + ' entr' + (score(a) === 1 ? 'y' : 'ies')); a.tval = v.join(' · '); return a; });
  var idle;
  if (div) { var mu = {}; A.forEach(function (a) { mu[a.unit] = (mu[a.unit] || 0) + a.mon; }); idle = Object.keys(mu).filter(function (u) { return !mu[u]; }); }
  else idle = A.filter(function (a) { return !a.mon; }).map(function (a) { return a.sto + (a.name ? ' (' + a.name + ')' : ''); });
  // ledger set-off: % set off of what was possible this month
  var soG = {};
  act.rows.forEach(function (a) { if (!a.so || !(div || a.unit === CMP.scope)) return; var key = div ? a.unit : a.sto, x = soG[key] = soG[key] || { possible: 0, done: 0, lost: 0 };
    x.possible += a.so.possible; x.done += a.so.done; x.lost += a.so.lost; });
  var so = items.map(function (g) { var x = soG[div ? g.full : g.sto] || { possible: 0, done: 0, lost: 0 }, p = x.possible ? x.done / x.possible : 0;
      return { k: g.lab, v: p, top: x.possible ? Math.round(p * 100) + '%' : '–', sub: x.possible ? kShort(x.done) + ' of ' + kShort(x.possible) : 'none possible', red: x.lost ? 'lost ' + kShort(x.lost) : '', has: x.possible > 0 }; })
    .sort(function (a, b) { return (b.has - a.has) || b.v - a.v; });
  return {
    div: div, title: div ? (rep.division || 'Division') : CMP.scope,
    rec: items.slice().sort(function (a, b) { return b.recovered - a.recovered || b.pct - a.pct; }).map(function (g) { return { k: g.lab, v: g.recovered, top: '₹' + kShort(g.recovered), sub: g.pct.toFixed(1) + '%' }; }),
    led: items.slice().sort(function (a, b) { return (b.chk / b.cases) - (a.chk / a.cases); }).map(function (g) { return { k: g.lab, v: g.chk / g.cases, top: Math.round(g.chk * 100 / g.cases) + '%', sub: g.chk + ' / ' + g.cases }; }),
    act: items.slice().sort(function (a, b) { return b.actions - a.actions; }).map(function (g) { return { k: g.lab, v: g.actions, top: String(g.actions), sub: (g.actions / g.cases).toFixed(1) + ' / case' }; }),
    so: so, att: att, top: top, idle: idle, pk: pk,
    name: ['rec', 'so', 'act'].filter(function (x) { return pk[x]; }).length === 3 ? 'Weekly position' : ['rec', 'so', 'act'].filter(function (x) { return pk[x]; }).map(function (x) { return CMP_K[x]; }).join(' & ')
  };
}
function kShort(n) { n = Number(n) || 0; if (n >= 1e7) return (n / 1e7).toFixed(2) + ' Cr'; if (n >= 1e5) return (n / 1e5).toFixed(2) + ' L'; if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k'; return String(Math.round(n)); }
function attDays(a) { return a.d == null ? 'no entry' : a.d + ' d'; }
function topVal(a) { return a.tval || (a.wk + ' entr' + (a.wk === 1 ? 'y' : 'ies') + (a.wkRec ? ' · ₹' + kShort(a.wkRec) : '')); }
function idleLine(c) {
  if (!c.idle.length) return '';
  var w = ['rec', 'so', 'act'].filter(function (x) { return c.pk[x]; }).map(function (x) { return { rec: 'recovery', so: 'set-off', act: 'action' }[x]; });
  return (c.div ? c.idle.join(' and ') : c.idle.join(', ')) + ': no ' + (w.length > 1 ? w.slice(0, -1).join(', ') + ' or ' + w[w.length - 1] : w[0]) + ' entered this month. Please start today.';
}

/* ---------- screen ---------- */
function cmpBarsHtml(t, sub, items) {
  var mx = Math.max.apply(null, items.map(function (x) { return x.v; }).concat([1e-9]));
  return '<div class="cbc"><h5>' + t + ' <span>· ' + sub + '</span></h5><div class="cbars">' + items.map(function (x, i) {
    return '<div class="cb' + (i === 0 && x.v > 0 ? ' g' : '') + '"><em>' + esc(x.top) + '</em><i style="height:' + Math.max(x.v / mx * 78, 2) + '%"></i></div>'; }).join('') +
    '</div><div class="cbl">' + items.map(function (x) { return '<div>' + esc(x.k) + '<small>' + esc(x.sub) + '</small>' + (x.red ? '<small style="color:#C33441">' + esc(x.red) + '</small>' : '') + '</div>'; }).join('') + '</div></div>';
}
function renderCmp() {
  var c = cmpData(), rep = CMP.rep, h = '';
  if (S.role !== 'unit') h += '<div class="cseg">' + ['div'].concat(unitsOf(rep.rows)).map(function (u) {
    return '<button class="' + (CMP.scope === u ? 'on' : '') + '" onclick="cmpSet(\'' + esc(u) + '\')">' + (u === 'div' ? 'Division' : esc(shortU(u))) + '</button>'; }).join('') + '</div>';
  h += '<div class="crow"><span>' + esc(c.title) + ' · as on ' + esc(CMP.act.asOn) + '</span><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="cmpBtn" onclick="openSoRep()">Set-off report</button><button class="cmpBtn" onclick="cmpPicker()">Image for WhatsApp</button></span></div>';
  if (!c.rec.length) h += '<div class="empty">No Recoverable cases.</div>';
  else h += '<div class="csec">' + (c.div ? 'Unit-wise' : 'STO-wise') + ' comparison <span>gold = highest</span></div>' +
    cmpBarsHtml('Recovery made', '% of target below', c.rec) +
    cmpBarsHtml('Ledger set-off', '% set off of possible' + (CMP.act.soUpload ? ' · BOWeb ' + CMP.act.soUpload.slice(0, 5) : ''), c.so) +
    cmpBarsHtml('Actions taken', 'per case below', c.act);
  var shown = CMP.all ? c.att : c.att.slice(0, 6);
  h += '<div class="catt"><div class="h">' + ic('alert') + ' Needs attention (' + c.att.length + ')<small style="display:block;font-weight:400;font-size:11px">No update in ' + CMP_DAYS + ' days, or set-off open more than 3 days</small></div>' +
    (c.att.length ? shown.map(function (a) { return '<div class="x"><b>' + (c.div ? esc(shortU(a.unit)) + ' · ' : '') + esc(a.sto) + (a.name ? ' · ' + esc(a.name) : '') + '</b><span>' + esc(a.val) + '</span></div>'; }).join('') +
      (c.att.length > shown.length ? '<div class="x more" onclick="CMP.all=true;renderCmp()">+ ' + (c.att.length - shown.length) + ' more · tap to see all</div>' : '') :
      '<div class="x ok">All STOs made an entry in the last ' + CMP_DAYS + ' days ✓</div>') + '</div>';
  if (c.top.length) h += '<div class="cgood"><div class="h">★ Most active this week</div>' + c.top.map(function (a) {
    return '<div class="x"><b>' + (c.div ? esc(shortU(a.unit)) + ' · ' : '') + esc(a.sto) + (a.name ? ' · ' + esc(a.name) : '') + '</b><span>' + esc(topVal(a)) + '</span></div>'; }).join('') + '</div>';
  if (c.idle.length) h += '<div class="ctip">' + esc(idleLine(c)) + '</div>';
  h += '<p class="hint" style="margin:12px 16px 20px;text-align:center">Entries by STOs and their staff are counted. Admin entries are not counted.</p>';
  $('sCmp').innerHTML = h;
}


/* ================= SET-OFF REPORT (Monitoring Officers / Admin) ================= */
var SR = { d: null, unit: 'all' };
function openSoRep() {
  if (!isOff()) return;
  busy(true);
  api('getSetoffReport', S.role, S.role === 'unit' ? (S.ownUnit || '') : '', S.pin).then(function (d) {
    busy(false); SR.d = d; if (S.role === 'unit') SR.unit = 'all';
    show('sSoRep', { mode: 'bar', t: 'Set-off report', s: (d.scopeUnit || (S.meta && S.meta.division) || 'Division') + ' · ' + d.monthLabel + ' · real time' });
    renderSoRep();
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function srDays() { var d = SR.d.days, i = d.findIndex(function (x) { return x.open || x.nw || x.done || x.why || x.lost || x.adj || x.close; }); return i < 0 ? d.slice(-1) : d.slice(i); }
function srF(list) { return SR.unit === 'all' ? list : list.filter(function (x) { return x.unit === SR.unit; }); }
function srTot() {
  var d = SR.d; if (SR.unit === 'all') { var t = d.sum; return { possible: Math.max(0, t.opening + t.nw - (t.adj || 0)), done: t.done, why: t.why, lost: t.lost, open: t.closing }; }
  var u = d.units.find(function (x) { return x.unit === SR.unit; }) || {}; return { possible: u.possible || 0, done: u.done || 0, why: u.why || 0, lost: u.lost || 0, open: u.open || 0 };
}
function srChart(days) {
  var W = 640, H = 180, L = 44, B = 24, T = 10, n = Math.max(days.length, 1), cw = (W - L - 8) / n;
  var mx = Math.max.apply(null, days.map(function (x) { return Math.max(x.close, x.done, x.lost); }).concat([1]));
  var y = function (v) { return T + (H - T - B) * (1 - v / mx); }, h = '';
  for (var k = 0; k <= 3; k++) { var v = mx * k / 3, yy = y(v).toFixed(1); h += '<line x1="' + L + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" stroke="#ECE6D6"/><text x="' + (L - 4) + '" y="' + (Number(yy) + 3) + '" text-anchor="end" font-size="9" fill="#5E6580">' + (k ? short(v) : '0') + '</text>'; }
  days.forEach(function (x, i) {
    var x0 = L + 4 + i * cw, bw = Math.max(cw * 0.42, 2), sw = Math.max(cw * 0.2, 1.5);
    h += '<rect x="' + x0.toFixed(1) + '" y="' + y(x.close).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (H - B - y(x.close)).toFixed(1) + '" rx="2" fill="#9FB0DD"/>';
    if (x.done) h += '<rect x="' + (x0 + bw + 1).toFixed(1) + '" y="' + y(x.done).toFixed(1) + '" width="' + sw.toFixed(1) + '" height="' + (H - B - y(x.done)).toFixed(1) + '" rx="1.5" fill="#1E8A4C"/>';
    if (x.lost) h += '<rect x="' + (x0 + bw + sw + 2).toFixed(1) + '" y="' + y(x.lost).toFixed(1) + '" width="' + sw.toFixed(1) + '" height="' + (H - B - y(x.lost)).toFixed(1) + '" rx="1.5" fill="#C33441"/>';
    if (n <= 16 || i % 2 === 0) h += '<text x="' + (x0 + cw * 0.35).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="9" fill="#5E6580">' + x.date.slice(8, 10) + '</text>';
  });
  return '<div class="srchart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Day by day: available for set-off, set off and lost">' + h + '</svg>' +
    '<div class="lg"><span><i style="background:#9FB0DD"></i>Open for set-off (closing)</span><span><i style="background:#1E8A4C"></i>Set off that day</span><span><i style="background:#C33441"></i>Lost that day</span></div></div>';
}
function renderSoRep() {
  var d = SR.d, t = srTot(), h = '', unitsL = d.units.map(function (u) { return u.unit; });
  if (!d.scopeUnit && unitsL.length > 1) h += '<div class="cseg">' + ['all'].concat(unitsL).map(function (u) { return '<button class="' + (SR.unit === u ? 'on' : '') + '" onclick="SR.unit=\'' + esc(u) + '\';renderSoRep()">' + (u === 'all' ? 'Division' : esc(shortU(u))) + '</button>'; }).join('') + '</div>';
  h += '<div class="crow"><span>As on ' + esc(d.asOn) + (d.lastUpload ? ' · last BOWeb upload ' + esc(d.lastUpload) : ' · no BOWeb upload yet') + '</span><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="cmpBtn" onclick="soRepPdf()">PDF</button><button class="cmpBtn" onclick="soRepXlsx()">Excel</button><button class="cmpBtn" onclick="soRepImage()">Image for WhatsApp</button></span></div>';
  var pc = t.possible ? Math.round(t.done * 100 / t.possible) : 0, op = srF(d.open), o3 = op.filter(function (x) { return x.days > 3; }), lost = srF(d.lost);
  h += '<div class="srt"><div><span>Became possible</span><b>&#8377;' + short(t.possible) + '</b><small>' + esc(d.monthLabel) + '</small></div>' +
    '<div class="g"><span>Set off</span><b>&#8377;' + short(t.done) + '</b><small>' + pc + '%' + (SR.unit === 'all' && d.entries ? ' · ' + d.confirmed + ' of ' + d.entries + ' entries confirmed by BOWeb' : '') + '</small></div>' +
    '<div class="a"><span>Reason given</span><b>&#8377;' + short(t.why) + '</b><small>' + srF(d.why).length + ' GSTINs</small></div>' +
    '<div class="r"><span>Lost</span><b>&#8377;' + short(t.lost) + '</b><small>' + lost.length + ' GSTINs · ledger used, demand not reduced, no reason</small></div>' +
    '<div class="r"><span>Still open</span><b>&#8377;' + short(t.open) + '</b><small>' + op.length + ' GSTINs · ' + o3.length + ' over 3 days</small></div></div>';
  if (SR.unit === 'all') {
    h += '<div class="csec">Day by day <span>Opening + New − Set off − Reason − Lost − Revised = Closing</span></div>' + srChart(d.days) +
      '<div class="srw"><table class="srtb"><tr><th>Date</th><th>Opening</th><th>+ New</th><th>− Set off</th><th>− Reason</th><th>− Lost</th><th>− Revised</th><th>Closing</th></tr>' +
      srDays().slice().reverse().map(function (x) { return '<tr><td>' + dmy(x.date).slice(0, 5) + '</td><td>' + short(x.open) + '</td><td>' + (x.nw ? short(x.nw) : '–') + '</td><td class="g">' + (x.done ? short(x.done) : '–') + '</td><td>' + (x.why ? short(x.why) : '–') + '</td><td class="r">' + (x.lost ? short(x.lost) : '–') + '</td><td>' + (x.adj ? short(x.adj) : '–') + '</td><td><b>' + short(x.close) + '</b></td></tr>'; }).join('') +
      '<tr class="t"><td>' + esc(d.monthLabel) + '</td><td>' + short(d.sum.opening) + '</td><td>' + short(d.sum.nw) + '</td><td>' + short(d.sum.done) + '</td><td>' + short(d.sum.why) + '</td><td>' + short(d.sum.lost) + '</td><td>' + short(d.sum.adj || 0) + '</td><td>' + short(d.sum.closing) + '</td></tr></table></div>';
  }
  var tbl = function (rows, first) {
    return '<div class="srw"><table class="srtb"><tr><th class="l">' + first + '</th><th>Possible</th><th>Set off</th><th>%</th><th>Reason</th><th>Lost</th><th>Open</th></tr>' + rows.map(function (x) {
      return '<tr><td class="l">' + (x.sto ? esc(x.sto + (x.name ? ' · ' + x.name : '')) + (SR.unit === 'all' && !d.scopeUnit ? '<small>' + esc(shortU(x.unit)) + '</small>' : '') : esc(x.unit)) + '</td><td>' + short(x.possible) + '</td><td class="g">' + short(x.done) + '</td><td>' + (x.possible ? Math.round(x.done * 100 / x.possible) + '%' : '–') + '</td><td>' + short(x.why) + '</td><td class="r">' + short(x.lost) + '</td><td>' + short(x.open) + '</td></tr>'; }).join('') + '</table></div>';
  };
  if (SR.unit === 'all' && !d.scopeUnit) h += '<div class="csec">Unit-wise</div>' + tbl(d.units, 'Unit');
  h += '<div class="csec">STO-wise</div>' + tbl(srF(d.stos).slice().sort(function (a, b) { return a.unit === b.unit ? (a.sto > b.sto ? 1 : -1) : a.unit > b.unit ? 1 : -1; }), 'STO');
  var why = srF(d.why), rs = {}; why.forEach(function (x) { var r = rs[x.reason] = rs[x.reason] || { n: 0, a: 0 }; r.n++; r.a += x.amount; });
  h += '<div class="csec">Reasons given</div>' + (why.length ? '<div class="srw"><table class="srtb"><tr><th class="l">Reason</th><th>GSTINs</th><th>Amount</th></tr>' + Object.keys(rs).sort(function (a, b) { return rs[b].a - rs[a].a; }).map(function (k) { return '<tr><td class="l">' + esc(k) + '</td><td>' + rs[k].n + '</td><td>' + short(rs[k].a) + '</td></tr>'; }).join('') + '</table></div>' : '<div class="hint" style="padding:0 16px">No reasons given this month.</div>');
  var list = function (title, rows, cols) {
    return '<div class="csec">' + title + ' <span>' + rows.length + '</span></div>' + (rows.length ? '<div class="srw"><table class="srtb"><tr>' + cols.map(function (c) { return '<th' + (c[2] ? ' class="l"' : '') + '>' + c[0] + '</th>'; }).join('') + '</tr>' +
      rows.slice(0, 200).map(function (x) { return '<tr>' + cols.map(function (c) { return '<td' + (c[2] ? ' class="l"' : '') + '>' + c[1](x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>' : '<div class="hint" style="padding:0 16px">None.</div>');
  };
  h += list('Still open', op, [['Taxpayer', function (x) { return esc(x.name) + '<small>' + esc(x.gstin) + '</small>'; }, 1], ['STO', function (x) { return esc(shortU(x.unit)) + ' · ' + esc(x.sto); }, 1], ['Amount', function (x) { return short(x.amount); }], ['Days', function (x) { return x.days > 3 ? '<b class="r">' + x.days + '</b>' : x.days; }]]);
  h += list('Lost', lost, [['Taxpayer', function (x) { return esc(x.name) + '<small>' + esc(x.gstin) + '</small>'; }, 1], ['STO', function (x) { return esc(shortU(x.unit)) + ' · ' + esc(x.sto); }, 1], ['Amount', function (x) { return short(x.amount); }], ['How', function (x) { return esc(x.how) + '<small>' + dmy(x.on) + '</small>'; }, 1]]);
  h += list('Corrections of set-off entries', srF(d.corrections), [['Date', function (x) { return esc(x.on).slice(0, 5); }, 1], ['Unit · STO', function (x) { return esc(shortU(x.unit)) + ' · ' + esc(x.sto); }, 1], ['What changed', function (x) { return esc(x.change) + ': <s>' + esc(x.old) + '</s> → ' + esc(x.nw) + '<small>' + esc(x.demandId) + ' · ' + esc(x.name) + '</small>'; }, 1], ['By · reason', function (x) { return esc(x.by) + '<small>' + esc(x.reason) + '</small>'; }, 1]]);
  h += '<p class="hint" style="margin:12px 16px 24px;text-align:center">Set off = any recovery entered on those demands after the balance was seen. Lost = "Ledger already used" given by the STO, or a later upload shows the balance gone with no recovery entered.</p>';
  $('sSoRep').innerHTML = h;
}
function soRepRows() {
  var d = SR.d, t = srTot();
  return {
    sum: [['Set-off report', (d.scopeUnit || (S.meta && S.meta.division) || 'Division') + (SR.unit !== 'all' ? ' · ' + SR.unit : '')], ['Month', d.monthLabel], ['As on', d.asOn], ['Last BOWeb upload', d.lastUpload || '–'], [],
      ['Became possible (Rs)', t.possible], ['Set off (Rs)', t.done], ['Reason given (Rs)', t.why], ['Lost (Rs) – ledger used, demand not reduced, no reason', t.lost], ['Revised (Rs) – demand paid / reduced or figure re-worked', SR.unit === 'all' ? (d.sum.adj || 0) : 0], ['Still open (Rs)', t.open], ['Set-off entries this month', d.entries], ['Confirmed by BOWeb', d.confirmed]],
    days: [['Date', 'Opening', 'New', 'Set off', 'Reason given', 'Lost', 'Revised', 'Closing']].concat(srDays().map(function (x) { return [dmy(x.date), x.open, x.nw, x.done, x.why, x.lost, x.adj || 0, x.close]; })),
    units: [['Unit', 'Possible', 'Set off', 'Reason given', 'Lost', 'Open']].concat(d.units.map(function (x) { return [x.unit, x.possible, x.done, x.why, x.lost, x.open]; })),
    stos: [['Unit', 'STO', 'Name', 'Possible', 'Set off', 'Reason given', 'Lost', 'Open']].concat(srF(d.stos).map(function (x) { return [x.unit, x.sto, x.name, x.possible, x.done, x.why, x.lost, x.open]; })),
    why: [['Unit', 'STO', 'GSTIN', 'Taxpayer', 'Reason', 'Remark', 'By', 'On', 'Amount']].concat(srF(d.why).map(function (x) { return [x.unit, x.sto, x.gstin, x.name, x.reason, x.remark, x.by, dmy(x.on), x.amount]; })),
    lost: [['Unit', 'STO', 'GSTIN', 'Taxpayer', 'Amount', 'How', 'On']].concat(srF(d.lost).map(function (x) { return [x.unit, x.sto, x.gstin, x.name, x.amount, x.how, dmy(x.on)]; })),
    open: [['Unit', 'STO', 'GSTIN', 'Taxpayer', 'Amount', 'Days open']].concat(srF(d.open).map(function (x) { return [x.unit, x.sto, x.gstin, x.name, x.amount, x.days]; })),
    corr: [['Date', 'Unit', 'STO', 'Demand ID', 'Taxpayer', 'Change', 'Old', 'New', 'Reason', 'By']].concat(srF(d.corrections).map(function (x) { return [x.on, x.unit, x.sto, x.demandId, x.name, x.change, x.old, x.nw, x.reason, x.by]; }))
  };
}
function soRepXlsx() {
  busy(true);
  loadXlsx().then(function (X) {
    var r = soRepRows(), wb = X.utils.book_new();
    [['Summary', r.sum], ['Day by day', r.days], ['Unit-wise', r.units], ['STO-wise', r.stos], ['Reasons', r.why], ['Lost', r.lost], ['Still open', r.open], ['Corrections', r.corr]].forEach(function (x) {
      var ws = X.utils.aoa_to_sheet(x[1]); ws['!cols'] = (x[1][0] || []).map(function () { return { wch: 16 }; }); X.utils.book_append_sheet(wb, ws, x[0]); });
    X.writeFile(wb, ('Set-off-Report-' + (SR.d.scopeUnit || (SR.unit === 'all' ? 'Division' : SR.unit)) + '-' + SR.d.monthLabel).replace(/[^\w-]+/g, '-') + '.xlsx'); busy(false);
  }).catch(function (e) { busy(false); toast(String(e)); });
}
function soRepPdf() {
  var d = SR.d, t = srTot(), scope = d.scopeUnit || (SR.unit === 'all' ? (S.meta && S.meta.division) || 'Division' : SR.unit), H = [];
  var tb = function (rows, nums) { return '<table><tr>' + rows[0].map(function (c, i) { return '<th' + (i < nums ? ' class="l"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr>' +
    rows.slice(1).map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (i < nums ? ' class="l"' : '') + '>' + (typeof c === 'number' ? short(c) : esc(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; };
  var r = soRepRows();
  H.push(rvHead({}, 'Set-off Report · ' + esc(scope), 'Ledger set-off · GSTIN-wise from the BOWeb ledger', 'Month: <b>' + esc(d.monthLabel) + '</b><br>As on: <b>' + esc(d.asOn) + '</b><br>Last upload: <b>' + esc(d.lastUpload || '–') + '</b>'));
  H.push(rvH2('A', 'At a glance') + '<div class="k k5">' + rvK('Became possible', rvR(t.possible)) + rvK('Set off', rvR(t.done), t.possible ? Math.round(t.done * 100 / t.possible) + '%' : '') + rvK('Reason given', rvR(t.why)) + rvK('Lost', '<span class="red">' + rvR(t.lost) + '</span>') + rvK('Still open', rvR(t.open)) + '</div>');
  if (SR.unit === 'all') H.push(rvH2('B', 'Day by day', 'Opening + New − Set off − Reason − Lost − Revised = Closing') + tb(r.days, 1));
  if (SR.unit === 'all' && !d.scopeUnit) H.push(rvH2('C', 'Unit-wise') + tb(r.units, 1));
  H.push(rvH2('D', 'STO-wise') + tb(r.stos, 3));
  H.push(rvH2('E', 'Reasons given') + (r.why.length > 1 ? tb(r.why.map(function (x) { return x.slice(0, 8).concat([x[8]]); }), 8) : '<div class="mut">None</div>'));
  H.push(rvH2('F', 'Lost') + (r.lost.length > 1 ? tb(r.lost, 4) : '<div class="mut">None</div>'));
  H.push(rvH2('G', 'Still open') + (r.open.length > 1 ? tb(r.open, 4) : '<div class="mut">None</div>'));
  H.push(rvH2('H', 'Corrections of set-off entries') + (r.corr.length > 1 ? tb(r.corr.map(function (x, i) { return i ? [x[0], x[2], x[3], x[5], x[6] + ' → ' + x[7], x[8], x[9]] : ['Date', 'STO', 'Demand ID', 'Change', 'Old → New', 'Reason', 'By']; }), 7) : '<div class="mut">None</div>'));
  RV.html = '<div class="rv">' + H.join('') + '</div>'; RV.title = ('Set-off-Report-' + scope + '-' + d.monthLabel).replace(/[^\w]+/g, '-');
  show('sRev', { mode: 'bar', t: 'Set-off Report', s: scope + ' · ' + d.monthLabel });
  $('revBody').innerHTML = RV.html; revFit();
}
function soRepImage() {
  var go = function () { CMP.scope = S.role === 'unit' ? S.ownUnit : (SR.unit === 'all' ? 'div' : SR.unit); cmpPicker({ rec: false, so: true, act: false }); };
  if (CMP.rep && CMP.act) { go(); return; }
  busy(true);
  Promise.all([api('getReport', ''), api('getActivity', S.role, S.role === 'unit' ? (S.ownUnit || '') : '', S.pin)]).then(function (x) { busy(false); CMP.rep = x[0]; CMP.act = x[1]; go(); })
    .catch(function (e) { busy(false); toast(String(e)); });
}

/* ---------- WhatsApp image (canvas) ---------- */
function cmpPicker(preset) {
  var pk = preset || cmpPick(), ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'pkOv';
  var row = function (k, t, sub) { return '<button class="pkr' + (pk[k] ? ' on' : '') + '" onclick="cmpPk(\'' + k + '\')" id="pk_' + k + '"><i>' + (pk[k] ? '&#10003;' : '') + '</i><span><b>' + t + '</b><small>' + sub + '</small></span></button>'; };
  ov.innerHTML = '<div class="sheet"><div class="grab"></div><b class="zst">Image for WhatsApp</b><div class="zss">Tick what to show – one, two or all three</div><div class="pkl">' +
    row('rec', 'Recovery', '₹ recovered, % of target') + row('so', 'Ledger set-off', '% set off of what was possible') + row('act', 'Actions', 'actions per case') +
    '</div><div id="pkErr" class="err"></div><button class="btn" onclick="cmpPkGo()">Make image</button></div>';
  ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
  document.body.appendChild(ov); CMP.pk = pk;
}
function cmpPk(k) { CMP.pk[k] = !CMP.pk[k]; var b = $('pk_' + k); b.classList.toggle('on', CMP.pk[k]); b.querySelector('i').innerHTML = CMP.pk[k] ? '&#10003;' : ''; }
function cmpPkGo() {
  var pk = CMP.pk; if (!pk.rec && !pk.so && !pk.act) { $('pkErr').textContent = 'Tick at least one.'; return; }
  store('cmpPick', JSON.stringify(pk)); var o = $('pkOv'); if (o) o.remove(); cmpImage(pk);
}
function cmpImage(pk) {
  var c = cmpData(pk || cmpPick()); busy(true);
  var logo = new Image(); logo.src = 'logo-badge-sm.png';
  var fonts = document.fonts && document.fonts.load ? Promise.all(['400 12px Inter', '600 12px Inter', '700 12px Inter'].map(function (f) { return document.fonts.load(f); })).catch(function () {}) : Promise.resolve();
  var ready = new Promise(function (res) { logo.onload = function () { res(true); }; logo.onerror = function () { res(false); }; setTimeout(function () { res(false); }, 3000); });
  Promise.all([fonts, ready]).then(function (x) {
    var hasLogo = x[1], cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    var H = cmpDraw(ctx, c, hasLogo ? logo : null, true);           // measure
    cv.width = 1080; cv.height = Math.ceil(H * 2); ctx = cv.getContext('2d'); ctx.scale(2, 2);
    cmpDraw(ctx, c, hasLogo ? logo : null, false);
    busy(false); cmpPreview(cv, c);
  }).catch(function (e) { busy(false); toast('Could not make the image: ' + e); });
}
function cmpDraw(ctx, c, logo, measure) {
  var W = 540, M = 12, y = 0, rep = CMP.rep, F = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
  var font = function (w, s) { ctx.font = w + ' ' + s + 'px ' + F; };
  var rr = function (x, y0, w, h, r, fill, stroke) {
    if (measure) return; ctx.beginPath(); ctx.moveTo(x + r, y0); ctx.arcTo(x + w, y0, x + w, y0 + h, r); ctx.arcTo(x + w, y0 + h, x, y0 + h, r); ctx.arcTo(x, y0 + h, x, y0, r); ctx.arcTo(x, y0, x + w, y0, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); } };
  var txt = function (s, x, y0, col, align) { if (measure) return; ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.fillText(s, x, y0); };
  var fit = function (s, w) { s = String(s); if (ctx.measureText(s).width <= w) return s; while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
  var wrap = function (s, w) { var words = String(s).split(' '), lines = [], l = ''; words.forEach(function (wd) { var t = l ? l + ' ' + wd : wd; if (ctx.measureText(t).width > w && l) { lines.push(l); l = wd; } else l = t; }); if (l) lines.push(l); return lines; };
  // background
  if (!measure) { ctx.fillStyle = '#F6F7FB'; ctx.fillRect(0, 0, W, 5000); }
  // header
  if (!measure) {
    var g = ctx.createLinearGradient(0, 0, W, 118); g.addColorStop(0, '#17389A'); g.addColorStop(.6, '#0B2470'); g.addColorStop(1, '#081A55');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 118);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 118); ctx.clip(); ctx.strokeStyle = 'rgba(217,178,98,.13)'; ctx.lineWidth = 30; ctx.beginPath(); ctx.arc(W - 10, 20, 100, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  rr(18, 16, 48, 48, 12, '#FFFFFF', null);
  if (!measure) { ctx.strokeStyle = '#D9B262'; ctx.lineWidth = 2; ctx.stroke(); if (logo) ctx.drawImage(logo, 22, 20, 40, 40); }
  font(700, 19); txt(fit(c.title + ' · ' + c.name, W - 100), 78, 40, '#FFFFFF');
  font(400, 12); txt('90+ Days GST Recovery · ' + (c.div ? 'Unit-wise' : 'STO-wise' + (S.role === 'unit' ? ' · for Unit Head' : '')), 78, 58, 'rgba(255,255,255,.85)');
  var mo = rep.monthLabel + (rep.isCurrent ? ' · Day ' + Number(String(CMP.act.today).slice(8, 10)) + ' of ' + new Date(Number(rep.month.slice(0, 4)), Number(rep.month.slice(5, 7)), 0).getDate() : '');
  font(700, 12); var mw = ctx.measureText(mo).width + 22; rr(18, 80, mw, 24, 12, '#D9B262', null); txt(mo, 29, 96, '#0B2160');
  font(400, 12); txt('as on ' + CMP.act.asOn, W - 18, 96, 'rgba(255,255,255,.9)', 'right');
  y = 118 + 22;
  // section title
  font(700, 14); txt((c.div ? 'Unit-wise' : 'STO-wise') + ' comparison', M, y, '#0B2160');
  font(400, 10.5); txt((c.div ? 'fair for Unit size · ' : '') + 'gold = highest', W - M, y, '#888888', 'right');
  y += 10;
  var bars = function (t, sub, items) {
    var h = 168, x0 = M, w = W - 2 * M; rr(x0, y, w, h, 12, '#FFFFFF', '#E6E1D2');
    font(700, 12.5); txt(t, x0 + 12, y + 20, '#0B2160'); var tw = ctx.measureText(t).width; font(400, 10.5); txt('· ' + sub, x0 + 16 + tw, y + 20, '#888888');
    var n = Math.max(items.length, 1), area = w - 24, cw = area / n, bw = Math.min(44, cw * .62), base = y + 122, top = y + 44, mx = Math.max.apply(null, items.map(function (x) { return x.v; }).concat([1e-9]));
    if (!measure) { ctx.strokeStyle = '#E6DCC0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 + 10, base + .5); ctx.lineTo(x0 + w - 10, base + .5); ctx.stroke(); }
    items.forEach(function (it, i) {
      var cx = x0 + 12 + cw * i + cw / 2, bh = Math.max((base - top - 14) * it.v / mx, 3), gold = i === 0 && it.v > 0;
      if (!measure) { var gg = ctx.createLinearGradient(0, base - bh, 0, base); if (gold) { gg.addColorStop(0, '#F0D27A'); gg.addColorStop(1, '#C9993F'); } else { gg.addColorStop(0, '#2E50C2'); gg.addColorStop(1, '#0B2470'); }
        rr(cx - bw / 2, base - bh, bw, bh, Math.min(5, bh / 2), gg, null); }
      font(700, n > 7 ? 9.5 : 11); txt(it.top, cx, base - bh - 5, gold ? '#9A7020' : '#0B2160', 'center');
      font(700, n > 7 ? 9.5 : 11); txt(fit(it.k, cw - 2), cx, base + 15, '#0B2160', 'center');
      font(400, n > 7 ? 8.5 : 9.5); txt(fit(it.sub, cw - 2), cx, base + 28, '#888888', 'center');
      if (it.red) txt(fit(it.red, cw - 2), cx, base + 40, '#C33441', 'center');
    });
    y += h + 8;
  };
  if (c.rec.length) { if (c.pk.rec) bars('Recovery made', '% of target below', c.rec); if (c.pk.so) bars('Ledger set-off', '% set off of what was possible', c.so); if (c.pk.act) bars('Actions taken', 'per case below', c.act); }
  // need attention
  y += 4;
  var chips = function (list, x0, w, y0, red) {             // 2 columns of chips, returns height used
    var cw = (w - 6) / 2, ch = 24, rows = Math.ceil(list.length / 2);
    list.forEach(function (a, i) {
      var cx = x0 + (i % 2) * (cw + 6), cy = y0 + Math.floor(i / 2) * (ch + 5);
      rr(cx, cy, cw, ch, 7, '#FFFFFF', red ? '#F2D5D8' : '#CBE7D6');
      font(800 > 0 ? 700 : 700, 10.5); var val = a[1]; var vw = ctx.measureText(val).width;
      txt(val, cx + cw - 8, cy + 16, red ? '#C33441' : '#17663A', 'right');
      font(600, 10.5); txt(fit(a[0], cw - vw - 20), cx + 8, cy + 16, '#1B2238');
    });
    return rows ? rows * (ch + 5) - 5 : 0;
  };
  var attH0 = y, title = '⚠  Needs attention (' + c.att.length + ')' + (c.pk.so ? ' · no update ' + CMP_DAYS + ' d or set-off open 3+ d' : ' · no update in ' + CMP_DAYS + ' days');
  var inner = 0, groups = [];
  if (c.att.length && c.div) { var gu = {}; c.att.forEach(function (a) { (gu[a.unit] = gu[a.unit] || []).push(a); }); groups = unitsOf(rep.rows).filter(function (u) { return gu[u]; }).map(function (u) { return [u, gu[u]]; }); }
  // measure body height
  var bodyH = 0;
  if (!c.att.length) bodyH = 34;
  else if (c.div) groups.forEach(function (gp) { bodyH += Math.max(Math.ceil(gp[1].length / 2) * 29 - 5 + 12, 30); });
  else bodyH = Math.ceil(c.att.length / 2) * 29 - 5 + 14;
  var boxH = 30 + bodyH;
  rr(M, y, W - 2 * M, boxH, 12, '#FFFFFF', '#F2B8BE');
  if (!measure) { ctx.save(); ctx.beginPath(); ctx.rect(M, y, W - 2 * M, 30); ctx.clip(); rr(M, y, W - 2 * M, 40, 12, '#FBE5E7', null); ctx.restore(); }
  font(700, 12.5); txt(title, M + 12, y + 20, '#A1182B');
  var by = y + 30;
  if (!measure) { var x1 = M + 1, y1 = y + 1, w1 = W - 2 * M - 2, h1 = boxH - 2, r1 = 11; ctx.save(); ctx.beginPath(); ctx.moveTo(x1 + r1, y1); ctx.arcTo(x1 + w1, y1, x1 + w1, y1 + h1, r1); ctx.arcTo(x1 + w1, y1 + h1, x1, y1 + h1, r1); ctx.arcTo(x1, y1 + h1, x1, y1, r1); ctx.arcTo(x1, y1, x1 + w1, y1, r1); ctx.closePath(); ctx.clip(); }
  if (!c.att.length) { font(600, 11.5); txt('All STOs made an entry in the last ' + CMP_DAYS + ' days ✓', M + 12, by + 21, '#17663A'); }
  else if (c.div) groups.forEach(function (gp) {
    var gh = Math.max(Math.ceil(gp[1].length / 2) * 29 - 5 + 12, 30);
    if (!measure) { ctx.fillStyle = '#F7E1E3'; ctx.fillRect(M + 1, by, W - 2 * M - 2, 1); ctx.fillStyle = '#FFF5F6'; ctx.fillRect(M + 1, by + 1, 92, gh - 1); }
    font(700, 10.5); wrap(gp[0], 82).forEach(function (l, k) { txt(l, M + 9, by + 17 + k * 13, '#A1182B'); });
    chips(gp[1].map(function (a) { return [a.sto + (a.name ? ' · ' + a.name : ''), a.val]; }), M + 100, W - 2 * M - 108, by + 6, true);
    by += gh;
  });
  else chips(c.att.map(function (a) { return [a.sto + (a.name ? ' · ' + a.name : ''), a.val]; }), M + 8, W - 2 * M - 16, by + 7, true);
  if (c.pk.so && CMP.act.soUpload) { /* footer note below */ }
  if (!measure) ctx.restore();
  y += boxH + 9;
  // most active
  if (c.top.length) {
    var tH = 30 + Math.ceil(c.top.length / 2) * 29 - 5 + 14;
    rr(M, y, W - 2 * M, tH, 12, '#FFFFFF', '#BFE3CD');
    if (!measure) { ctx.save(); ctx.beginPath(); ctx.rect(M, y, W - 2 * M, 30); ctx.clip(); rr(M, y, W - 2 * M, 40, 12, '#E6F4EC', null); ctx.restore(); }
    font(700, 12.5); txt('★  Most active this week', M + 12, y + 20, '#17663A');
    chips(c.top.map(function (a) { return [(c.div ? shortU(a.unit) + ' · ' : '') + a.sto + (a.name ? ' · ' + a.name : ''), topVal(a)]; }), M + 8, W - 2 * M - 16, y + 37, false);
    y += tH + 9;
  }
  // yellow line
  var il = idleLine(c);
  if (il) {
    font(400, 11.5); var lines = wrap(il, W - 2 * M - 24), th = 16 + lines.length * 16;
    rr(M, y, W - 2 * M, th, 12, '#FFF6DD', '#F0D67A');
    lines.forEach(function (l, k) { txt(l, M + 12, y + 20 + k * 16, '#6A5530'); });
    y += th + 9;
  }
  // footer
  y += 6;
  if (!measure) { ctx.strokeStyle = '#D8D2C2'; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(M, y); ctx.lineTo(W - M, y); ctx.stroke(); ctx.setLineDash([]); }
  font(400, 10); txt('90+ Days GST Recovery app' + (c.pk.so && CMP.act.soUpload ? ' · last BOWeb upload ' + CMP.act.soUpload : ''), M, y + 18, '#777777'); txt(rep.division || '', W - M, y + 18, '#777777', 'right');
  return y + 30;
}
function cmpPreview(cv, c) {
  var name = 'Comparison-' + (c.div ? 'Division' : shortU(c.title)) + '-' + CMP.act.today + '.png';
  cv.toBlob(function (blob) {
    CMP.img = { blob: blob, name: name };
    var url = URL.createObjectURL(blob), ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'cmpOv';
    ov.innerHTML = '<div class="sheet"><div class="grab"></div><b class="zst">WhatsApp image · ' + esc(c.div ? 'Division' : c.title) + '</b><div class="zss">Made from these figures · ' + esc(CMP.act.asOn) + '</div>' +
      '<div class="cpv"><img src="' + url + '" alt="Comparison image"></div>' +
      '<div class="two"><button class="btn sec2" onclick="cmpDownload()">' + ic('download') + ' Download</button><button class="btn" onclick="cmpShare()">' + ic('share') + ' Share</button></div></div>';
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    document.body.appendChild(ov);
  }, 'image/png');
}
function cmpDownload() {
  var a = document.createElement('a'); a.href = URL.createObjectURL(CMP.img.blob); a.download = CMP.img.name;
  document.body.appendChild(a); a.click(); a.remove(); toast('Image saved ✓');
}
function cmpShare() {
  var f = null; try { f = new File([CMP.img.blob], CMP.img.name, { type: 'image/png' }); } catch (e) {}
  if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
    navigator.share({ files: [f], title: 'Recovery comparison' }).catch(function () {});
  } else { cmpDownload(); toast('Image saved – open WhatsApp and attach it from the gallery / Downloads'); }
}
