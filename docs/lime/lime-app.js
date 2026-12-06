/* UI for the lime calculator. All numbers come from LimeCore (lime-core.js). */
(function () {
  'use strict';
  var L = window.LimeCore, $ = SC.$, N = SC.num, F = SC.fmt;

  var STATE_NOTES = {
    SA: 'South Australia uses the Acid Soils Southern Region (Lime Cheque) method: texture factor x pH change.',
    Vic: 'Victoria: the Acid Soils Southern Region method is the default here; try the LimeAssist buffer equation under More options.',
    Tas: 'Tasmania is covered by the Acid Soils Southern Region project, so the Lime Cheque method is used.',
    WA: 'Western Australia uses DPIRD\u2019s iLime / Optlime method: lime for each 10 cm layer to pH 5.5 (top) and 4.8 (below).',
    NSW: 'NSW DPI uses a lookup table of ECEC and starting pH (limestone to pH 5.2 or 5.5).',
    ACT: 'ACT follows the NSW DPI table.',
    Qld: 'Queensland labs report a buffer-pH lime requirement (t/ha per 10 cm to pH 5.5 in water). Enter your lab\u2019s figure.',
    NT: 'No NT-specific method found: use your laboratory\u2019s lime requirement.'
  };

  var SHORT = { sa: 'SA / Vic / Tas (Lime Cheque)', wa: 'WA (iLime)', nsw: 'NSW (DPI table)', phbc: 'Vic (LimeAssist equation)', lab: 'Qld (lab buffer pH)' };

  function fillSelects() {
    function opts(id, items, def) {
      $(id).innerHTML = items.map(function (i) { return '<option value="' + i[0] + '"' + (i[0] === def ? ' selected' : '') + '>' + SC.esc(i[1]) + '</option>'; }).join('');
    }
    opts('m-crop', Object.keys(L.CROPS).map(function (k) { return [k, L.CROPS[k].label]; }), 'cereal');
    opts('m-rain', L.RAIN_CLASSES.map(function (r) { return [r, r]; }), '325-450 mm');
    var fs = Object.keys(L.FERTS).map(function (k) { return [k, L.FERTS[k].label]; });
    opts('m-f1', fs, 'map'); opts('m-f2', fs, 'urea');
  }

  function read() {
    var state = $('state').value, ov = $('method-override').value;
    var method = ov === 'auto' ? L.STATE_DEFAULT[state] : ov;
    $('method').value = method;
    var mode = $('ph-mode').value, conv = $('conv').value;
    var phs = [N('ph'), N('ph2'), N('ph3')].map(function (p) { return L.toCaCl2(p, mode, conv); });
    var useSieve = SC.chk('use-sieve'), q = N('quality'), qt = $('quality-type').value, envInfo = null;
    if (useSieve) {
      var nv = N('sv-nv'), e = L.envFromFractions($('env-sys').value, [N('sv-1', 0), N('sv-2', 0), N('sv-3', 0)], nv);
      envInfo = { nv: nv, env: e, tot: N('sv-1', 0) + N('sv-2', 0) + N('sv-3', 0) };
      if (isFinite(e)) { q = e; qt = 'env'; }
    }
    var tex = $('texture').value, t1 = N('target'), t2 = N('target2', 4.8);
    return {
      state: state, method: method, mode: mode, convUsed: mode === 'water',
      texture: tex, ph: phs, targets: [t1, t2, t2], ocPct: N('oc'), ocClass: $('oc-class').value,
      clayPct: N('clay'), bd: N('bd'), gravelPct: N('gravel', 0), ecec: N('ecec'), labLR: N('lab-lr'),
      applyOneThird: SC.chk('one-third'), quality: q, qualityType: qt, envInfo: envInfo, area: N('area', 0),
      price: N('price-all'), km1: N('km1', 0), freight: N('freight', 0), spread: N('spread', 0),
      src2: { quality: N('q2'), price: N('p2'), km: N('km2', 0) }, src3: { quality: N('q3'), price: N('p3'), km: N('km3', 0) },
      maint: SC.chk('m-on')
    };
  }

  function render() {
    var inp = read();
    SC.updateConditional();
    $('method-note').textContent = STATE_NOTES[inp.state] + (SC.val('method-override') !== 'auto' ? ' (Method overridden under More options.)' : '');
    var out = [], notes = [];
    if (inp.envInfo) {
      $('sieve-out').textContent = inp.envInfo.tot && Math.abs(inp.envInfo.tot - 100) > 0.5
        ? 'Size fractions add to ' + F(inp.envInfo.tot, 0) + '%, not 100%: they have been scaled.' : '';
      if (isFinite(inp.envInfo.env)) $('sieve-out').textContent += ' ENV = ' + F(inp.envInfo.env, 1) + '%.';
    }
    if (!isFinite(inp.ph[0]) || !isFinite(inp.targets[0])) {
      $('out').innerHTML = '<div class="card"><p>Enter a soil pH and a target pH to see a lime rate.</p></div>'; return;
    }
    var res = L.recovery(inp.method, inp);
    var qual = inp.quality;
    notes = L.generalWarnings(inp, res, qual).concat(res.warnings || []);
    var pure = res.pure || 0, product = L.productRate(pure, qual);
    var apps = L.applications(pure, res.capPure);
    var tonnes = product * inp.area;
    var hasCost = isFinite(inp.price) && inp.price > 0;

    /* sources & costs */
    var perT = hasCost ? inp.price : NaN;
    var sources = [{ name: 'Your lime', quality: qual, price: inp.price, km: inp.km1 }];
    if (inp.src2.quality > 0 && inp.src2.price > 0) sources.push({ name: 'Source 2', quality: inp.src2.quality, price: inp.src2.price, km: inp.src2.km });
    if (inp.src3.quality > 0 && inp.src3.price > 0) sources.push({ name: 'Source 3', quality: inp.src3.quality, price: inp.src3.price, km: inp.src3.km });
    var costs = L.costSources(pure, inp.area, sources, { freightPerTKm: inp.freight, spreadPerT: inp.spread });
    var c0 = costs[0];

    /* hero */
    var heroTitle = res.na ? 'More information needed' : 'Lime to apply';
    var h = '<section class="card hero"><h2>' + heroTitle + ' <span class="tag">' + SC.esc(L.METHOD_LABELS[inp.method]) + '</span></h2>';
    if (res.na) {
      h += '<p>' + SC.esc(res.na) + '</p>';
    } else if (pure <= 0) {
      h += '<div class="big">0 <span class="unit">t/ha</span></div><p class="sub2">No recovery lime is needed for the layers entered.</p>';
    } else {
      h += '<div class="big">' + (isFinite(product) ? F(product, 1) : F(pure, 1)) + '<span class="unit">t/ha of ' + (isFinite(product) ? 'your lime' : '100% NV lime') + '</span></div>';
      h += '<p class="sub2">' + F(pure, 2) + ' t/ha of pure (100% NV) lime' + (isFinite(product) ? ', adjusted for ' + (inp.qualityType === 'env' ? 'ENV ' : 'NV ') + F(qual, 0) + '%' : '') + '</p>';
      h += '<div class="kv">';
      if (inp.area > 0 && isFinite(tonnes)) h += '<div><b>' + F(tonnes, 0) + ' t</b><span>for ' + F(inp.area, 0) + ' ha</span></div>';
      if (c0.hasPrice) h += '<div><b>' + SC.money(c0.perHa) + '/ha</b><span>lime, freight and spreading</span></div>';
      if (c0.hasPrice && isFinite(c0.total)) h += '<div><b>' + SC.money(c0.total) + '</b><span>whole area</span></div>';
      if (apps.n > 1) h += '<div><b>' + apps.n + ' passes</b><span>of about ' + F(apps.each * 100 / qual, 1) + ' t/ha</span></div>';
      h += '</div>';
    }
    h += '</section>';
    out.push(h);
    if (apps.n > 1 && isFinite(product)) {
      out.push('<section class="card"><h3>Split the application</h3><p>Apply about <b>' + F(apps.each * 100 / qual, 1) + ' t/ha</b> now and repeat ' + (apps.n - 1) + ' more time' + (apps.n > 2 ? 's' : '') +
        ', re-testing pH 2 to 3 years after each pass' + (inp.method === 'sa' ? ' (Acid Soils SA suggests a second pass in about 4 years)' : '') +
        '. Large single doses risk over-liming and trace element deficiency, and pH rises slowly: most of a lime application dissolves within 1 to 3 years.' + (res.capPure ? ' Cap used: ' + F(res.capPure, 1) + ' t/ha of 100% NV lime per pass.' : '') + '</p></section>');
    }
    if (notes.length) out.push('<section class="card"><h3>Check these</h3>' + SC.notes(notes) + '</section>');

    /* compare methods (topsoil only) */
    var rows = Object.keys(L.METHOD_LABELS).map(function (k) {
      var r = L.recovery(k, { texture: inp.texture, ph: [inp.ph[0]], targets: [inp.targets[0]], ocPct: inp.ocPct, ocClass: inp.ocClass,
        clayPct: inp.clayPct, bd: inp.bd, gravelPct: inp.gravelPct, ecec: inp.ecec, labLR: inp.labLR, applyOneThird: inp.applyOneThird });
      var v = r.na ? NaN : L.productRate(r.pure, qual);
      return { key: k, label: SHORT[k], full: L.METHOD_LABELS[k], v: isFinite(v) ? v : NaN, pure: r.pure, na: r.na ? 'needs ' + (k === 'nsw' ? 'ECEC' : 'lab value') : '', sel: k === inp.method };
    });
    var ok = rows.filter(function (r) { return isFinite(r.v); });
    if (ok.length > 1 && isFinite(qual)) {
      var lo = Math.min.apply(null, ok.map(function (r) { return r.v; })), hi = Math.max.apply(null, ok.map(function (r) { return r.v; }));
      out.push('<section class="card"><h3>Compare methods (topsoil only)</h3>' +
        SC.bars(rows, 't/ha', 1) +
        '<p class="hint">Same pH, target, texture and lime. States answer differently because they were calibrated on different soils and assume different depths, bulk densities and lime dissolution. For this soil the methods range from ' + F(lo, 1) + ' to ' + F(hi, 1) + ' t/ha. Treat the spread as the uncertainty and re-test after liming.</p></section>');
    }

    /* sources table */
    if (costs.some(function (c) { return c.hasPrice; })) {
      var tr = costs.map(function (c, i) {
        return '<tr' + (i === 0 ? ' class="sel"' : '') + '><td>' + SC.esc(c.name) + '</td><td>' + F(c.quality, 0) + '%</td><td>' + (c.hasPrice ? SC.money(c.deliveredPerT) : '–') +
          '</td><td>' + (isFinite(c.rate) ? F(c.rate, 2) : '–') + '</td><td>' + (c.hasPrice ? SC.money(c.perHa) : '–') + '</td><td>' + (c.hasPrice ? '$' + F(c.perT100, 0) : '–') + '</td></tr>';
      }).join('');
      out.push('<section class="card"><h3>Lime sources and cost</h3><div style="overflow:auto"><table class="t"><thead><tr><th>Source</th><th>NV / ENV</th><th>$/t spread</th><th>t/ha</th><th>$/ha</th><th>$/t of 100% NV</th></tr></thead><tbody>' + tr +
        '</tbody></table></div><p class="hint">$/t of 100% NV lime is the fair way to compare suppliers (Acid Soils SA Lime Cheque; soilquality.org.au Lime Comparison). Use NV for every source or ENV for every source, not a mix.</p></section>');
    }

    /* maintenance */
    if (inp.maint) {
      var m = L.maintenance({ crop: $('m-crop').value, yieldT: N('m-yield', 0), rain: $('m-rain').value, texture: inp.texture, saturated: SC.chk('m-sat'),
        years: parseInt($('m-years').value, 10), fert: [{ type: $('m-f1').value, kgProduct: N('m-k1', 0) }, { type: $('m-f2').value, kgProduct: N('m-k2', 0) }] });
      var perYrProduct = isFinite(qual) && qual > 0 ? m.annualKg * 100 / qual : NaN;
      var tot = isFinite(qual) && qual > 0 ? m.totalT * 100 / qual : NaN;
      var mt = '<section class="card"><h3>Maintenance lime <span class="tag draft">needs expert check</span></h3>' +
        '<div class="kv"><div><b>' + F(m.annualKg, 0) + ' kg/ha/yr</b><span>pure lime to balance acidification</span></div>' +
        '<div><b>' + (isFinite(tot) ? F(tot, 1) : '–') + ' t/ha</b><span>of your lime every ' + m.years + ' years</span></div>' +
        '<div><b>' + F(m.leach * 100, 0) + '%</b><span>nitrate leaching assumed</span></div></div>' +
        '<table class="t"><tbody><tr><td>Product removal (' + SC.esc(L.CROPS[$('m-crop').value].label) + ')</td><td>' + F(m.removal, 0) + ' kg</td></tr>' +
        (m.legume ? '<tr><td>Legume nitrogen leaching</td><td>' + F(m.legume, 0) + ' kg</td></tr>' : '') +
        m.ferts.filter(function (f) { return f.kgN > 0; }).map(function (f) { return '<tr><td>' + SC.esc(f.label) + ' (' + F(f.kgN, 0) + ' kg N)</td><td>' + F(f.kgLime, 0) + ' kg</td></tr>'; }).join('') +
        '</tbody></table><p class="hint">kg of pure CaCO&#8323; per hectare per year. Removal factors and leaching percentages: Acid Soils SA Maintenance Lime Rate Calculator and DPIRD iLime (Butler 2025). Excludes acidification from other causes and the lime needed to recover topsoil that is already below target.' +
        '</p></section>';
      out.push(mt);
    }

    /* working */
    var work = res.work.slice();
    if (isFinite(qual)) work.push('Lime of ' + (inp.qualityType === 'env' ? 'ENV' : 'NV') + ' ' + F(qual, 1) + '%:  ' + F(pure, 2) + ' x 100 / ' + F(qual, 1) + ' = ' + (isFinite(product) ? F(product, 2) : '–') + ' t/ha');
    if (inp.convUsed) work.unshift('pH(water) ' + F(N('ph'), 1) + ' converted to ' + F(inp.ph[0], 2) + ' (CaCl2)');
    out.push('<section class="card"><h3>Working</h3><div class="work">' + SC.esc(work.join('\n')) + '</div></section>');

    out.push('<section class="card disclaimer"><p><b>Prototype for review.</b> Calculated rates are estimates from published agency methods, not a recommendation for your paddock. Confirm with an accredited soil test (pH CaCl&#8322;, ideally in 5 cm layers to 20 cm), your agronomist and the lime supplier&rsquo;s analysis. Items still needing expert sign-off are listed in the README.</p>' +
      '<p>Sources: Acid Soils Southern Region (GRDC / PIRSA), DPIRD iLime technical notes (2019), NSW DPI Agfact AC.19, Southern Farming Systems LimeAssist, Soil Quality / SoilsWest. Not endorsed by these organisations. <a href="https://github.com/LukeMosley/soil-calculators" target="_blank" rel="noopener">Methods and code</a>.</p></section>');

    $('out').innerHTML = out.join('');
    var head = res.na ? 'Lime: more info needed' : (isFinite(product) ? 'Lime: ' + F(product, 1) + ' t/ha' : 'Lime: ' + F(pure, 1) + ' t/ha (100% NV)');
    $('sticky-main').textContent = head;
  }

  fillSelects();
  $('btn-reset').addEventListener('click', SC.reset);
  $('btn-link').addEventListener('click', function () { SC.copyLink(this); });
  $('btn-print-mob').addEventListener('click', function () { window.print(); });
  SC.init(render);
})();
