/**
 * Motor Físico Auditable (Unidades SI) — AERO·LAB
 * Soporta HAWT, VAWT (Darrieus/Helicoidal), Savonius (Arrastre), Vortex Bladeless (VIV),
 * WindLens (DAWT), Aeromine (Bernoulli Estática), BAWT (Venturi en Edificios) y Cometas (AWE).
 */

export const CONSTANTS = {
  P0: 101325,          // Pa (presión estándar nivel del mar)
  T0: 288.15,          // K (15 °C)
  RHO0: 1.225,         // kg/m³ (densidad estándar IEC)
  G: 9.80665,          // m/s²
  RD: 287.058,         // J/(kg·K) constante gas aire seco
  LAPSE_RATE: 0.0065,  // K/m gradiente térmico troposférico
  BETZ_LIMIT: 16 / 27, // ≈ 0.5925926
  HOURS_YEAR: 8760,
  Z_REF: 10,           // m altura estándar anemómetro meteorológico
  CO2_KG_PER_KWH: 0.21 // kg CO₂/kWh mix eléctrico medio UE/España
};

/**
 * Aproximación de Lanczos de alta precisión para la función Gamma Γ(z).
 */
export function gamma(z) {
  const g = 7;
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7
  ];
  if (z < 0.5) {
    return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  }
  const zm = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) {
    x += p[i] / (zm + i);
  }
  const t = zm + g + 0.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, zm + 0.5) * Math.exp(-t) * x;
}

/**
 * Densidad real del aire ρ(h, T) en kg/m³ (ISA + gas ideal).
 */
export function calcAirDensity(altitudeM, tempC) {
  const h = Math.max(0, Math.min(5000, altitudeM));
  const tempK = tempC + 273.15;
  const exponent = CONSTANTS.G / (CONSTANTS.RD * CONSTANTS.LAPSE_RATE);
  const pressurePa = CONSTANTS.P0 * Math.pow(1 - (CONSTANTS.LAPSE_RATE * h) / CONSTANTS.T0, exponent);
  const rho = pressurePa / (CONSTANTS.RD * tempK);
  return {
    rho,
    pressurePa,
    tempK,
    ratioToStd: rho / CONSTANTS.RHO0
  };
}

/**
 * Perfil logarítmico de velocidad de viento v(z) en capa límite neutra.
 * Limita la extrapolación logarítmica suavemente en la capa de Ekman (~350 m).
 */
export function calcHubWindSpeed(vRef10m, hubHeightM, z0) {
  const safeZ0 = Math.max(0.0002, z0);
  const zRef = Math.max(CONSTANTS.Z_REF, safeZ0 * 2.2);
  const zClamped = Math.min(Math.max(hubHeightM, safeZ0 * 2.2), 350);
  const factor = Math.log(zClamped / safeZ0) / Math.log(zRef / safeZ0);
  const vHub = Math.max(0.5, vRef10m * factor);
  return {
    vHub,
    shearFactor: factor,
    effectiveZ: hubHeightM,
    zModel: zClamped,
    zRef
  };
}

/**
 * Parámetros y PDF de Weibull f(v).
 */
export function calcWeibullScale(vMean, k) {
  return vMean / gamma(1 + 1 / k);
}

export function weibullPDF(v, k, c) {
  if (v <= 0 || c <= 0) return 0;
  const vc = v / c;
  return (k / c) * Math.pow(vc, k - 1) * Math.exp(-Math.pow(vc, k));
}

export function calcEnergyPatternFactor(k) {
  return gamma(1 + 3 / k) / Math.pow(gamma(1 + 1 / k), 3);
}

/**
 * Potencia eléctrica instantánea (kW) y techo teórico físico a velocidad v y densidad rho.
 */
