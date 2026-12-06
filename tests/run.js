/* Run with:  node tests/run.js
   Checks the calculators against worked examples published in the cited sources. */
'use strict';
const L = require('../docs/lime/lime-core.js');
const G = require('../docs/gypsum/gypsum-core.js');
let pass = 0, fail = 0;
function near(name, got, want, tol, src) {
  const ok = Math.abs(got - want) <= tol;
  (ok ? pass++ : fail++);
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ': got ' + got.toFixed(3) + ', expected ' + want + ' (±' + tol + ') [' + src + ']');
}

console.log('--- Gypsum ---');
near('GRDC dispersive soil manual worked example', G.oj({ F: 1.33, depthM: 0.15, bd: 1.3, cec: 200, cecUnit: 'mmol', espI: 10, espF: 3, purityPct: 80 }).product, 3.9, 0.02, 'GRDC Northern Region Dispersive Soil Manual 2023');
near('Same example, CEC entered as cmol(c)/kg', G.oj({ F: 1.33, depthM: 0.15, bd: 1.3, cec: 20, cecUnit: 'cmol', espI: 10, espF: 3, purityPct: 80 }).product, 3.9, 0.02, 'unit conversion');
near('Lime equivalent of 3.9 t gypsum (GRDC rounds to 2.3)', 3.9 * G.LIME_PER_GYPSUM, 2.3, 0.05, 'GRDC manual');
const paper = [ // Liang et al. 2022 Table 1 (F 1.3, BD 1.5, target ESP 5, 0.1 m): [name, ESP, CEC mmol, published t/ha]
  ['BIL 2 20-30 cm', 7.0, 160, 0.5], ['BIL 4 30-50 cm', 14, 196, 2.8], ['GLV 1 0-10 cm', 11, 83, 0.9],
  ['GLV 1 45-80 cm', 33, 194, 8.9], ['GLV 2 0-10 cm', 7.0, 84, 0.3], ['GLV 2 45-80 cm', 33, 148, 6.9], ['BIL 2 0-10 cm', 4.8, 194, 0], ['BIL 4 0-10 cm', 4.5, 163, 0]];
paper.forEach(r => near('Liang et al. 2022 Table 1, ' + r[0], G.oj({ F: 1.3, depthM: 0.1, bd: 1.5, cec: r[2], cecUnit: 'mmol', espI: r[1], espF: 5, purityPct: 100 }).product, r[3], 0.25, 'Soil Research 10.1071/SR21177 (published values use unrounded ESP/CEC)'));
near('Incubation GR, BIL 2 topsoil (10 NTU)', G.incubationRate(1.189, 4.0443, 10), 1.3, 0.05, 'Liang et al. 2022 Fig 2 / Table 4');
near('Incubation GR, BIL 2 subsoil (10 NTU)', G.incubationRate(0.667, 4.0382, 10), 2.5, 0.05, 'Liang et al. 2022 Fig 2 / Table 4');
(function () { // fit recovers a known curve
  const pts = [1, 5, 20, 80, 300].map(n => ({ ntu: n, rate: -0.9 * Math.log(n) + 4.2 }));
  const f = G.incubationFit(pts);
  near('Incubation fit recovers m', f.m, 0.9, 1e-6, 'self-check'); near('Incubation fit recovers c', f.c, 4.2, 1e-6, 'self-check');
})();
near('F at final ESP 5', G.fAuto(5), 1.3, 1e-9, 'Gypsy manual / Oster & Jayawardane'); near('F at final ESP 15', G.fAuto(15), 1.1, 1e-9, 'Gypsy manual');
near('ESP from cations (Na 3 of 16 cmol/kg)', G.espFromCations({ ca: 8, mg: 4, k: 1, na: 3, acid: 0 }).esp, 18.75, 0.01, 'Vic CCMA Brown Book Fig 3 (3/16)');
const sm = { 5: [0.3, 0.6, 1.3, 2.1], 10: [0.6, 1.2, 2.7, 4.1], 20: [1.2, 2.4, 5.3, 8.3], 40: [2.4, 4.7, 10.6, 16.5], 60: [3.5, 7.1, 15.9, 24.8] };
let worst = 0;
Object.keys(sm).forEach(c => [8, 10, 15, 20].forEach((e, i) => { worst = Math.max(worst, Math.abs(G.soilMateEquivalent(+c, e, 0.1, 1.5, 70) - sm[c][i])); }));
near('SoilMate table vs O&J with F=1.6 (worst cell error, t/ha)', worst, 0, 0.35, 'Back Paddock / Making More From Sheep Table 6.7');
near('Rule of thumb ESP>10 (t/ha)', G.ruleOfThumb(12).lo, 5, 0, 'NSW DPI via Vic CCMA'); near('Blend pH 5.0 gypsum share %', G.blend(5.0).gypsum, 50, 0, 'GRDC manual');

