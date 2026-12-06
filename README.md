# Soil amendment calculators (prototype)

Two lightweight, static widgets for the Adelaide University biogeochemistry research group website, designed to sit next to the
[Goyder's Line map](https://github.com/LukeMosley/Goyders_Line):

| Widget | Path | What it does |
|---|---|---|
| Lime rate calculator | `docs/lime/` | Lime for acidic soils, with a **state selector** (SA/Vic/Tas, WA, NSW/ACT, Vic buffer equation, Qld lab result), lime quality (NV/ENV), split applications, cost and supplier comparison, maintenance liming |
| Gypsum rate calculator | `docs/gypsum/` | Gypsum for sodic/dispersive soils: Oster & Jayawardane equation (default), a "will gypsum help?" check, comparison with other methods, incubation-test fit, multi-layer |

Vanilla JS, no build step, no dependencies, no data leaves the browser. Served by GitHub Pages from `main` `/docs`.
Shared look and layout (`docs/assets/soil-calc.css`) follow the Goyder's Line widget: left control panel, numbered steps, simple vs "More options", `?compact` embed option, footer with attribution.

> **Status: prototype for expert review.** Anything marked DRAFT below needs sign-off before the widgets are published as advice.
> The calculators are planning aids, not fertiliser, lime or amelioration recommendations.

## Embed

```html
<iframe src="https://lukemosley.github.io/soil-calculators/lime/" title="Lime rate calculator for Australian acid soils"
        loading="lazy" style="width:100%;height:860px;border:0;display:block"></iframe>

<iframe src="https://lukemosley.github.io/soil-calculators/gypsum/" title="Gypsum rate calculator for sodic soils"
        loading="lazy" style="width:100%;height:860px;border:0;display:block"></iframe>
```

* Add `?compact` to hide the intro text when space is tight (`.../lime/?compact`).
* Every input is stored in the URL, so `.../lime/?state=WA&ph=4.7&texture=sandy%20loam` opens pre-filled and "Copy link to this result" shares a result.
* On phones (under 700 px wide) the panel stacks above the result and a bar at the bottom jumps to it.

## Run the checks

```
node tests/run.js
```

35 checks reproduce worked examples from the cited sources (see below). Serve locally with `python3 -m http.server -d docs`.

## Methods

### Lime (`docs/lime/lime-core.js`)

All methods return t/ha of **pure (100% NV) lime** for the layers entered, then divide by the lime's NV (or ENV) to give product tonnes.
pH must be CaCl<sub>2</sub>; water pH is converted (default subtract 0.8, NSW DPI; options 0.7, and the WA regression 0.918 pH<sub>w</sub> - 0.3556).

| Method key | Used by default for | Equation | Source |
|---|---|---|---|
| `sa` | SA, Vic, Tas | `(target - pH) x factor`, factor 2 / 3 / 4 t/ha per pH unit per 10 cm for sand (and loamy sand) / sandy loam / loam, clay loam (and clay: DRAFT); x 0.75 if organic C is low; single pass should not exceed the factor; split over ~4 years | Acid Soils Southern Region Lime Cheque (2020) and GRDC/PIRSA fact sheet "Lime and lime quality for acid soils" |
| `wa` | WA | per 10 cm layer `(target - pH) / f` with f = 0.67, 0.57, 0.47, 0.37, 0.26 for sand, sandy loam, loam, clay loam, clay (loamy sand 0.62 interpolated: DRAFT); targets 5.5 (0-10 cm), 4.8 (10-20, 20-30 cm); x (1 - gravel); +0.4 t/ha if organic C > 2% | DPIRD iLime Technical Notes v1 (2019), after Helyar & Porter (1989) and Optlime |
| `nsw` | NSW, ACT | lookup/interpolation of ECEC x starting pH to pH 5.2, plus 5.2 to 5.5 increment (limestone NV > 95, 0-10 cm, BD 1.4, 70% dissolves in a year) | NSW DPI Agfact AC.19, 3rd ed. (2005) Table 11 (DRAFT: confirm against the 4th ed., 2021) |
| `phbc` | optional (Vic) | `pHBC = (0.955 OC% + 0.011 clay%) x BD` t/ha per pH unit; lime = pHBC x pH change, with one third of the requirement above pH 5.2 (switchable) | Aitken et al. (1990), Dolling et al. (2001); LimeAssist assumptions paper (Miller, Southern Farming Systems 2026) |
| `lab` | Qld, NT | your laboratory's buffer-pH lime requirement | Queensland soil buffer-pH test (qld.gov.au; soilquality.org.au Soil Acidity Qld) |

Lime quality: `product rate = pure rate x 100 / NV (or ENV)`. ENV from sieve analysis: SA/Vic/NSW (<0.3 mm 100%, 0.3-0.85 mm 60%, >0.85 mm 10%; NSW Fertilisers Regulation 1997 cl 4, Acid Soils SA) or WA soilquality.org.au (<0.5 mm 100%, 0.5-1 mm 50%, >1 mm 20%; Cregan et al. 1989).
Costs: `$/t spread = price + km x freight + spreading`; `$/t of 100% NV = $/t spread / (NV/100)` (Lime Cheque, soilquality.org.au Lime Comparison). No prices are built in.

Maintenance lime: `kg CaCO3/ha/yr = yield x removal factor + N fixed x 3.6 x leaching + sum(kg N x (lo + (hi - lo) x leaching))`,
removal factors (kg lime per tonne: cereal 9, grain legume 20, oilseed 2, pastures 1 to 4, hays 25 to 70), fertiliser acidity (urea/AN/UAN 0 to 3.6, DAP 1.8 to 5.4, MAP/SOA 3.6 to 7.2 kg lime per kg N, no to full leaching) and leaching by rainfall x texture from the Acid Soils SA / PIRSA Maintenance Lime Rate Calculator and DPIRD iLime Technical Notes (Butler 2025, SoilsWest).

### Gypsum (`docs/gypsum/gypsum-core.js`)

```
GR (t/ha of gypsum) = 0.0086 x F x D x BD x CEC x (ESPi - ESPf) / P
```
D depth (m); BD t/m3; CEC mmol(c)/kg (cmol(c)/kg x 10); P purity (fraction); F = 1.1 to 1.3 (Oster & Jayawardane 1998; GRDC uses 1.33; default here 1.3 as in Liang et al. 2022); target ESP 3 (GRDC), 5 (default, as Liang et al. 2022) or 6 (sodic threshold).
Other methods shown for comparison: GRDC settings, a SoilMate-style table (our back-calculation F = 1.6, ESP 6: DRAFT), the NSW DPI ESP band (5-10: 2-5 t/ha; >10: 5 t/ha), and the incubation-test fit of Liang et al. (2022) (`GR = -m ln(NTU target) + c`, target 10 NTU).
The screening panel applies GRDC / Vic CCMA / SoilsWest rules: dispersion test, ESP below 6 can still disperse, EC1:5/ESP < 0.05 (ESI), clay < 15%, slaking, subsoil, pH. Gypsum-lime blends follow GRDC (after Abbott & McKenzie 1996).

## Where the tests come from

`node tests/run.js` reproduces: GRDC worked example (3.9 t/ha), the six sodic soils in Liang et al. 2022 Table 1 (within rounding of published ESP/CEC), the incubation rates in Table 4 (1.3 and 2.5 t/ha), the Acid Soils SA sandy loam example (2.1 t/ha), the ENV example (79.3%), NSW table lookups (1.1, 1.8, 8.7, 6.7 t/ha), the SoilMate table (worst cell 0.05 t/ha), and the DPIRD five-year maintenance example for sand (1.9 t/ha).
**Known difference:** the same DPIRD example for loam is 0.8 t/ha in the publication but 0.95 t/ha here; cause not yet identified (flagged for review).

## Items needing expert sign-off (DRAFT)

1. Default pH water-to-CaCl2 offset (0.8 vs 0.7 vs regression) and the default method per state (Vic defaults to the Acid Soils Southern Region method).
2. Clay factor of 4 t/ha per pH unit in the SA method (Lime Cheque has no clay class) and the interpolated loamy-sand factor in the WA method.
3. NSW Table 11 is from the 2005 edition; the NSW 4-t/ha split cap is our reading of the table key.
4. Whether to apply LimeAssist's "one third of the rate above pH 5.2" by default, and the 4.8 default target for deeper layers (SA sources suggest about 5.0).
5. ENV particle-size systems differ between eastern states and WA; the tool offers both.
6. Gypsum defaults: F = 1.3, target ESP 5, bulk density 1.4, purity 80% and lime NV 90% are placeholders/examples, not recommendations.
7. Multi-layer gypsum is additive (no downward-movement model such as the Gypsy "tipping bucket").
8. Incubation result scaled linearly by layer thickness and by purity (assumption).
9. Maintenance lime uses the Acid Soils SA / DPIRD tables unchanged; acidification from other sources is excluded.
10. Not included: acid sulfate soil lime rates, Qld pH-water buffer calibration, Lime Cheque supplier price list (prices not copied), economics/yield response (LimeAssist, iLime).

## References

* Acid Soils Southern Region (GRDC/PIRSA): https://acidsoilssa.com.au/ (Lime Cheque, Maintenance Lime Rate Calculator, fact sheets)
* DPIRD (WA): iLime Technical Notes (2019) https://www.dpird.wa.gov.au/siteassets/documents/agriculture/tools/ilime-technical-notes.pdf; Butler A (2025) Estimating maintenance lime rates, SoilsWest https://soilqualityknowledgebase.org.au/resources/estimating-maintenance-lime-rates/
* NSW DPI: Soil acidity and liming, Agfact AC.19 (2005; 4th ed. 2021) https://www.dpi.nsw.gov.au/agriculture/soils/guides/soil-acidity/soil-acidity-and-liming-2021-ac.19; Understanding soil pH https://www.dpi.nsw.gov.au/__data/assets/pdf_file/0003/167187/soil-ph.pdf
* LimeAssist: https://limeassist.sfs.org.au/; Miller L. Updated crop, pasture and soil response assumptions to liming (Southern Farming Systems, 2026)
* Soil Quality / SoilsWest: https://soilqualityknowledgebase.org.au/agricultural-lime/; https://soilqualityknowledgebase.org.au/sodic-and-alkaline-soil/; Lime Comparison https://www.soilquality.org.au/calculators/lime_comparison
* Agriculture Victoria: https://agriculture.vic.gov.au/farm-management/soil/soil-acidity
* Aitken RL et al. (1990); Dolling PJ et al. (2001) Soil acidity and acidification, NLWRA; Helyar KR & Porter WM (1989); Cregan PD, Hirth JR & Conyers MK (1989)
* McKenzie DC & Bryce A (2023) Dispersive Soil Manual, GRDC Northern Region https://grdc.com.au/__data/assets/pdf_file/0027/634185/dispersive-soil-manual-grdc-20260305.pdf
* Oster JD & Jayawardane NS (1998) Agricultural management of sodic soils. In Sodic Soils (Sumner & Naidu eds), OUP
* Liang X, Rengasamy P, Scott E, Mosley LM (2022) A simple incubation test for determining soil dispersion and gypsum rates. Soil Research. https://doi.org/10.1071/SR21177
* Nelson et al. (2000) Gypsy: discounted cash flow analysis for application of gypsum to sodic soils under sugarcane, CRC Sugar/BSES/CSIRO
* Vic CCMA Soil Health Brown Book, "Do I need to apply gypsum?" https://soilhealth.ccmaknowledgebase.vic.gov.au/brown_book/07_Gypsum.htm
* Back Paddock (SoilMate) gypsum table, via Making More From Sheep Tool 6.7

## Disclaimer

These calculators give general estimates from published methods and are provided without warranty. They are not a recommendation for any paddock and do not replace an accredited soil test and advice from a qualified agronomist or soil scientist. The authors and Adelaide University accept no liability for decisions made using them. Third-party tools and organisations named here have not endorsed this work.

## Licence

To be confirmed by the repository owner before public release. Source tables are cited from the publications above.