export function calcPowerAtWind(turbine, v, rho = CONSTANTS.RHO0) {
  const vEff = turbine.architecture === 'bawt' && turbine.venturiGain
    ? v * turbine.venturiGain
    : v;

  const availableW = 0.5 * rho * turbine.sweptAreaM2 * Math.pow(vEff, 3);
  const availableKW = availableW / 1000;

  // Techo teórico físicamente coherente con cada arquitectura
  let ceilingKW = (availableW * CONSTANTS.BETZ_LIMIT) / 1000;
  let ceilingLabel = 'Límite físico de Betz (16/27 · ½ρAv³)';

  if (turbine.architecture === 'dawt' && turbine.exitAreaM2) {
    ceilingKW = (0.5 * rho * turbine.exitAreaM2 * Math.pow(v, 3) * CONSTANTS.BETZ_LIMIT) / 1000;
    ceilingLabel = `Límite Betz sobre salida brida (A_exit = ${turbine.exitAreaM2} m²)`;
  } else if (turbine.architecture === 'awe') {
    const loydFactor = (2 / 27) * turbine.clWing * Math.pow(turbine.glidingRatioLD, 2);
    ceilingKW = (0.5 * rho * turbine.wingAreaM2 * Math.pow(v, 3) * (2 * loydFactor) * 0.35) / 1000;
    ceilingLabel = 'Techo Loyd (vuelo cruzado · factor ciclo práctico)';
  }

  if (v < turbine.cutInMs || v > turbine.cutOutMs) {
    return { powerKW: 0, cpEff: 0, cpExit: 0, betzKW: ceilingKW, ceilingLabel, availableKW };
  }

  const ratedKW = turbine.ratedPowerKW;
  let powerKW = 0;

  if (turbine.architecture === 'viv') {
    // Vortex Bladeless: envolvente de resonancia aeroelástica (lock-in) + sintonización magnética
    const vOpt = 9.0;
    const sigma = 4.6;
    const resonanceGain = Math.exp(-0.5 * Math.pow((v - vOpt) / sigma, 2));
    const cpLocal = turbine.cpPeak * (0.45 + 0.55 * resonanceGain);
    const rawKW = (availableW * cpLocal * turbine.etaDrive * turbine.etaInverter) / 1000;
    powerKW = Math.min(ratedKW, rawKW);
  } else if (turbine.architecture === 'awe') {
    // Ecuación límite de Loyd (1980) para vuelo cruzado + eficiencia ciclo yo-yo
    const loydFactor = (2 / 27) * turbine.clWing * Math.pow(turbine.glidingRatioLD, 2);
    const loydW = 0.5 * rho * turbine.wingAreaM2 * Math.pow(v, 3) * (2 * loydFactor);
    const practicalFactor = 0.24 * turbine.cycleEfficiency * turbine.etaDrive * turbine.etaInverter;
    const ramp = Math.min(1, Math.pow((v - turbine.cutInMs) / 2.2, 0.85));
    powerKW = Math.min(ratedKW, (loydW * practicalFactor * ramp) / 1000);
  } else if (turbine.architecture === 'savonius') {
    // Savonius: par de arranque suave pero techo de arrastre bajo (TSR < 1)
    const norm = Math.max(0, Math.min(1, (v - turbine.cutInMs) / Math.max(1, turbine.ratedWindMs - turbine.cutInMs)));
    const cpLocal = turbine.cpPeak * (0.55 + 0.45 * Math.sin(norm * Math.PI * 0.72));
    const rawKW = (availableW * cpLocal * turbine.etaDrive * turbine.etaInverter) / 1000;
    const knee = ratedKW / Math.pow(1 + Math.pow(ratedKW / Math.max(rawKW, 1e-6), 4.0), 1 / 4.0);
    powerKW = Math.min(ratedKW, knee);
  } else {
    // HAWT, VAWT sustentación, WindLens (DAWT), Aeromine (Bernoulli) y BAWT
    const vIn = turbine.cutInMs;
    const vR = turbine.ratedWindMs;
    const norm = Math.max(0, Math.min(1, (v - vIn) / Math.max(0.5, vR - vIn)));
    const cpShape = Math.pow(Math.sin(Math.min(1, norm * 1.15) * (Math.PI / 2)), 0.72);
    const cpLocal = turbine.cpPeak * (0.42 + 0.58 * cpShape);
    const mechElecKW = (availableW * cpLocal * turbine.etaDrive * turbine.etaInverter) / 1000;
    const knee = ratedKW / Math.pow(1 + Math.pow(ratedKW / Math.max(mechElecKW, 1e-6), 4.5), 1 / 4.5);
    powerKW = Math.min(ratedKW, knee);
  }

  const baseWindKW = (0.5 * rho * turbine.sweptAreaM2 * Math.pow(v, 3)) / 1000;
  const cpEff = baseWindKW > 1e-6 ? powerKW / baseWindKW : 0;
  const cpExit = turbine.exitAreaM2
    ? (powerKW * 1000) / Math.max(1e-6, 0.5 * rho * turbine.exitAreaM2 * Math.pow(v, 3))
    : cpEff;

  return {
    powerKW,
    cpEff,
    cpExit,
    betzKW: ceilingKW,
    ceilingLabel,
    availableKW: baseWindKW
  };
}

