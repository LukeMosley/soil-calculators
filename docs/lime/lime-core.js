/* Lime requirement calculations for Australian soils.
   Pure functions, no DOM. Works in the browser (window.LimeCore) and in Node (require).
   Every constant carries its source; items marked DRAFT need expert sign-off (see README / design report). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LimeCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TEXTURES = ['sand', 'loamy sand', 'sandy loam', 'loam', 'clay loam', 'clay'];

  /* Acid Soils Southern Region (PIRSA/GRDC) fact sheet "Lime and lime quality for acid soils" and Lime Cheque (2020):
     tonnes of 100% NV lime per pH unit per 10 cm. Lime Cheque has no 'clay' class: clay = 4 is a DRAFT placeholder. */
  var SA_FACTOR = { 'sand': 2, 'loamy sand': 2, 'sandy loam': 3, 'loam': 4, 'clay loam': 4, 'clay': 4 };
  var SA_LOW_OC = { 'sand': 0.5, 'loamy sand': 0.5, 'sandy loam': 0.7, 'loam': 1.2, 'clay loam': 1.2, 'clay': 1.2 }; // % OC below which rate is cut 25% (fact sheet: sand <0.5, sandy loam <0.7, clay <1.2)

  /* iLime technical notes (DPIRD 2019): conversion factor (pH units per t/ha, per 10 cm layer); loamy sand is interpolated (DRAFT). */
  var WA_FACTOR = { 'sand': 0.67, 'loamy sand': 0.62, 'sandy loam': 0.57, 'loam': 0.47, 'clay loam': 0.37, 'clay': 0.26 };
  var WA_TARGETS = [5.5, 4.8, 4.8];

  /* LimeAssist (Southern Farming Systems 2026) Table 1: clay % and bulk density used for each texture at 0-10 cm. */
  var LA_TEX = {
    'sand': { clay: 5.0, bd: 1.4 }, 'loamy sand': { clay: 9.1, bd: 1.4 }, 'sandy loam': { clay: 12.2, bd: 1.4 },
    'loam': { clay: 18.9, bd: 1.4 }, 'clay loam': { clay: 29.9, bd: 1.3 }, 'clay': { clay: 41.3, bd: 1.3 }
  };

  /* NSW DPI Agfact AC.19 (3rd ed. 2005) Table 11: t/ha fine limestone (NV>95) to lift the top 10 cm to pH(CaCl2) 5.2,
     from starting pH 4.0 / 4.3 / 4.7; last column = extra to go from 5.2 to 5.5. DRAFT: confirm against the 4th edition (2021). */
  var NSW_ROWS = [ // ecec, from4.0, from4.3, from4.7, 5.2->5.5
    [1, 1.6, 0.8, 0.3, 0.2], [2, 2.4, 1.2, 0.5, 0.4], [3, 3.5, 1.7, 0.7, 0.5], [4, 3.9, 2.1, 0.9, 0.6],
    [5, 4.7, 2.5, 1.1, 0.7], [6, 5.5, 3.0, 1.2, 0.8], [7, 6.3, 3.3, 1.4, 1.0], [8, 7.1, 3.8, 1.6, 1.1],
    [9, 7.9, 4.2, 1.8, 1.2], [10, 8.7, 4.6, 1.9, 1.3], [15, 12.5, 6.7, 2.8, 1.9]
  ];

  /* Leaching % of fertiliser/legume N by rainfall class and texture: Acid Soils SA Maintenance Lime Rate Calculator (PIRSA, 2019);
     the <325, 325-450 and >750 rows match DPIRD iLime. */
  var RAIN_CLASSES = ['<325 mm', '325-450 mm', '450-550 mm', '550-750 mm', '>750 mm'];
  var LEACH = {
    '<325 mm':   { 'sand': 0.50, 'loamy sand': 0.40, 'sandy loam': 0.30, 'loam': 0.10, 'clay loam': 0.00, 'clay': 0.00 },
    '325-450 mm':{ 'sand': 0.65, 'loamy sand': 0.57, 'sandy loam': 0.45, 'loam': 0.25, 'clay loam': 0.05, 'clay': 0.00 },
    '450-550 mm':{ 'sand': 0.75, 'loamy sand': 0.68, 'sandy loam': 0.50, 'loam': 0.30, 'clay loam': 0.10, 'clay': 0.00 },
    '550-750 mm':{ 'sand': 0.80, 'loamy sand': 0.70, 'sandy loam': 0.60, 'loam': 0.40, 'clay loam': 0.20, 'clay': 0.00 },
    '>750 mm':   { 'sand': 0.95, 'loamy sand': 0.85, 'sandy loam': 0.75, 'loam': 0.55, 'clay loam': 0.35, 'clay': 0.15 },
    'saturated': { 'sand': 0.95, 'loamy sand': 0.85, 'sandy loam': 0.75, 'loam': 0.55, 'clay loam': 0.35, 'clay': 0.15 }
  };
  /* kg lime (CaCO3) equivalent removed per tonne of product: Acid Soils SA maintenance calculator / DPIRD (Butler 2025). */
  var CROPS = {
    cereal: { label: 'Cereal grain', kgPerT: 9, nFixPerT: 0 },
    grainlegume: { label: 'Grain legume (lupin, pulse)', kgPerT: 20, nFixPerT: 30 },
    oilseed: { label: 'Oilseed (canola)', kgPerT: 2, nFixPerT: 0 },
    pasture0: { label: 'Pasture, grass only (t DM/ha)', kgPerT: 1, nFixPerT: 0 },
    pasture40: { label: 'Pasture, 40% legume (t DM/ha)', kgPerT: 2, nFixPerT: 8 },
    pasture60: { label: 'Pasture, 60% legume (t DM/ha)', kgPerT: 3, nFixPerT: 15 },
    pasture80: { label: 'Pasture, 80% legume (t DM/ha)', kgPerT: 4, nFixPerT: 20 },
    lucernehay: { label: 'Lucerne hay', kgPerT: 70, nFixPerT: 20 },
    oathay: { label: 'Export oaten hay', kgPerT: 25, nFixPerT: 0 },
    cloverhay: { label: 'Clover hay', kgPerT: 40, nFixPerT: 20 }
  };
  /* kg lime per kg N applied: [no nitrate leaching, 100% leached]; acidity = lo + (hi - lo) x leaching. */
  var FERTS = {
    none: { label: 'None', nPct: 0, lo: 0, hi: 0 },
    urea: { label: 'Urea (46% N)', nPct: 46, lo: 0, hi: 3.6 },
    an: { label: 'Ammonium nitrate (34% N)', nPct: 34, lo: 0, hi: 3.6 },
    uan: { label: 'UAN (30% N)', nPct: 30, lo: 0, hi: 3.6 },
    dap: { label: 'DAP (18% N)', nPct: 18, lo: 1.8, hi: 5.4 },
    map: { label: 'MAP (10% N)', nPct: 10, lo: 3.6, hi: 7.2 },
    soa: { label: 'Sulphate of ammonia (21% N)', nPct: 21, lo: 3.6, hi: 7.2 }
  };

  /* ---------- helpers ---------- */
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function lerp(x, x0, x1, y0, y1) { return x1 === x0 ? y0 : y0 + (y1 - y0) * (x - x0) / (x1 - x0); }

  /* pH conversion to CaCl2. mode: 'cacl2' | 'water'; conv: 'o08' (NSW DPI) | 'o07' (Agriculture Victoria, WA Soil Quality) | 'wareg' | 'custom' */
  function toCaCl2(ph, mode, conv, custom) {
    if (!isFinite(ph)) return NaN;
    if (mode !== 'water') return ph;
    if (conv === 'o07') return ph - 0.7;
    if (conv === 'wareg') return 0.918 * ph - 0.3556; // Relationship between pH measured in water and CaCl2, SW Australia (Commun. Soil Sci. Plant Anal. 1998)
    if (conv === 'custom') return ph - (isFinite(custom) ? custom : 0.8);
    return ph - 0.8;
  }

  /* Effective neutralising value from sieve fractions. system 'east' (NSW/Vic/SA: <0.3 mm 100%, 0.3-0.85 60%, >0.85 10%; NSW Fertilisers Regulation 1997 cl.4)
     or 'wa' (soilquality.org.au Lime Comparison: <0.5 mm 100%, 0.5-1.0 50%, >1.0 20%; Cregan et al. 1989). fr = [fine, medium, coarse] %. */
  function envFromFractions(system, fr, nv) {
    var f = system === 'wa' ? [1, 0.5, 0.2] : [1, 0.6, 0.1];
    var tot = fr[0] + fr[1] + fr[2];
    if (!tot) return NaN;
    return nv * (f[0] * fr[0] + f[1] * fr[1] + f[2] * fr[2]) / tot;
  }

  /* ---------- NSW table ---------- */
  function nswRow(ecec) {
    var e = Math.max(0.01, ecec), i;
    if (e >= 15) { var r = NSW_ROWS[NSW_ROWS.length - 1], k = e / 15; return [r[1] * k, r[2] * k, r[3] * k, r[4] * k]; }
    if (e <= 1) { var r0 = NSW_ROWS[0]; return [r0[1] * e, r0[2] * e, r0[3] * e, r0[4] * e]; }
    for (i = 0; i < NSW_ROWS.length - 1; i++) if (e <= NSW_ROWS[i + 1][0]) break;
    var a = NSW_ROWS[i], b = NSW_ROWS[i + 1], out = [];
    for (var j = 1; j <= 4; j++) out.push(lerp(e, a[0], b[0], a[j], b[j]));
    return out;
  }
  function nswLime(ecec, ph, target) {
    var row = nswRow(ecec), t = Math.min(target, 5.5);
    function L(p) { // t/ha to lift from p to 5.2
      if (p >= 5.2) return 0;
      var xs = [4.0, 4.3, 4.7, 5.2], ys = [row[0], row[1], row[2], 0];
      if (p <= 4.0) return ys[0] + (ys[0] - ys[1]) / 0.3 * (4.0 - p); // extrapolated below the table (DRAFT)
      for (var i = 0; i < 3; i++) if (p <= xs[i + 1]) return lerp(p, xs[i], xs[i + 1], ys[i], ys[i + 1]);
      return 0;
    }
    function E(x) { return x <= 5.2 ? 0 : row[3] * (clamp(x, 5.2, 5.5) - 5.2) / 0.3; }
    if (ph >= t) return 0;
    if (t <= 5.2) return Math.max(0, L(ph) - L(t));
    return Math.max(0, L(ph) + E(t) - E(ph));
  }

  /* ---------- recovery lime, one method ---------- */
  function ocClassFrom(inp) {
    if (isFinite(inp.ocPct)) {
      if (inp.ocPct > 2) return 'high';
      if (inp.ocPct < (SA_LOW_OC[inp.texture] || 1)) return 'low';
      return 'typical';
    }
    return inp.ocClass || 'typical';
  }

  /* inp: {method, texture, ph:[l1,l2,l3] (CaCl2), targets:[t1,t2,t3], ocPct, ocClass, clayPct, bd, gravelPct, ecec, labLR, applyOneThird}
     returns {method, pure (t/ha 100% NV), layers[], capPure, work[], warnings[]} */
  function recovery(method, inp) {
    var tex = inp.texture, res = { method: method, layers: [], pure: 0, capPure: null, work: [], warnings: [] };
    var oc = ocClassFrom(inp), i;
    var targets = inp.targets || [5.5, 4.8, 4.8], phs = inp.ph || [];
    if (method === 'sa') {
      var f = SA_FACTOR[tex], names = ['0-10 cm', '10-20 cm', '20-30 cm'];
      for (i = 0; i < 3; i++) {
        if (!isFinite(phs[i]) || !isFinite(targets[i])) continue;
        var d = Math.max(0, targets[i] - phs[i]);
        var r = d * f * (oc === 'low' ? 0.75 : 1);
        res.layers.push({ name: names[i], ph: phs[i], target: targets[i], pure: r });
        res.work.push(names[i] + ': (' + targets[i].toFixed(1) + ' - ' + phs[i].toFixed(1) + ') x ' + f + ' t/ha per pH unit' + (oc === 'low' ? ' x 0.75 (low organic carbon)' : '') + ' = ' + r.toFixed(2) + ' t/ha');
        res.pure += r;
      }
      res.capPure = f; // single application should not exceed 2 / 3 / 4 t/ha of 100% NV (Lime Cheque 'Application rates' sheet)
      if (tex === 'clay') res.warnings.push({ level: 'warn', text: 'Lime Cheque only lists sand, sandy loam, loam and clay loam. For clay we used the loam / clay loam factor (4 t/ha per pH unit). DRAFT: Agriculture Victoria guidance suggests a higher factor for clay.' });
    } else if (method === 'wa') {
      var fw = WA_FACTOR[tex], nm = ['0-10 cm', '10-20 cm', '20-30 cm'], sum = 0;
      for (i = 0; i < 3; i++) {
        if (!isFinite(phs[i]) || !isFinite(targets[i])) continue;
        var dd = Math.max(0, targets[i] - phs[i]), rr = dd / fw;
        rr *= 1 - clamp(inp.gravelPct || 0, 0, 90) / 100;
        res.layers.push({ name: nm[i], ph: phs[i], target: targets[i], pure: rr });
        res.work.push(nm[i] + ': (' + targets[i].toFixed(1) + ' - ' + phs[i].toFixed(1) + ') / ' + fw + (inp.gravelPct ? ' x (1 - ' + inp.gravelPct + '% gravel)' : '') + ' = ' + rr.toFixed(2) + ' t/ha');
        sum += rr;
      }
      if (oc === 'high' && sum > 0) { sum += 0.4; res.work.push('+ 0.4 t/ha because organic carbon is above 2% (iLime)'); }
      res.pure = sum;
      res.warnings.push({ level: '', text: 'WA method: recovery lime for each 10 cm layer to the DPIRD targets (pH 5.5 topsoil, 4.8 subsurface), summed. It assumes the lime is mixed through the layers it is credited to; surface-applied lime treats the subsurface slowly.' });
    } else if (method === 'nsw') {
      if (!(inp.ecec > 0)) { res.na = 'Needs ECEC (effective cation exchange capacity) from your soil test.'; return res; }
      var rn = nswLime(inp.ecec, phs[0], targets[0]);
      res.layers.push({ name: '0-10 cm', ph: phs[0], target: Math.min(targets[0], 5.5), pure: rn });
      res.pure = rn;
      res.work.push('NSW DPI Table 11 (ECEC ' + inp.ecec.toFixed(1) + ' cmol/kg): pH ' + phs[0].toFixed(1) + ' to ' + Math.min(targets[0], 5.5).toFixed(1) + ' = ' + rn.toFixed(2) + ' t/ha of fine limestone (NV > 95)');
      res.capPure = 4; // DRAFT: table key advises splitting the largest rates (3 to 4 t/ha and over)
      if (targets[0] > 5.5) res.warnings.push({ level: 'warn', text: 'The NSW table stops at pH 5.5; the target was capped at 5.5.' });
      if (tex === 'clay') res.warnings.push({ level: 'warn', text: 'NSW notes the table over-estimates lime for cracking clays.' });
    } else if (method === 'phbc') {
      var t = LA_TEX[tex], clay = isFinite(inp.clayPct) ? inp.clayPct : t.clay, bd = isFinite(inp.bd) ? inp.bd : t.bd;
      var oc2 = isFinite(inp.ocPct) ? inp.ocPct : 1.5, assumed = !isFinite(inp.ocPct);
      var bc = (0.955 * oc2 + 0.011 * clay) * bd;
      var p0 = phs[0], tg = targets[0], d1 = Math.max(0, tg - p0), full = d1, third = 0;
      if (inp.applyOneThird !== false && tg > 5.2) { // LimeAssist: requirement falls to one third above pH 5.2
        full = Math.max(0, Math.min(tg, 5.2) - p0); third = Math.max(0, tg - Math.max(p0, 5.2));
      }
      var rp = bc * (full + third / 3);
      res.layers.push({ name: '0-10 cm', ph: p0, target: tg, pure: rp });
      res.pure = rp;
      res.work.push('pH buffer capacity = (0.955 x ' + oc2 + ' % OC + 0.011 x ' + clay + ' % clay) x ' + bd + ' = ' + bc.toFixed(2) + ' t/ha per pH unit');
      res.work.push('Lime = ' + bc.toFixed(2) + ' x (' + full.toFixed(2) + (third ? ' + ' + third.toFixed(2) + ' / 3' : '') + ') = ' + rp.toFixed(2) + ' t/ha');
      if (assumed) res.warnings.push({ level: 'warn', text: 'Organic carbon not entered: assumed 1.5%. This method is very sensitive to it, so enter your Walkley-Black OC.' });
      res.warnings.push({ level: '', text: 'Aitken et al. (1990) equation was calibrated on Queensland soils and over-estimates lime for hydrosols and ferrosols (Dolling et al. 2001).' });
    } else if (method === 'lab') {
      if (!(inp.labLR >= 0) || !isFinite(inp.labLR)) { res.na = 'Enter the lime requirement (t/ha) reported by your laboratory.'; return res; }
      res.pure = inp.labLR; res.layers.push({ name: '0-10 cm', ph: phs[0], target: targets[0], pure: inp.labLR });
      res.work.push('Laboratory buffer-pH lime requirement for 0-10 cm: ' + inp.labLR.toFixed(2) + ' t/ha');
    }
    return res;
  }

  var METHOD_LABELS = {
    sa: 'SA / Vic / Tas: Acid Soils Southern Region (Lime Cheque method)',
    wa: 'WA: DPIRD iLime / Optlime method',
    nsw: 'NSW: NSW DPI Agfact AC.19 table (uses ECEC)',
    phbc: 'Vic: LimeAssist pH buffer capacity equation (uses OC and clay)',
    lab: 'Qld and anywhere: your laboratory buffer-pH lime requirement'
  };
  var STATE_DEFAULT = { SA: 'sa', Vic: 'sa', Tas: 'sa', WA: 'wa', NSW: 'nsw', ACT: 'nsw', Qld: 'lab', NT: 'lab' };

  /* ---------- quality, splits, costs ---------- */
  function productRate(pure, qualityPct) { return qualityPct > 0 ? pure * 100 / qualityPct : NaN; }

  function applications(pure, capPure) {
    if (!capPure || pure <= capPure) return { n: pure > 0 ? 1 : 0, each: pure };
    var n = Math.ceil(pure / capPure - 1e-9);
    return { n: n, each: pure / n };
  }

  /* sources: [{name, quality (NV or ENV %), price ($/t at pit), km}], opts {freightPerTKm, spreadPerT}; pure = t/ha 100% NV */
  function costSources(pure, areaHa, sources, opts) {
    return sources.map(function (s) {
      var rate = productRate(pure, s.quality);
      var delivered = (s.price || 0) + (s.km || 0) * (opts.freightPerTKm || 0) + (opts.spreadPerT || 0);
      var hasPrice = isFinite(s.price) && s.price > 0;
      return {
        name: s.name, quality: s.quality, rate: rate, deliveredPerT: delivered, hasPrice: hasPrice,
        perT100: hasPrice ? delivered / (s.quality / 100) : NaN,
        perHa: hasPrice ? rate * delivered : NaN,
        total: hasPrice && areaHa > 0 ? rate * delivered * areaHa : NaN,
        tonnes: areaHa > 0 ? rate * areaHa : NaN
      };
    });
  }

  /* ---------- maintenance lime ---------- */
  /* inp: {crop, yieldT, rain, texture, saturated, fert:[{type,kgProduct}], years}
     kg CaCO3/ha/yr = yield x removal + N-fixed x (3.6 x leaching) + sum(kg N x (lo + (hi-lo) x leaching)). */
  function maintenance(inp) {
    var crop = CROPS[inp.crop] || CROPS.cereal;
    var leach = (LEACH[inp.saturated ? 'saturated' : inp.rain] || LEACH['325-450 mm'])[inp.texture];
    var removal = (inp.yieldT || 0) * crop.kgPerT;
    var nFixed = (inp.yieldT || 0) * crop.nFixPerT, legume = nFixed * 3.6 * leach;
    var ferts = (inp.fert || []).map(function (f) {
      var F = FERTS[f.type] || FERTS.none, kgN = (f.kgProduct || 0) * F.nPct / 100;
      return { type: f.type, label: F.label, kgN: kgN, kgLime: kgN * (F.lo + (F.hi - F.lo) * leach) };
    });
    var fertTotal = ferts.reduce(function (a, f) { return a + f.kgLime; }, 0);
    var annual = removal + legume + fertTotal;
    return { leach: leach, removal: removal, legume: legume, ferts: ferts, annualKg: annual, years: inp.years || 5, totalT: annual * (inp.years || 5) / 1000 };
  }

  /* ---------- warnings common to all methods ---------- */
  function generalWarnings(inp, res, qual) {
    var w = [], p0 = inp.ph[0], t0 = inp.targets[0];
    if (isFinite(p0) && isFinite(t0)) {
      if (p0 >= t0) w.push({ level: 'ok', text: 'Your topsoil pH (' + p0.toFixed(1) + ') is already at or above the target (' + t0.toFixed(1) + '). No recovery lime is needed for the topsoil; consider maintenance lime and test the layers below 10 cm.' });
      if (t0 > 6.0) w.push({ level: 'warn', text: 'A target above pH 6.0 (CaCl2) risks over-liming and induced zinc, manganese, boron or iron deficiency (NSW DPI AC.19). Check the target suits your crop.' });
      if (p0 < 4.3) w.push({ level: 'bad', text: 'pH below 4.3 (CaCl2) is a high liming priority regardless of aluminium (Agriculture Victoria). Consider incorporating the lime and splitting the application.' });
      if (t0 - p0 > 1) w.push({ level: 'warn', text: 'This needs more than one pH unit of change. Acid Soils SA advises raising pH by no more than about 1 unit per application on sands and sandy loams; split the lime and re-test.' });
    }
    if (!(qual > 0)) w.push({ level: 'bad', text: 'Enter the neutralising value (NV) or effective neutralising value (ENV) of your lime. Rates are for 100% NV lime until you do.' });
    else if (qual < 65) w.push({ level: 'warn', text: 'ENV/NV below 65% is low quality; compare other sources (Acid Soils SA suggests ENV above 65% and NV above 80-90%).' });
    if (inp.convUsed) w.push({ level: 'warn', text: 'Your pH was converted from water to CaCl2 using a rule-of-thumb offset. This is approximate (0.5 to 0.9 units). Ask your lab for pH (CaCl2), which is what every method here is calibrated to.' });
    if (inp.texture === 'sand' || inp.texture === 'loamy sand') {
      if (ocClassFrom(inp) === 'low') w.push({ level: 'warn', text: 'Low organic carbon sands have little buffering and are easily over-limed: re-test a few years after liming.' });
    }
    return w;
  }

  return {
    TEXTURES: TEXTURES, SA_FACTOR: SA_FACTOR, WA_FACTOR: WA_FACTOR, LA_TEX: LA_TEX, NSW_ROWS: NSW_ROWS, LEACH: LEACH, RAIN_CLASSES: RAIN_CLASSES,
    CROPS: CROPS, FERTS: FERTS, METHOD_LABELS: METHOD_LABELS, STATE_DEFAULT: STATE_DEFAULT, WA_TARGETS: WA_TARGETS,
    toCaCl2: toCaCl2, envFromFractions: envFromFractions, nswLime: nswLime, recovery: recovery, productRate: productRate,
    applications: applications, costSources: costSources, maintenance: maintenance, generalWarnings: generalWarnings, ocClassFrom: ocClassFrom
  };
});
