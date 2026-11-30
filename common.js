/* أدوات مشتركة لكل الصفحات */
var APP = window.APP_CONFIG || {};

function $(s, el) { return (el || document).querySelector(s); }
function $all(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

var GENERIC_ERR = 'حصلت مشكلة، جرّب تاني بعد شوية';

function apiErr(msg, retry) { var e = new Error(msg); e.retry = !!retry; return e; }

async function api(action, data) {
  if (!APP.API_URL) throw apiErr('السيستم لسه ما اتربطش');
  var res;
  try {
    res = await fetch(APP.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action: action }, data || {}))
    });
  } catch (e) {
    throw apiErr('مفيش اتصال بالنت، جرّب تاني', true);
  }
  var j;
  try { j = await res.json(); } catch (e) { throw apiErr(GENERIC_ERR, true); }
  if (!j.ok) throw apiErr(j.error || GENERIC_ERR, j.retry || !j.error || j.error === GENERIC_ERR);
  return j;
}

/** نفس api بس بيعيد المحاولة لوحده وقت الزحمة */
async function apiRetry(action, data, onRetry, tries) {
  tries = tries || 4;
  var waits = [1500, 3000, 5000, 8000];
  for (var i = 0; ; i++) {
    try { return await api(action, data); }
    catch (e) {
      if (!e.retry || i >= tries - 1) { e.attempts = i + 1; throw e; }
      if (onRetry) onRetry(i + 1);
      await new Promise(function (r) { setTimeout(r, waits[i] + Math.random() * 1000); });
    }
  }
}

function fmtDate(ms, withTime) {
  if (!ms) return '';
  var o = { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long' };
  if (withTime !== false) { o.hour = 'numeric'; o.minute = '2-digit'; }
  try { return new Date(ms).toLocaleString('ar-EG', o); } catch (e) { return new Date(ms).toLocaleString(); }
}
function fmtShort(ms) {
  if (!ms) return '';
  try { return new Date(ms).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
}
function fmtLeft(ms) {
  if (ms <= 0) return 'خلص الوقت';
  var h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return (h ? h + ' ساعة و ' : '') + m + ' دقيقة';
}

function qrSvg(text) {
  var q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

function eventLine(ev) {
  if (!ev) return '';
  return '<div class="event-line">' +
    (ev.date ? '<span>📅 ' + esc(ev.date) + '</span>' : '') +
    (ev.time ? '<span>🕕 ' + esc(ev.time) + '</span>' : '') +
    (ev.venue ? '<span>📍 ' + esc(ev.venue) + '</span>' : '') + '</div>';
}

function ticketHTML(b, ev) {
  return '<div class="ticket">' +
    '<div class="top"><img src="logo-sm.png" alt=""><div class="t1">' + esc(ev && ev.name || 'Ava Mina Engineering Graduates') + '</div><div class="t2">تأكيد الحجز ✅</div></div>' +
    '<div class="body">' +
    '<div class="seat"><div class="lbl">رقم الكرسي</div><div class="val">' + esc(b.seat) + '</div>' +
    '<div class="muted" style="font-size:13px">صف ' + esc(String(b.seat).replace(/[0-9]+$/, '')) + ' — كرسي رقم ' + esc(String(b.seat).replace(/^[A-Z]+/, '')) + '</div></div>' +
    '<div class="row"><span>الاسم</span><b>' + esc(b.name) + '</b></div>' +
    '<div class="row"><span>رقم الكارنيه</span><b>' + esc(b.card) + '</b></div>' +
    (ev && ev.date ? '<div class="row"><span>الميعاد</span><b>' + esc(ev.date) + (ev.time ? ' — ' + esc(ev.time) : '') + '</b></div>' : '') +
    (ev && ev.venue ? '<div class="row"><span>المكان</span><b>' + esc(ev.venue) + '</b></div>' : '') +
    '<div class="qr">' + (b.qr ? qrSvg(b.qr) : '') + '</div>' +
    '<div class="hint">📸 خد سكرين شوت للشاشة دي، وورّي الـQR على الباب يوم الحفلة</div>' +
    '</div></div>';
}

function afterTicketHTML() {
  var my = 'my.html';
  return '<div class="notice"><div class="nt">⚠️ مهم — اقرا ده</div><ol>' +
    '<li><b>📸 خد سكرين شوت للتذكرة دلوقتي.</b> الـQR اللي فيها هو اللي هتدخل بيه يوم الحفلة.</li>' +
    '<li><b>📧 هيوصلك إيميل بنفس التأكيد خلال 24 ساعة.</b> لو ما لقيتوش في الـInbox، دوّر في <b>Spam</b> أو <b>Promotions</b>، ولو لقيته هناك دوس <b>Not spam</b> (ليس رسالة غير مرغوب فيها).</li>' +
    '<li><b>🔁 لو السكرين شوت ضاع منك</b>، ادخل صفحة <a href="' + my + '">حجزي</a> بالكارنيه ورقم الموبايل وهتطلعلك التذكرة تاني.</li>' +
    '</ol></div>';
}

function toast(msg, ms) {
  var t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(function () { t.remove(); }, ms || 2600);
}

/** نافذة بدل alert/confirm */
function modal(opts) {
  var bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal"><h3>' + esc(opts.title || '') + '</h3><div class="mbody"></div><div class="acts"></div></div>';
  var body = $('.mbody', bg);
  if (typeof opts.body === 'string') body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);
  var acts = $('.acts', bg);
  function close() { bg.remove(); if (opts.onClose) opts.onClose(); }
  (opts.actions || [{ label: 'تمام' }]).forEach(function (a) {
    var b = document.createElement('button');
    b.className = 'btn ' + (a.cls || 'ghost');
    b.textContent = a.label;
    b.onclick = async function () {
      if (!a.onClick) return close();
      b.disabled = true;
      try { var keep = await a.onClick(close, bg); if (keep !== true) close(); }
      catch (e) { toast(e.message); }
      finally { b.disabled = false; }
    };
    acts.appendChild(b);
  });
  bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
  document.body.appendChild(bg);
  return { close: close, el: bg };
}

function waLink(phone, text) {
  var p = String(phone || '').replace(/\D/g, '');
  if (p.indexOf('0') === 0) p = '2' + p;
  return 'https://api.whatsapp.com/send?phone=' + p + '&text=' + encodeURIComponent(text || '');
}

function setBusy(btn, busy, label) {
  if (busy) { btn.dataset.label = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span> ' + (label || ''); btn.disabled = true; }
  else { btn.innerHTML = btn.dataset.label || btn.innerHTML; btn.disabled = false; }
}

function hashKey() {
  var m = location.hash.match(/k=([^&]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