/**
 * Frecuencia de desprendimiento de vórtices de von Kármán (Vortex Bladeless).
 */
export function calcStrouhalFreq(v, diameterM, st = 0.20) {
  return (st * v) / Math.max(0.05, diameterM);
}

/**
 * Velocidad angular del rotor ω (rad/s) y RPM a partir del TSR óptimo.
 */
export function calcRotorKinematics(turbine, v) {
  if (v < turbine.cutInMs || v > turbine.cutOutMs || turbine.tsrOpt <= 0) {
    return { omegaRadS: 0, rpm: 0, tipSpeedMs: 0 };
  }
  const r = turbine.rotorDiameterM / 2;
  const tipSpeedRaw = turbine.tsrOpt * Math.min(v, turbine.ratedWindMs);
  const maxTip = turbine.architecture === 'savonius' ? 16 : turbine.architecture === 'vawt' ? 45 : 88;
  const tipSpeedMs = Math.min(tipSpeedRaw, maxTip);
  const omegaRadS = tipSpeedMs / Math.max(0.2, r);
  const rpm = (omegaRadS * 60) / (2 * Math.PI);
  return { omegaRadS, rpm, tipSpeedMs };
}

/**
 * Simulación anual completa (AEP Catálogo vs. AEP Real + cascada de 7 pasos + economía EUR).
 */
