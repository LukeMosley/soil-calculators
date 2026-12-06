/* Shared helpers for the soil calculators (vanilla JS, no build step). */
(function (root) {
  'use strict';
  var SC = {};
  SC.$ = function (id) { return document.getElementById(id); };
  SC.$$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  SC.num = function (id, dflt) {
    var el = SC.$(id); if (!el) return dflt === undefined ? NaN : dflt;
    var v = parseFloat(String(el.value).replace(',', '.'));
    return isFinite(v) ? v : (dflt === undefined ? NaN : dflt);
  };
  SC.val = function (id) { var el = SC.$(id); return el ? el.value : ''; };
  SC.chk = function (id) { var el = SC.$(id); return !!(el && el.checked); };
  SC.esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  };
  SC.fmt = function (n, dp) {
    if (!isFinite(n)) return '–';
    dp = dp === undefined ? 1 : dp;
    return n.toLocaleString('en-AU', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  };
  SC.money = function (n) {
    return isFinite(n) ? '$' + n.toLocaleString('en-AU', { maximumFractionDigits: 0 }) : '–';
  };
  /* Conditional visibility: data-if="id=a|b" (and ",id2=c" for AND). Prefix "!" on the value list to negate. */
  SC.updateConditional = function () {
    SC.$$('[data-if]').forEach(function (el) {
      var ok = el.getAttribute('data-if').split(',').every(function (cond) {
        var p = cond.split('='), id = p[0].trim(), vals = (p[1] || '').trim(), neg = false;
        if (vals.charAt(0) === '!') { neg = true; vals = vals.slice(1); }
        var cur = SC.$(id); if (!cur) return true;
        var v = cur.type === 'checkbox' ? (cur.checked ? '1' : '0') : cur.value;
        var hit = vals.split('|').indexOf(v) >= 0;
        return neg ? !hit : hit;
      });
      el.hidden = !ok;
    });
  };
  /* Persist inputs in the URL (?id=value) so a result can be shared or embedded pre-filled. */
  SC.initParams = function () {
    var q = new URLSearchParams(location.search);
    SC.$$('input[id],select[id]').forEach(function (el) {
      if (!q.has(el.id)) return;
      var v = q.get(el.id);
      if (el.type === 'checkbox') el.checked = (v === '1' || v === 'true'); else el.value = v;
    });
    if (q.has('compact')) document.body.classList.add('compact');
    var t;
    function save() {
      var p = new URLSearchParams();
      if (q.has('compact')) p.set('compact', '');
      SC.$$('input[id],select[id]').forEach(function (el) {
        if (el.dataset.nopersist !== undefined) return;
        var def = el.type === 'checkbox' ? el.defaultChecked : el.defaultValue;
        var cur = el.type === 'checkbox' ? el.checked : el.value;
        if (el.tagName === 'SELECT') def = (el.querySelector('option[selected]') || el.options[0] || {}).value;
        if (cur !== def && cur !== '' && cur !== false) p.set(el.id, el.type === 'checkbox' ? '1' : cur);
      });
      var s = p.toString();
      try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); } catch (e) { /* sandboxed */ }
    }
    document.addEventListener('input', function () { clearTimeout(t); t = setTimeout(save, 250); });
    document.addEventListener('change', function () { clearTimeout(t); t = setTimeout(save, 250); });
  };
  SC.copyLink = function (btn) {
    var url = location.href;
    function done() { var o = btn.textContent; btn.textContent = 'Link copied'; setTimeout(function () { btn.textContent = o; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link', url); });
    else window.prompt('Copy this link', url);
  };
  SC.reset = function () {
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    location.reload();
  };
  SC.bars = function (rows, unit, dp) {
    var max = 0; rows.forEach(function (r) { if (isFinite(r.v)) max = Math.max(max, r.v, r.hi || 0); });
    if (!max) return '';
    return '<div class="bars" role="list">' + rows.map(function (r) {
      var w = isFinite(r.v) ? Math.max(1, Math.round(100 * r.v / max)) : 0;
      var label = isFinite(r.v) ? (r.hi ? SC.fmt(r.v, dp) + '–' + SC.fmt(r.hi, dp) : SC.fmt(r.v, dp)) + ' ' + unit : (r.na || 'needs more inputs');
      return '<div class="bar-row' + (r.sel ? ' sel' : '') + '" role="listitem"><span>' + SC.esc(r.label) +
        '</span><span class="track"><span class="fill" style="display:block;width:' + w + '%"></span></span><span class="v">' + label + '</span></div>';
    }).join('') + '</div>';
  };
  SC.notes = function (list) {
    if (!list.length) return '';
    return '<ul class="notes">' + list.map(function (n) {
      return '<li class="' + (n.level || '') + '">' + n.text + '</li>';
    }).join('') + '</ul>';
  };
  SC.init = function (renderFn) {
    SC.initParams();
    function go() { SC.updateConditional(); renderFn(); }
    document.addEventListener('input', go);
    document.addEventListener('change', go);
    go();
  };
  root.SC = SC;
})(this);