console.log('--- Lime ---');
near('Acid Soils SA fact sheet: sandy loam 4.8 -> 5.5', L.recovery('sa', { texture: 'sandy loam', ph: [4.8], targets: [5.5] }).pure, 2.1, 0.001, 'Acid Soils SA fact sheet');
near('Lime Cheque low-OC cut (sandy loam, OC<0.7%)', L.recovery('sa', { texture: 'sandy loam', ph: [4.8], targets: [5.5], ocPct: 0.5 }).pure, 1.575, 0.001, 'Lime Cheque (25% cut)');
near('ENV, 82.8/11.2/6.0, NV 88 (east system)', L.envFromFractions('east', [82.8, 11.2, 6.0], 88), 79.3, 0.05, 'Acid Soils SA, Lime sources and quality in SA');
near('NV 60% lime for 2 t/ha at 100%', L.productRate(2, 60), 3.33, 0.01, 'Acid Soils SA fact sheet');
near('NSW Table 11, ECEC 5, pH 4.7 -> 5.2', L.nswLime(5, 4.7, 5.2), 1.1, 0.001, 'NSW DPI Agfact AC.19 (2005)');
near('NSW Table 11, ECEC 5, pH 4.7 -> 5.5', L.nswLime(5, 4.7, 5.5), 1.8, 0.001, '1.1 + 0.7');
near('NSW Table 11, ECEC 10, pH 4.0 -> 5.2', L.nswLime(10, 4.0, 5.2), 8.7, 0.001, 'NSW DPI Agfact AC.19 (2005)');
near('NSW Table 11, ECEC 15, pH 4.3 -> 5.2', L.nswLime(15, 4.3, 5.2), 6.7, 0.001, 'NSW DPI Agfact AC.19 (2005)');
near('Conversion pHw 6.0 -> CaCl2 (-0.8)', L.toCaCl2(6.0, 'water', 'o08'), 5.2, 1e-9, 'NSW DPI Understanding soil pH');
const ma = (rain, tex) => L.maintenance({ crop: 'cereal', yieldT: 4, rain, texture: tex, fert: [{ type: 'map', kgProduct: 80 }, { type: 'urea', kgProduct: 240 }], years: 5 }).totalT / 0.9;
near('DPIRD 5-yr maintenance, sand, 325-450 mm, 4 t/ha wheat, 120 kg N (90% NV)', ma('325-450 mm', 'sand'), 1.9, 0.05, 'DPIRD/SoilsWest (Butler 2025)');
const lo = ma('325-450 mm', 'loam');
near('Same, loam (published 0.8; known difference, see README)', lo, 0.95, 0.02, 'our model; DPIRD publishes 0.8');
near('WA iLime layers, sandy loam pH 4.8/4.4/4.5 (hand calc)', L.recovery('wa', { texture: 'sandy loam', ph: [4.8, 4.4, 4.5], targets: [5.5, 4.8, 4.8] }).pure, 0.7 / 0.57 + 0.4 / 0.57 + 0.3 / 0.57, 1e-9, 'Helyar & Porter via iLime technical notes');
near('pH buffer capacity, OC 1.0, clay 12.2, BD 1.4, 4.7 -> 5.2 (hand calc)', L.recovery('phbc', { texture: 'sandy loam', ph: [4.7], targets: [5.2], ocPct: 1.0, clayPct: 12.2, bd: 1.4 }).pure, (0.955 + 0.011 * 12.2) * 1.4 * 0.5, 1e-9, 'Aitken et al. 1990 via LimeAssist');
const cs = L.costSources(2, 10, [{ name: 'A', quality: 80, price: 30, km: 100 }], { freightPerTKm: 0.2, spreadPerT: 10 })[0];
near('Cost per ha: 2 t pure, ENV 80, $30 + 100 km x $0.20 + $10 spreading (placeholder inputs)', cs.perHa, 2.5 * 60, 1e-9, 'arithmetic check');
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