export function simulateTurbine(turbine, site) {
  const {
    vRef = 5.4,
    weibullK = 2.0,
    hubHeightM = turbine.defaultHubHeightM,
    z0 = 0.03,
    altitudeM = 350,
    tempC = 15,
    turbulenceTI = 14,
    yawDeg = 8,
    availabilityPct = 95,
    electricityPriceEur = 0.18
  } = site;

  const minH = turbine.minHubHeightM ?? 6;
  const maxH = turbine.maxHubHeightM ?? 60;
  const clampedHubH = Math.max(minH, Math.min(maxH, hubHeightM));

  const air = calcAirDensity(altitudeM, tempC);
  const shear = calcHubWindSpeed(vRef, clampedHubH, z0);

  // Referencia de catálogo: torre estándar del fabricante en terreno abierto IEC (z0 = 0,03 m) y ρ0 = 1,225 kg/m³
  const stdZ0 = turbine.category === 'utility' ? 0.0005 : 0.03;
  const stdShear = calcHubWindSpeed(vRef, turbine.defaultHubHeightM, stdZ0);
  const vCatalogMean = stdShear.vHub;
  const cCatalog = calcWeibullScale(vCatalogMean, weibullK);

  const vSiteMean = shear.vHub;
  const cSite = calcWeibullScale(vSiteMean, weibullK);

  const dv = 0.25;
  let aepCatalogKWh = 0;
  let aepAfterShearKWh = 0;
  let aepAfterDensityKWh = 0;
  let invLowLoadWeighted = 0;
  let weightSum = 0;

  const curvePoints = [];
  const weibullPoints = [];

  for (let v = 0; v <= 28; v += 0.5) {
    const pStd = calcPowerAtWind(turbine, v, CONSTANTS.RHO0);
    const pSite = calcPowerAtWind(turbine, v, air.rho);
    const pdfSite = weibullPDF(v, weibullK, cSite);
    curvePoints.push({
      v,
      powerCatalogKW: pStd.powerKW,
      powerSiteKW: pSite.powerKW,
      betzKW: pSite.betzKW,
      cpEff: pSite.cpEff,
      cpExit: pSite.cpExit
    });
    weibullPoints.push({
      v,
      pdfSite,
      aepContributionKWh: pSite.powerKW * pdfSite * CONSTANTS.HOURS_YEAR
    });
  }

  for (let v = dv / 2; v <= 35; v += dv) {
    const pdfCat = weibullPDF(v, weibullK, cCatalog);
    const pdfSite = weibullPDF(v, weibullK, cSite);
    const pStdRho = calcPowerAtWind(turbine, v, CONSTANTS.RHO0).powerKW;
    const pRealRho = calcPowerAtWind(turbine, v, air.rho).powerKW;

    aepCatalogKWh += pStdRho * pdfCat * dv * CONSTANTS.HOURS_YEAR;
    aepAfterShearKWh += pStdRho * pdfSite * dv * CONSTANTS.HOURS_YEAR;
    aepAfterDensityKWh += pRealRho * pdfSite * dv * CONSTANTS.HOURS_YEAR;

    const loadFrac = pRealRho / Math.max(0.01, turbine.ratedPowerKW);
    const invPenalty = loadFrac < 0.15 ? 0.88 + 0.8 * loadFrac : 1.0;
    invLowLoadWeighted += pRealRho * pdfSite * dv * invPenalty;
    weightSum += pRealRho * pdfSite * dv;
  }

  // Factores de pérdida real auditables
  const tiExcess = Math.max(0, turbulenceTI - 12);
  const turbSlopeMap = { savonius: 0.0035, vawt: 0.0045, awe: 0.004, bernoulli: 0.0065, bawt: 0.0095 };
  const turbSlope = turbSlopeMap[turbine.architecture] ?? 0.0085;
  const lossTurbFrac = Math.min(0.35, tiExcess * turbSlope);

  const yawRad = (yawDeg * Math.PI) / 180;
  const lossYawFrac = Math.min(0.42, (1 - Math.pow(Math.cos(yawRad), 3)) * turbine.yawSensitivity);

  const invFactor = weightSum > 0 ? invLowLoadWeighted / weightSum : 0.94;
  const lossElecWakeFrac = Math.min(0.22, (1 - invFactor) + 0.035);
  const availFrac = Math.max(0.5, Math.min(1, availabilityPct / 100));
  const standbyKWh = (turbine.standbyWatts * CONSTANTS.HOURS_YEAR) / 1000;

  // Cascada secuencial auditable en 7 escalones (separando cizalladura y densidad ρ)
  const deltaShearKWh = aepAfterShearKWh - aepCatalogKWh;
  const deltaRhoKWh = aepAfterDensityKWh - aepAfterShearKWh;
  const afterTurb = aepAfterDensityKWh * (1 - lossTurbFrac);
  const lossTurbKWh = afterTurb - aepAfterDensityKWh;
  const afterYaw = afterTurb * (1 - lossYawFrac);
  const lossYawKWh = afterYaw - afterTurb;
  const afterElec = afterYaw * (1 - lossElecWakeFrac);
  const lossElecKWh = afterElec - afterYaw;
  const afterAvail = afterElec * availFrac;
  const lossAvailKWh = afterAvail - afterElec;
  const aepRealNetKWh = afterAvail - standbyKWh;

  const maxTheoreticalYearKWh = turbine.ratedPowerKW * CONSTANTS.HOURS_YEAR;
  const cfCatalogPct = (aepCatalogKWh / maxTheoreticalYearKWh) * 100;
  const cfRealPct = (Math.max(0, aepRealNetKWh) / maxTheoreticalYearKWh) * 100;
  const gapPct = aepCatalogKWh > 0 ? ((aepRealNetKWh - aepCatalogKWh) / aepCatalogKWh) * 100 : 0;

  const instant = calcPowerAtWind(turbine, vSiteMean, air.rho);
  const kinematics = calcRotorKinematics(turbine, vSiteMean);
  const ke = calcEnergyPatternFactor(weibullK);
  const windPowerDensityWm2 = 0.5 * air.rho * Math.pow(cSite, 3) * gamma(1 + 3 / weibullK);

  // Economía orientativa (EUR, WACC real 4%)
  const r = 0.04;
  const n = turbine.lifetimeYears;
  const crf = (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const annualCostEur = turbine.capexEur * crf + turbine.opexEurYear;
  const lcoeEurKWh = aepRealNetKWh > 10 ? annualCostEur / aepRealNetKWh : Infinity;
  const annualSavingsEur = Math.max(0, aepRealNetKWh) * electricityPriceEur - turbine.opexEurYear;
  const paybackYears = annualSavingsEur > 0 ? turbine.capexEur / annualSavingsEur : Infinity;
  const co2AvoidedKg = Math.max(0, aepRealNetKWh) * CONSTANTS.CO2_KG_PER_KWH;

  return {
    turbine,
    site: { ...site, hubHeightM: clampedHubH },
    air,
    shear,
    weibull: { k: weibullK, cSite, cCatalog, ke, windPowerDensityWm2 },
    instant,
    kinematics,
    aepCatalogKWh,
    aepAfterShearKWh,
    aepSiteDensityKWh: aepAfterDensityKWh,
    aepRealNetKWh,
    standbyKWh,
    cfCatalogPct,
    cfRealPct,
    gapPct,
    losses: {
      deltaShearKWh,
      deltaRhoKWh,
      lossTurbFrac,
      lossTurbKWh,
      lossYawFrac,
      lossYawKWh,
      lossElecWakeFrac,
      lossElecKWh,
      availFrac,
      lossAvailKWh,
      standbyKWh
    },
    waterfall: [
      { label: 'Catálogo IEC', value: aepCatalogKWh, type: 'base' },
      { label: `Cizalladura (z, z₀)`, value: aepAfterShearKWh, delta: deltaShearKWh, type: deltaShearKWh >= 0 ? 'gain' : 'loss' },
      { label: `Densidad ρ (${air.rho.toFixed(2)})`, value: aepAfterDensityKWh, delta: deltaRhoKWh, type: deltaRhoKWh >= 0 ? 'gain' : 'loss' },
      { label: `Turbulencia (${turbulenceTI}%)`, value: afterTurb, delta: lossTurbKWh, type: 'loss' },
      { label: `Error Yaw (${yawDeg}°)`, value: afterYaw, delta: lossYawKWh, type: 'loss' },
      { label: 'Inversor / Estela', value: afterElec, delta: lossElecKWh, type: 'loss' },
      { label: `Real Neta (${availabilityPct}%)`, value: aepRealNetKWh, delta: lossAvailKWh - standbyKWh, type: 'final' }
    ],
    economics: {
      lcoeEurKWh,
      paybackYears,
      annualCostEur,
      annualSavingsEur,
      co2AvoidedKg,
      specificPowerWm2: (turbine.ratedPowerKW * 1000) / turbine.sweptAreaM2
    },
    curvePoints,
    weibullPoints
  };
}
