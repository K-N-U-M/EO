/**
 * Motor Físico Auditable (Unidades SI) — AERO·LAB
 * Todas las ecuaciones están basadas en aerodinámica clásica (Betz, Loyd, Strouhal),
 * capa límite atmosférica (perfil logarítmico) y normativa IEC 61400-2 / 61400-12-1.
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
 * Para cometas AWE (z > 100 m) limita la cizalladura logarítmica suavemente en la capa de Ekman.
 */
export function calcHubWindSpeed(vRef10m, hubHeightM, z0) {
  const safeZ0 = Math.max(0.0002, z0);
  const zRef = Math.max(CONSTANTS.Z_REF, safeZ0 * 2.2);
  const zClamped = Math.min(Math.max(hubHeightM, safeZ0 * 2.2), 320);
  const factor = Math.log(zClamped / safeZ0) / Math.log(zRef / safeZ0);
  const vHub = Math.max(0.5, vRef10m * factor);
  return {
    vHub,
    shearFactor: factor,
    effectiveZ: zClamped,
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
 * Potencia eléctrica instantánea (kW) a velocidad v y densidad rho.
 * Modela HAWT, VAWT, Vortex Bladeless (VIV), WindLens (DAWT) y Cometas (AWE).
 */
export function calcPowerAtWind(turbine, v, rho = CONSTANTS.RHO0) {
  if (v < turbine.cutInMs || v > turbine.cutOutMs) {
    return { powerKW: 0, cpEff: 0, cpExit: 0, betzKW: 0.5 * rho * turbine.sweptAreaM2 * Math.pow(v, 3) * CONSTANTS.BETZ_LIMIT / 1000, availableKW: 0.5 * rho * turbine.sweptAreaM2 * Math.pow(v, 3) / 1000 };
  }

  const availableW = 0.5 * rho * turbine.sweptAreaM2 * Math.pow(v, 3);
  const betzKW = (availableW * CONSTANTS.BETZ_LIMIT) / 1000;
  const availableKW = availableW / 1000;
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
    // Eficiencia práctica real del ciclo de tracción/recogida y ángulo de elevación (cos³β ≈ 0,68)
    const practicalFactor = 0.24 * turbine.cycleEfficiency * turbine.etaDrive * turbine.etaInverter;
    const ramp = Math.min(1, Math.pow((v - turbine.cutInMs) / 2.2, 0.85));
    powerKW = Math.min(ratedKW, (loydW * practicalFactor * ramp) / 1000);
  } else {
    // HAWT, VAWT y WindLens (DAWT): curva física Cp(v) con rampa suave y regulación nominal
    const vIn = turbine.cutInMs;
    const vR = turbine.ratedWindMs;
    const norm = Math.max(0, Math.min(1, (v - vIn) / Math.max(0.5, vR - vIn)));
    // Factor de eficiencia aerodinámica: sube desde el arranque hasta pico cerca de 0.65·vR
    const cpShape = Math.pow(Math.sin(Math.min(1, norm * 1.15) * (Math.PI / 2)), 0.72);
    const cpLocal = turbine.cpPeak * (0.42 + 0.58 * cpShape);
    const mechElecKW = (availableW * cpLocal * turbine.etaDrive * turbine.etaInverter) / 1000;

    // Transición suave hacia potencia nominal (rodilla de regulación)
    const knee = ratedKW / Math.pow(1 + Math.pow(ratedKW / Math.max(mechElecKW, 1e-6), 4.5), 1 / 4.5);
    powerKW = Math.min(ratedKW, knee);
  }

  const cpEff = availableKW > 1e-6 ? powerKW / availableKW : 0;
  const cpExit = turbine.exitAreaM2
    ? (powerKW * 1000) / Math.max(1e-6, 0.5 * rho * turbine.exitAreaM2 * Math.pow(v, 3))
    : cpEff;

  return {
    powerKW,
    cpEff,
    cpExit,
    betzKW,
    availableKW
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
  const tipSpeedMs = Math.min(tipSpeedRaw, turbine.architecture === 'vawt' ? 42 : 75);
  const omegaRadS = tipSpeedMs / Math.max(0.2, r);
  const rpm = (omegaRadS * 60) / (2 * Math.PI);
  return { omegaRadS, rpm, tipSpeedMs };
}

/**
 * Simulación anual completa (AEP Teórica vs. AEP Real + cascada de pérdidas + economía).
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

  const effectiveHubH = turbine.architecture === 'awe'
    ? Math.max(180, hubHeightM * 10) // Para AWE permite escalar altitud de vuelo 180–500 m
    : hubHeightM;

  const air = calcAirDensity(altitudeM, tempC);
  const shear = calcHubWindSpeed(vRef, effectiveHubH, z0);

  // 1) Referencia de catálogo: velocidad nominal de referencia vRef (o en torre estándar z0=0.03m), ρ0=1.225, sin pérdidas de entorno
  const stdShear = calcHubWindSpeed(vRef, turbine.defaultHubHeightM, 0.03);
  const vCatalogMean = stdShear.vHub;
  const cCatalog = calcWeibullScale(vCatalogMean, weibullK);

  // 2) Condición real del emplazamiento (altura + rugosidad + densidad del aire)
  const vSiteMean = shear.vHub;
  const cSite = calcWeibullScale(vSiteMean, weibullK);

  // Integración numérica en intervalos dv = 0.25 m/s de 0 a 35 m/s
  const dv = 0.25;
  let aepCatalogKWh = 0;
  let aepSiteDensityKWh = 0;
  let aepSiteStdRhoKWh = 0;
  let invLowLoadWeighted = 0;
  let weightSum = 0;

  const curvePoints = [];
  const weibullPoints = [];

  for (let v = 0; v <= 28; v += 0.5) {
    const pStd = calcPowerAtWind(turbine, v, CONSTANTS.RHO0);
    const pSite = calcPowerAtWind(turbine, v, air.rho);
    const pdfSite = weibullPDF(v, weibullK, cSite);
    const pdfCat = weibullPDF(v, weibullK, cCatalog);
    const energyDensitySite = 0.5 * air.rho * Math.pow(v, 3) * pdfSite; // W/m² por (m/s)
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
      pdfCat,
      energyDensitySite,
      aepContributionKWh: pSite.powerKW * pdfSite * CONSTANTS.HOURS_YEAR
    });
  }

  for (let v = dv / 2; v <= 35; v += dv) {
    const pdfCat = weibullPDF(v, weibullK, cCatalog);
    const pdfSite = weibullPDF(v, weibullK, cSite);
    const pCat = calcPowerAtWind(turbine, v, CONSTANTS.RHO0).powerKW;
    const pSiteStdRho = calcPowerAtWind(turbine, v, CONSTANTS.RHO0).powerKW;
    const pSiteRealRho = calcPowerAtWind(turbine, v, air.rho).powerKW;

    aepCatalogKWh += pCat * pdfCat * dv * CONSTANTS.HOURS_YEAR;
    aepSiteStdRhoKWh += pSiteStdRho * pdfSite * dv * CONSTANTS.HOURS_YEAR;
    aepSiteDensityKWh += pSiteRealRho * pdfSite * dv * CONSTANTS.HOURS_YEAR;

    // Eficiencia degradada del inversor en carga parcial (< 20% Prated)
    const loadFrac = pSiteRealRho / Math.max(0.01, turbine.ratedPowerKW);
    const invPenalty = loadFrac < 0.15 ? 0.88 + 0.8 * loadFrac : 1.0;
    invLowLoadWeighted += pSiteRealRho * pdfSite * dv * invPenalty;
    weightSum += pSiteRealRho * pdfSite * dv;
  }

  // Factores de pérdida real auditables
  const tiExcess = Math.max(0, turbulenceTI - 12);
  const turbSlope = turbine.architecture === 'vawt' ? 0.0045 : turbine.architecture === 'awe' ? 0.004 : 0.0085;
  const lossTurbFrac = Math.min(0.35, tiExcess * turbSlope);

  const yawRad = (yawDeg * Math.PI) / 180;
  const lossYawFrac = Math.min(0.35, (1 - Math.pow(Math.cos(yawRad), 3)) * turbine.yawSensitivity);

  const invFactor = weightSum > 0 ? invLowLoadWeighted / weightSum : 0.94;
  const lossElecWakeFrac = Math.min(0.22, (1 - invFactor) + 0.035); // inversor baja carga + cableado/estela
  const availFrac = Math.max(0.5, Math.min(1, availabilityPct / 100));
  const standbyKWh = (turbine.standbyWatts * CONSTANTS.HOURS_YEAR) / 1000;

  // Cascada secuencial auditable
  const afterShearAndRho = aepSiteDensityKWh;
  const lossShearRhoKWh = afterShearAndRho - aepCatalogKWh; // puede ser negativo (pérdida) o positivo (ganancia en torre alta)
  const afterTurb = afterShearAndRho * (1 - lossTurbFrac);
  const lossTurbKWh = afterTurb - afterShearAndRho;
  const afterYaw = afterTurb * (1 - lossYawFrac);
  const lossYawKWh = afterYaw - afterTurb;
  const afterElec = afterYaw * (1 - lossElecWakeFrac);
  const lossElecKWh = afterElec - afterYaw;
  const afterAvail = afterElec * availFrac;
  const lossAvailKWh = afterAvail - afterElec;
  const aepRealNetKWh = afterAvail - standbyKWh;

  // Factores de capacidad y potencia instantánea en vSiteMean
  const maxTheoreticalYearKWh = turbine.ratedPowerKW * CONSTANTS.HOURS_YEAR;
  const cfCatalogPct = (aepCatalogKWh / maxTheoreticalYearKWh) * 100;
  const cfRealPct = (Math.max(0, aepRealNetKWh) / maxTheoreticalYearKWh) * 100;
  const gapPct = aepCatalogKWh > 0 ? ((aepRealNetKWh - aepCatalogKWh) / aepCatalogKWh) * 100 : 0;

  // Métricas instantáneas en velocidad media de buje
  const instant = calcPowerAtWind(turbine, vSiteMean, air.rho);
  const kinematics = calcRotorKinematics(turbine, vSiteMean);
  const ke = calcEnergyPatternFactor(weibullK);
  const windPowerDensityWm2 = 0.5 * air.rho * Math.pow(cSite, 3) * gamma(1 + 3 / weibullK);

  // Economía orientativa (EUR, tasa descuento real 4%)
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
    site: { ...site, effectiveHubH },
    air,
    shear,
    weibull: {
      k: weibullK,
      cSite,
      cCatalog,
      ke,
      windPowerDensityWm2
    },
    instant,
    kinematics,
    aepCatalogKWh,
    aepSiteStdRhoKWh,
    aepSiteDensityKWh,
    aepRealNetKWh,
    standbyKWh,
    cfCatalogPct,
    cfRealPct,
    gapPct,
    losses: {
      lossShearRhoKWh,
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
      { label: 'Catálogo IEC (Estándar)', value: aepCatalogKWh, type: 'base' },
      { label: 'Emplazamiento (z, z₀, ρ)', value: afterShearAndRho, delta: lossShearRhoKWh, type: lossShearRhoKWh >= 0 ? 'gain' : 'loss' },
      { label: `Turbulencia (TI ${turbulenceTI}%)`, value: afterTurb, delta: lossTurbKWh, type: 'loss' },
      { label: `Desalineación Yaw (${yawDeg}°)`, value: afterYaw, delta: lossYawKWh, type: 'loss' },
      { label: 'Inversor / Estela / Cable', value: afterElec, delta: lossElecKWh, type: 'loss' },
      { label: `Disp. (${availabilityPct}%) y Standby`, value: aepRealNetKWh, delta: lossAvailKWh - standbyKWh, type: 'final' }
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
