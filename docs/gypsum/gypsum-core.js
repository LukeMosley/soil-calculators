/* Gypsum requirement calculations for sodic / dispersive soils in Australia.
   Pure functions, no DOM. Browser: window.GypsumCore. Node: require().
   Items marked DRAFT need expert sign-off. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GypsumCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Oster & Jayawardane (1998) gypsum requirement, as used by GRDC (McKenzie & Bryce 2023, modified by Bennett et al. 2022)
     and by Liang, Rengasamy, Scott & Mosley (2022, Soil Research 10.1071/SR21177), Eqn 1:
        GR (t/ha) = 0.0086 x F x D x BD x CEC x (ESPi - ESPf) / P
     F = Ca-Na exchange inefficiency factor, D = depth (m), BD = bulk density (t/m3), CEC in mmol(c)/kg,
     P = gypsum purity as a fraction. (CEC in cmol(c)/kg, the usual lab unit, is multiplied by 10.) */
  function oj(o) {
    var cecMmol = o.cecUnit === 'mmol' ? o.cec : o.cec * 10;
    var d = Math.max(0, o.espI - o.espF);
    var pure = 0.0086 * o.F * o.depthM * o.bd * cecMmol * d;
    return { pure: pure, product: pure / (o.purityPct / 100), deltaESP: d };
  }

  /* Oster & Jayawardane F: 1.1 for a final ESP of 15 up to 1.3 for a final ESP of 5 (Gypsy manual, Nelson et al. 2000, citing Oster & Jayawardane 1998). */
  function fAuto(espF) { return Math.max(1.1, Math.min(1.3, 1.3 - 0.02 * (espF - 5))); }

  /* CEC and ESP from exchangeable cations (all cmol(c)/kg): CEC = Ca + Mg + K + Na + exchangeable acidity; ESP = 100 Na / CEC (Gypsy manual 2.7). */
  function espFromCations(c) {
    var cec = (c.ca || 0) + (c.mg || 0) + (c.k || 0) + (c.na || 0) + (c.acid || 0);
    return { cec: cec, esp: cec > 0 ? 100 * (c.na || 0) / cec : NaN };
  }

  /* Liang et al. (2022) incubation test: GR = -m ln(turbidity target) + c, fitted to (gypsum rate, leachate turbidity) pairs. */
  function incubationFit(points) {
    var p = points.filter(function (q) { return q.ntu > 0 && isFinite(q.rate); });
    if (p.length < 3) return null;
    var n = p.length, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    p.forEach(function (q) { var x = Math.log(q.ntu), y = q.rate; sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; });
    var den = n * sxx - sx * sx; if (!den) return null;
    var slope = (n * sxy - sx * sy) / den, c = (sy - slope * sx) / n;
    var ssTot = syy - sy * sy / n, ssRes = 0;
    p.forEach(function (q) { var e = q.rate - (slope * Math.log(q.ntu) + c); ssRes += e * e; });
    return { m: -slope, c: c, r2: ssTot > 0 ? 1 - ssRes / ssTot : NaN };
  }
  function incubationRate(m, c, target) { return Math.max(0, -m * Math.log(target) + c); }

  /* ESP band rule of thumb: NSW DPI (via Victorian CCMA Brown Book): ESP 5-10 -> 2-5 t/ha; ESP > 10 -> 5 t/ha. Southern Vic typical 2.5 t/ha every 3-5 years. */
  function ruleOfThumb(espI) {
    if (espI > 10) return { lo: 5, hi: 5 };
    if (espI > 5) return { lo: 2, hi: 5 };
    return { lo: 0, hi: 0 };
  }

  /* Back Paddock SoilMate-style table: target ESP 6, 10 cm, BD 1.5, 70% purity. Their published table (Table 6.7, Making More From Sheep)
     is reproduced to within rounding by the Oster & Jayawardane equation with F = 1.6 (our back-calculation; DRAFT, comparison only). */
  function soilMateEquivalent(cecCmol, espI, depthM, bd, purityPct) {
    return oj({ F: 1.6, depthM: depthM, bd: bd, cec: cecCmol, cecUnit: 'cmol', espI: espI, espF: 6, purityPct: purityPct }).product;
  }

  /* Gypsum-lime blend guidance (GRDC Northern Region Dispersive Soil Manual, after Abbott & McKenzie 1996).
     Lime supplying the same calcium = gypsum rate x 0.58. */
  function blend(phCa) {
    if (!isFinite(phCa)) return null;
    if (phCa > 6.5) return { gypsum: 100, lime: 0, text: 'pH above 6.5: use all gypsum (lime will not help on alkaline soil).' };
    if (phCa >= 5.4) return { gypsum: 75, lime: 25, text: 'pH 5.4 to 6.5: about 75:25 gypsum to lime.' };
    if (phCa >= 4.8) return { gypsum: 50, lime: 50, text: 'pH 4.8 to 5.3: about 50:50 gypsum to lime.' };
    return { gypsum: 0, lime: 100, text: 'pH below 4.8: use lime for the calcium (and the acidity); rate worked out as above.' };
  }
  var LIME_PER_GYPSUM = 0.58;

  /* Screening: will gypsum help? Based on GRDC Dispersive Soil Manual, Vic CCMA Brown Book 07, Soil Quality (SoilsWest) Book 8. */
  function screen(s) {
    var reasons = [], level = 'unknown', esi = (s.ec > 0 && s.espI > 0) ? s.ec / s.espI : NaN;
    var disp = s.dispersion; // 'notest' | 'none' | 'remould' | 'partial' | 'strong'
    if (disp === 'none') { level = 'low'; reasons.push({ level: 'warn', text: 'The aggregate does not disperse even after remoulding, so gypsum is unlikely to improve structure.' }); }
    else if (disp === 'remould') { level = 'moderate'; reasons.push({ level: '', text: 'Disperses only after moist remoulding: gypsum may help once the soil is cultivated or disturbed.' }); }
    else if (disp === 'partial') { level = 'moderate'; reasons.push({ level: '', text: 'Partly disperses: a gypsum response is possible.' }); }
    else if (disp === 'strong') { level = 'high'; reasons.push({ level: 'ok', text: 'The aggregate disperses strongly: a gypsum response is likely.' }); }
    else if (s.espI > 6) { level = 'moderate'; reasons.push({ level: 'warn', text: 'No dispersion test entered. ESP alone cannot confirm a response: soils with ESP above 6 do not always disperse (GRDC; Soil Quality). Do an Emerson or ASWAT test before spending money.' }); }
    else if (s.espI > 0) { level = 'low'; reasons.push({ level: 'warn', text: 'ESP is below the sodic threshold of 6 and no dispersion test was entered. Non-sodic soils can still disperse if salinity and organic carbon are low, so test it.' }); }
    if (s.clayPct > 0 && s.clayPct < 15) reasons.push({ level: 'warn', text: 'Soils with under 15% clay show little response to gypsum (Vic CCMA Brown Book).' });
    if (isFinite(esi) && esi < 0.05) reasons.push({ level: s.espI < 6 ? 'warn' : '', text: 'Electrochemical stability index (EC1:5 / ESP) is ' + esi.toFixed(3) + ' (below 0.05 suggests dispersive; below 0.02 strongly). Low salinity means little flocculating electrolyte.' });
    else if (isFinite(esi) && esi >= 0.05 && s.espI > 6) reasons.push({ level: 'ok', text: 'EC1:5 / ESP is ' + esi.toFixed(3) + ': enough salt may keep the soil flocculated, so it might not disperse in the field (GRDC).' });
    if (s.ph > 8.5) reasons.push({ level: 'warn', text: 'pH above 8.5: gypsum can lower pH a little in highly alkaline soil with low carbonate, but alkaline sodic soils often have high pH from sodium carbonate and carbonates complicate the response. Confirm with an incubation or dispersion test (SoilsWest Book 8; GRDC).' });
    if (s.slaking) reasons.push({ level: 'warn', text: 'Crusting from slaking (low organic carbon) rather than dispersion is not fixed by gypsum: build organic matter and reduce tillage (Vic CCMA).' });
    if (s.subsoil) reasons.push({ level: 'warn', text: 'Sodic subsoil that is not disturbed is very hard to treat from the surface; consider deep ripping / incorporation, and note responses can be short-lived (Vic CCMA; Making More From Sheep).' });
    return { level: level, reasons: reasons, esi: esi };
  }

  function applications(total, maxPerApp) {
    if (!maxPerApp || total <= maxPerApp) return { n: total > 0 ? 1 : 0, each: total };
    var n = Math.ceil(total / maxPerApp - 1e-9);
    return { n: n, each: total / n };
  }

  return { oj: oj, fAuto: fAuto, espFromCations: espFromCations, incubationFit: incubationFit, incubationRate: incubationRate,
           ruleOfThumb: ruleOfThumb, soilMateEquivalent: soilMateEquivalent, blend: blend, LIME_PER_GYPSUM: LIME_PER_GYPSUM,
           screen: screen, applications: applications };
});
