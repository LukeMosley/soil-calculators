/* UI for the gypsum calculator. All numbers come from GypsumCore (gypsum-core.js). */
(function () {
  'use strict';
  var G = window.GypsumCore, $ = SC.$, N = SC.num, F = SC.fmt;

  function layerDefs() {
    var useCat = SC.chk('use-cations'), esp = N('esp'), cec = N('cec'), unit = $('cec-unit').value;
    if (useCat) {
      var c = G.espFromCations({ ca: N('ca', 0), mg: N('mg', 0), k: N('k', 0), na: N('na', 0), acid: N('acid', 0) });
      esp = c.esp; cec = c.cec; unit = 'cmol';
      $('cat-out').textContent = isFinite(esp) ? 'CEC = ' + F(cec, 1) + ' cmol/kg, ESP = ' + F(esp, 1) + '%' : '';
    }
    var layers = [{ name: 'Layer 1', esp: esp, cec: cec, unit: unit, thick: N('depth', 10) / 100, bd: N('bd', 1.4) }];
    if (SC.chk('l2-on')) layers.push({ name: 'Layer 2', esp: N('esp2'), cec: N('cec2'), unit: 'cmol', thick: N('th2', 10) / 100, bd: N('bd2', 1.5) });
    if (SC.chk('l2-on') && SC.chk('l3-on')) layers.push({ name: 'Layer 3', esp: N('esp3'), cec: N('cec3'), unit: 'cmol', thick: N('th3', 10) / 100, bd: N('bd3', 1.5) });
    return layers;
  }

  function render() {
    SC.updateConditional();
    var sPct = N('s-pct');
    if (isFinite(sPct) && sPct > 0) {
      var pur = Math.min(100, sPct / 18.6 * 100); $('purity').value = pur.toFixed(0);
      $('s-out').textContent = 'Purity = ' + F(sPct, 1) + ' / 18.6 x 100 = ' + F(pur, 0) + '% (Soil Quality, SoilsWest).';
    } else $('s-out').textContent = '';
    var layers = layerDefs(), target = N('target'), purity = N('purity'), area = N('area', 0), price = N('price');
    var Fv = SC.chk('f-auto') ? G.fAuto(target) : N('f', 1.3);
    if (SC.chk('f-auto')) $('f').value = Fv.toFixed(2);
    if (!isFinite(layers[0].esp) || !isFinite(layers[0].cec) || !(purity > 0)) {
      $('out').innerHTML = '<div class="card"><p>Enter ESP, CEC and gypsum purity to see a rate.</p></div>'; return;
    }
    var out = [], notes = [], work = [];

    /* main method: Oster & Jayawardane, summed over layers */
    var tot = 0, totPure = 0, rows = [];
    layers.forEach(function (l) {
      var r = G.oj({ F: Fv, depthM: l.thick, bd: l.bd, cec: l.cec, cecUnit: l.unit, espI: l.esp, espF: target, purityPct: purity });
      rows.push({ l: l, r: r });
      tot += r.product; totPure += r.pure;
      work.push(l.name + ' (' + F(l.thick * 100, 0) + ' cm): 0.0086 x ' + F(Fv, 2) + ' x ' + F(l.thick, 2) + ' m x ' + F(l.bd, 2) + ' t/m3 x ' + F(l.unit === 'mmol' ? l.cec : l.cec * 10, 0) + ' mmol/kg x (' + F(l.esp, 1) + ' - ' + target + ') / ' + F(purity / 100, 2) + ' = ' + F(r.product, 2) + ' t/ha');
    });

    /* other methods on layer 1 (10 cm-scaled where needed) */
    var l1 = layers[0];
    var ruleR = G.ruleOfThumb(l1.esp);
    var grdc = G.oj({ F: 1.33, depthM: l1.thick, bd: l1.bd, cec: l1.cec, cecUnit: l1.unit, espI: l1.esp, espF: 3, purityPct: purity }).product;
    var cecCmol = l1.unit === 'mmol' ? l1.cec / 10 : l1.cec;
    var sm = G.soilMateEquivalent(cecCmol, l1.esp, l1.thick, l1.bd, purity);
    var pts = [1, 2, 3, 4, 5].map(function (i) { return { rate: N('ir' + i), ntu: N('it' + i) }; });
    var fit = G.incubationFit(pts), incRate = NaN;
    if (fit) {
      incRate = G.incubationRate(fit.m, fit.c, N('ntu-target', 10)) * (l1.thick / 0.1) * (100 / purity);
      work.push('Incubation fit: rate = -' + F(fit.m, 3) + ' x ln(NTU) + ' + F(fit.c, 3) + ' (R2 ' + F(fit.r2, 2) + '); at ' + N('ntu-target', 10) + ' NTU = ' + F(incRate, 2) + ' t/ha of your gypsum for ' + F(l1.thick * 100, 0) + ' cm');
    }
    var method = $('gmethod').value, main = tot, mainLabel = 'Oster & Jayawardane equation', mainRange = null;
    if (method === 'inc') {
      if (isFinite(incRate)) { main = incRate; mainLabel = 'Incubation test (layer 1 only)'; } else notes.push({ level: 'warn', text: 'Enter at least three incubation (rate, turbidity) pairs under More options; showing the equation method instead.' });
    } else if (method === 'rule') {
      main = (ruleR.lo + ruleR.hi) / 2; mainLabel = 'ESP rule of thumb'; mainRange = ruleR;
    }

    /* screening */
    var scr = G.screen({ dispersion: $('disp').value, espI: l1.esp, ec: N('ec'), clayPct: N('clay'), ph: N('ph'), slaking: SC.chk('slaking'), subsoil: SC.chk('subsoil') });
    var levelTxt = { high: 'Response likely', moderate: 'Response possible', low: 'Response unlikely', unknown: 'Not enough information' }[scr.level];

    /* hero */
    var apps = G.applications(main, N('max-app'));
    var cost = isFinite(price) && price > 0 ? main * price : NaN;
    var hero = '<section class="card hero"><h2>Gypsum to apply <span class="tag">' + SC.esc(mainLabel) + '</span> <span class="tag">' + levelTxt + '</span></h2>';
    if (main <= 0) {
      hero += '<div class="big">0 <span class="unit">t/ha</span></div><p class="sub2">Exchangeable sodium is already at or below the target ESP of ' + target + '%. ' +
        (scr.level === 'high' || scr.level === 'moderate' ? 'But the dispersion result says the soil can still disperse: ESP alone is not a good predictor. Consider the incubation test or the rules of thumb below.' : '') + '</p>';
    } else {
      hero += '<div class="big">' + (mainRange && mainRange.lo !== mainRange.hi ? F(mainRange.lo, 0) + '&ndash;' + F(mainRange.hi, 0) : F(main, 1)) + '<span class="unit">t/ha of gypsum at ' + F(purity, 0) + '% purity</span></div>';
      hero += '<p class="sub2">' + (method === 'oj' ? F(totPure, 2) + ' t/ha of pure gypsum, F = ' + F(Fv, 2) + ', target ESP ' + target + '%' : 'See the comparison below') + '</p><div class="kv">';
      if (area > 0) hero += '<div><b>' + F(main * area, 0) + ' t</b><span>for ' + F(area, 0) + ' ha</span></div>';
      if (isFinite(cost)) hero += '<div><b>' + SC.money(cost) + '/ha</b><span>gypsum</span></div>' + (area > 0 ? '<div><b>' + SC.money(cost * area) + '</b><span>whole area</span></div>' : '');
      if (apps.n > 1) hero += '<div><b>' + apps.n + ' passes</b><span>of about ' + F(apps.each, 1) + ' t/ha</span></div>';
      hero += '</div>';
    }
    hero += '</section>';
    out.push(hero);

    /* screening card */
    if (scr.reasons.length) out.push('<section class="card"><h3>Will gypsum help? <span class="tag">' + levelTxt + '</span></h3>' + SC.notes(scr.reasons) + '</section>');

    /* general notes */
    if (l1.esp <= target && main <= 0 && rows.length === 1) { /* covered by hero */ }
    if (l1.thick > 0.3) notes.push({ level: 'warn', text: 'Treating deeper than 30 cm from a surface application is not realistic: gypsum moves slowly and a high clay subsoil can re-adsorb displaced sodium (Making More From Sheep Tool 6.7).' });
    if (l1.bd < 1 || l1.bd > 1.8) notes.push({ level: 'warn', text: 'Bulk density outside 1.0 to 1.8 t/m\u00B3 is unusual: check the value.' });
    if (purity < 54) notes.push({ level: 'warn', text: 'Gypsum sold in SA must be above 53.7% pure and in NSW above 65% (Soil Quality). Check the supplier\u2019s analysis; by-product gypsum can carry cadmium or fluoride, mined gypsum can carry clay, sand, salt or lime (Vic CCMA).' });
    notes.push({ level: '', text: 'Gypsum works in two ways: the salt (electrolyte) effect begins as it dissolves but is lost in a couple of wetter seasons; the permanent fix needs sodium displaced and leached below the root zone. A response typically lasts 2 to 3 years, so plan to re-test dispersion and reapply every 3 to 5 years (Vic CCMA; GRDC).' });
    if (rows.length > 1) notes.push({ level: '', text: 'Layers are added together as if each needs its own gypsum. In practice surface gypsum is slow to reach deeper layers: incorporation or deep ripping is usually needed (GRDC).' });
    if (Math.abs(Fv - 1.3) > 0.001 && method === 'oj') notes.push({ level: '', text: 'F = ' + F(Fv, 2) + ' (default in the Liang et al. paper is 1.3; GRDC uses 1.33).' });
    if (tot > 12 && method === 'oj') notes.push({ level: 'warn', text: 'A very large rate. Gypsum above 10 t/ha is rarely economic and has produced benefits only in trials; test with the incubation method or a strip trial first.' });
    out.push('<section class="card"><h3>Good to know</h3>' + SC.notes(notes) + '</section>');

    /* comparison */
    var cmp = [
      { label: 'Oster & Jayawardane, your settings', v: tot, sel: method === 'oj' },
      { label: 'GRDC settings (F 1.33, target ESP 3)', v: grdc },
      { label: 'Back Paddock SoilMate-style (ESP 6, F\u22481.6)', v: sm },
      { label: 'NSW DPI ESP rule of thumb', v: ruleR.lo, hi: ruleR.hi !== ruleR.lo ? ruleR.hi : 0, sel: method === 'rule' },
      { label: 'Incubation test (Liang et al. 2022)', v: incRate, na: 'enter 3+ test pairs', sel: method === 'inc' }
    ];
    out.push('<section class="card"><h3>Compare methods (layer 1)</h3>' + SC.bars(cmp, 't/ha', 1) +
      '<p class="hint">The ESP-based equations scale directly with the ESP gap, CEC and target. They can under-predict where the soil disperses at low ESP and low salinity, and over-predict in saline subsoils where salt already flocculates the clay (Liang et al. 2022). The rule of thumb is a fixed band, not soil-specific.</p></section>');

    /* lime blend */
    var b = G.blend(N('ph'));
    if (b && main > 0) {
      out.push('<section class="card"><h3>Gypsum or a gypsum-lime blend?</h3><p>' + SC.esc(b.text) + (b.lime > 0 ? ' Lime supplying the same calcium is ' + F(main * G.LIME_PER_GYPSUM, 1) + ' t/ha (gypsum rate x 0.58); the blend is untested in most trials, so treat it as an option to trial (GRDC).' : '') + '</p></section>');
    }
    out.push('<section class="card"><h3>Working</h3><div class="work">' + SC.esc(work.join('\n')) + '</div></section>');
    out.push('<section class="card disclaimer"><p><b>Prototype for review.</b> Estimates from published methods, not a recommendation for your paddock. Confirm with a laboratory analysis (exchangeable cations, EC, pH, organic carbon), a direct dispersion test (Emerson, ASWAT or incubation) and your agronomist. Items needing expert sign-off are listed in the README.</p>' +
      '<p>Sources: Oster &amp; Jayawardane (1998); GRDC Dispersive Soil Manual (McKenzie &amp; Bryce 2023); Liang et al. (2022) Soil Research 10.1071/SR21177; Vic CCMA Brown Book; SoilsWest Soil Quality; Back Paddock. Not endorsed by these organisations. <a href="https://github.com/LukeMosley/soil-calculators" target="_blank" rel="noopener">Methods and code</a>.</p></section>');
    $('out').innerHTML = out.join('');
    $('sticky-main').textContent = main > 0 ? 'Gypsum: ' + (mainRange && mainRange.lo !== mainRange.hi ? mainRange.lo + '-' + mainRange.hi : F(main, 1)) + ' t/ha' : 'Gypsum: none needed by ESP';
  }

  $('btn-reset').addEventListener('click', SC.reset);
  $('btn-link').addEventListener('click', function () { SC.copyLink(this); });
  $('btn-print-mob').addEventListener('click', function () { window.print(); });
  SC.init(render);
})();
