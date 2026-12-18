/**
 * Motor Aerodinámico BEM (Blade Element Momentum) + Efecto Reynolds — Aero-lab CoopGeeni
 * Calcula Cp(λ), CT(λ), curva de potencia P(v), cargas estructurales (empuje y momento en base),
 * ruido aerodinámico y producción anual (AEP) a partir de parámetros de diseño reales.
 */

import { CONSTANTS, calcAirDensity, calcHubWindSpeed, calcWeibullScale, weibullPDF } from './engine.js';

export const BLADE_PROFILES = [
  {
    id: 'sg6043',
    name: 'SG6043 (Microeólica · Bajo Re)',
    category: 'HAWT Micro',
    clMax: 1.54,
    clZero: 0.52,
    clSlope: 5.75,
    cdMin: 0.014,
    alphaOptDeg: 6.5,
    alphaStallDeg: 13.5,
    reRef: 1.5e5,
    thicknessPct: 10.0,
    camberPct: 5.5,
    note: 'Perfil de alta curvatura diseñado específicamente para bajos números de Reynolds (microeólica < 5 m).'
  },
  {
    id: 'naca4412',
    name: 'NACA 4412 (Clásico Robusto HAWT)',
    category: 'HAWT General',
    clMax: 1.48,
    clZero: 0.42,
    clSlope: 5.85,
    cdMin: 0.0115,
    alphaOptDeg: 6.8,
    alphaStallDeg: 14.5,
    reRef: 3.0e5,
    thicknessPct: 12.0,
    camberPct: 4.0,
    note: 'Equilibrio excelente entre sustentación, resistencia estructural y tolerancia a ráfagas en micro y minieólica.'
  },
  {
    id: 'nrel_s822',
    name: 'NREL S822 (Minieólica Certificada)',
    category: 'HAWT Mini',
    clMax: 1.28,
    clZero: 0.28,
    clSlope: 5.70,
    cdMin: 0.0105,
    alphaOptDeg: 7.2,
    alphaStallDeg: 14.0,
    reRef: 4.5e5,
    thicknessPct: 16.0,
    camberPct: 2.5,
    note: 'Perfil grueso de NREL optimizado para bajas pérdidas por ensuciamiento y buena rigidez en rotores de 4–16 m.'
  },
  {
    id: 'nrel_s809',
    name: 'NREL S809 (Mediana / Gran Escala)',
    category: 'HAWT Industrial',
    clMax: 1.18,
    clZero: 0.16,
    clSlope: 5.80,
    cdMin: 0.0088,
    alphaOptDeg: 6.8,
    alphaStallDeg: 15.0,
    reRef: 1.0e6,
    thicknessPct: 21.0,
    camberPct: 1.6,
    note: 'Perfil laminar grueso (21%) diseñado para soportar grandes momentos flectores en palas largas.'
  },
  {
    id: 'naca0018',
    name: 'NACA 0018 (Simétrico · VAWT Darrieus)',
    category: 'VAWT Lift',
    clMax: 1.15,
    clZero: 0.0,
    clSlope: 5.60,
    cdMin: 0.0145,
    alphaOptDeg: 8.0,
    alphaStallDeg: 13.0,
    reRef: 2.5e5,
    thicknessPct: 18.0,
    camberPct: 0.0,
    note: 'Perfil simétrico estándar en aerogeneradores de eje vertical (Darrieus / H-Rotor / Helicoidal).'
  },
  {
    id: 'piggott_wood',
    name: 'Pala Madera / Chapa (Autoconstrucción)',
    category: 'Low-Cost / DIY',
    clMax: 1.02,
    clZero: 0.22,
    clSlope: 4.90,
    cdMin: 0.032,
    alphaOptDeg: 8.5,
    alphaStallDeg: 12.0,
    reRef: 1.2e5,
    thicknessPct: 14.0,
    camberPct: 3.0,
    note: 'Aproximación aerodinámica de palas talladas artesanalmente (tipo Hugh Piggott): menor L/D pero fáciles de fabricar.'
  }
];

export const DRIVETRAIN_OPTIONS = {
  direct_pmdd: { label: 'Transmisión directa (PMDD imanes perm.)', eta: 0.935 },
  gearbox_1: { label: 'Multiplicadora 1 etapa + PMG', eta: 0.905 },
  gearbox_3: { label: 'Multiplicadora 3 etapas + Asíncrono', eta: 0.875 }
};

export const SURFACE_CONDITIONS = {
  clean: { label: 'Limpia (fábrica)', cdMult: 1.0, clMult: 1.0 },
  soiled: { label: 'Polvo / insectos / salitre', cdMult: 1.32, clMult: 0.94 },
  icing: { label: 'Escarcha / hielo ligero', cdMult: 1.85, clMult: 0.80 }
};

export const CONTROL_STRATEGIES = {
  pitch: { label: 'Paso variable activo (Pitch)', overRatedDecay: 0.0, cutOutFactor: 1.0 },
  stall: { label: 'Pérdida aerodinámica pasiva (Stall)', overRatedDecay: 0.015, cutOutFactor: 0.95 },
  furling: { label: 'Inclinación de cola / Furling', overRatedDecay: 0.028, cutOutFactor: 0.90 }
};

export function getProfileById(id) {
  return BLADE_PROFILES.find((p) => p.id === id) || BLADE_PROFILES[1];
}

/**
 * Polar aerodinámica sintetizada CL(α), CD(α) con corrección de Reynolds y post-stall (Viterna).
 */
function evalAirfoilPolar(profile, alphaDeg, re, surfaceKey = 'clean') {
  const surf = SURFACE_CONDITIONS[surfaceKey] || SURFACE_CONDITIONS.clean;
  // Corrección física de Reynolds: a menor Re que reRef, aumenta arrastre viscoso y cae CLmax
  const reRatio = Math.max(0.18, Math.min(3.5, re / profile.reRef));
  const reCdMult = Math.pow(reRatio, -0.22);
  const reClMult = reRatio < 1 ? 0.84 + 0.16 * reRatio : Math.min(1.06, 1 + 0.03 * Math.log(reRatio));

  const alphaRad = (alphaDeg * Math.PI) / 180;
  const stallDeg = profile.alphaStallDeg;
  let cl = 0;
  let cd = 0;

  if (alphaDeg >= -12 && alphaDeg <= stallDeg) {
    const linearCl = profile.clZero + profile.clSlope * alphaRad;
    // Transición suave cerca de entrada en pérdida
    const nearStall = Math.max(0, (alphaDeg - (stallDeg - 3.5)) / 3.5);
    const softCap = 1 - 0.16 * nearStall * nearStall;
    cl = Math.min(profile.clMax * reClMult * surf.clMult, linearCl * softCap * reClMult * surf.clMult);

    const dAlpha = (alphaDeg - profile.alphaOptDeg) * (Math.PI / 180);
    cd = (profile.cdMin * reCdMult * surf.cdMult) + 0.045 * dAlpha * dAlpha * 4.5 + 0.012 * nearStall * nearStall;
  } else {
    // Régimen post-stall (aproximación de placa plana / Viterna)
    const sinA = Math.sin(alphaRad);
    const cosA = Math.cos(alphaRad);
    cl = 1.05 * Math.sin(2 * alphaRad) * reClMult * surf.clMult;
    cd = (profile.cdMin + 1.85 * sinA * sinA + 0.08 * Math.abs(cosA)) * surf.cdMult;
  }

  return { cl, cd: Math.max(0.007, cd) };
}

/**
 * Resuelve un punto TSR (λ) mediante BEM (Blade Element Momentum) con pérdidas de Prandtl
 * y corrección de Glauert-Buhl para HAWT, o modelo físico DMST/Arrastre para VAWT y Savonius.
 */
function solveAtTSR(design, lambda, vWind, rho) {
  const {
    architecture = 'hawt',
    blades = 3,
    rotorDiameterM = 5.0,
    solidityMult = 1.0,
    pitchDeg = 0.0,
    profileId = 'naca4412',
    surfaceCondition = 'clean'
  } = design;

  const profile = getProfileById(profileId);
  const R = rotorDiameterM / 2;
  const nu = 1.48e-5 * (CONSTANTS.RHO0 / Math.max(0.5, rho)); // viscosidad cinemática m²/s

  if (architecture === 'savonius') {
    // Arrastre diferencial: pico en λ ≈ 0,85–0,95, Cp acotado ≤ 0,21; óptimo con solapamiento e/d ≈ 0,20
    const surf = SURFACE_CONDITIONS[surfaceCondition] || SURFACE_CONDITIONS.clean;
    const overlap = Number.isFinite(design.savoniusOverlap) ? design.savoniusOverlap : 0.20;
    const overlapFactor = Math.max(0.68, 1 - 2.2 * Math.pow(overlap - 0.20, 2));
    const bladeFactor = 0.92 + 0.08 * Math.min(4, blades) / 3 - 0.04 * Math.max(0, blades - 4);
    const lamOpt = 0.88;
    const x = lambda / lamOpt;
    const cpRaw = x > 0 && x < 2.15
      ? 0.208 * bladeFactor * overlapFactor * Math.max(0, x * (2 - x)) * (1 / Math.sqrt(surf.cdMult))
      : 0;
    const ct = Math.min(1.25, 0.72 + 0.25 * Math.min(1.5, lambda));
    const reAvg = (vWind * (rotorDiameterM * 0.45)) / nu;
    return { cp: Math.max(0, cpRaw), ct, cq: lambda > 0.05 ? Math.max(0, cpRaw) / lambda : 0, reAvg };
  }

  if (architecture === 'archimedes') {
    // Espiral cónica de Arquímedes (Liam F1): régimen mixto sustentación/arrastre, pico Cp ≈ 0,28 en λ ≈ 1,6
    const surf = SURFACE_CONDITIONS[surfaceCondition] || SURFACE_CONDITIONS.clean;
    const bladeFactor = 0.94 + 0.06 * Math.min(4, blades) / 3;
    const lamOpt = 1.60;
    const x = lambda / lamOpt;
    const cpRaw = x > 0 && x < 2.25
      ? 0.285 * bladeFactor * Math.max(0, x * (2 - x)) * (1 / Math.sqrt(surf.cdMult))
      : 0;
    const ct = Math.min(1.15, 0.65 + 0.22 * Math.min(2.0, lambda));
    const reAvg = (vWind * Math.sqrt(1 + lambda * lambda) * (rotorDiameterM * 0.35)) / nu;
    return { cp: Math.max(0, cpRaw), ct, cq: lambda > 0.05 ? Math.max(0, cpRaw) / lambda : 0, reAvg };
  }

  if (architecture === 'vawt') {
    // Modelo DMST simplificado (Double-Multiple Streamtube) para VAWT de sustentación (Darrieus / H-Rotor)
    const sigmaVawt = 0.28 * solidityMult * (blades / 3); // solidez VAWT B*c/R típica 0,20–0,45
    const lamDesign = Math.max(2.0, Math.min(4.6, 3.3 / Math.sqrt(Math.max(0.45, sigmaVawt / 0.28))));
    const cMean = (sigmaVawt * R) / Math.max(1, blades);
    const wRel = vWind * Math.sqrt(1 + lambda * lambda);
    const reAvg = (wRel * cMean) / nu;

    // Integración azimutal en 24 ángulos (barlovento y sotavento con inducción axial a)
    const aUp = Math.min(0.35, 0.24 * Math.min(1.5, (lambda / lamDesign) * Math.sqrt(sigmaVawt / 0.28)));
    const aDown = Math.min(0.50, aUp * 1.45);

    let cqSum = 0;
    const nAz = 24;
    for (let i = 0; i < nAz; i++) {
      const theta = (i * 2 * Math.PI) / nAz;
      const isDownwind = theta >= Math.PI;
      const vLocal = vWind * (1 - (isDownwind ? aDown : aUp));
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const vx = vLocal * sinT;
      const vt = lambda * vWind + vLocal * cosT;
      const w2 = vx * vx + vt * vt;
      const phi = Math.atan2(vx, Math.max(0.1, vt));
      const alphaRad = phi - (pitchDeg * Math.PI) / 180;
      const alphaDeg = (alphaRad * 180) / Math.PI;

      const { cl, cd } = evalAirfoilPolar(profile, Math.abs(alphaDeg), reAvg, surfaceCondition);
      const clSigned = alphaDeg >= 0 ? cl : -cl;
      const ctElem = clSigned * Math.sin(phi) - cd * Math.cos(phi);
      cqSum += (w2 / (vWind * vWind)) * ctElem;
    }

    // CQ = (B*c / (2*R)) * promedio_azimutal((W/V)^2 * Ct) = (sigmaVawt / 2) * (cqSum / nAz)
    const cqGross = (sigmaVawt / 2) * (cqSum / nAz);
    // Pérdidas por brazos soporte, puntas 3D y factor de barrido helicoidal (Gorlov)
    const twistRad = ((design.helicalTwistDeg || 0) * Math.PI) / 180;
    const sweepCos = Math.cos(Math.min(0.65, twistRad * 0.22));
    const tipAnd3dFactor = 0.78 * sweepCos;
    const armDragLoss = 0.008 * Math.pow(lambda, 2.1) * (blades / 3);
    const cp = Math.max(0, Math.min(0.42, cqGross * lambda * tipAnd3dFactor - armDragLoss));
    const ct = Math.min(1.1, 4 * aUp * (1 - aUp) + 0.14);
    return { cp, ct, cq: lambda > 0.05 ? cp / lambda : 0, reAvg };
  }

  // ==================== HAWT: MOTOR BEM RIGUROSO ====================
  // Diseño de cuerda/torsión de referencia (Schmitz/Betz óptimo para λ_d = 6,5 con 3 palas)
  const lambdaDesignRef = 6.5;
  const nElem = 14;
  const rHubFrac = 0.16;
  const drFrac = (0.98 - rHubFrac) / nElem;

  let cpIntegral = 0;
  let ctIntegral = 0;
  let reWeightedSum = 0;
  let reWeightTotal = 0;

  for (let i = 0; i < nElem; i++) {
    const mu = rHubFrac + (i + 0.5) * drFrac; // r / R
    const r = mu * R;
    const lamR = lambda * mu;
    const lamRefR = lambdaDesignRef * mu;

    // Geometría de pala óptima de Schmitz (para B_ref=3, CL_ref=1,05) escalada por solidez
    const phiOptRef = (2 / 3) * Math.atan(1 / Math.max(0.15, lamRefR));
    const twistDeg = (phiOptRef * 180) / Math.PI - profile.alphaOptDeg;
    const cOpt = ((16 * Math.PI * r) / (3 * 1.05)) * Math.pow(Math.sin(phiOptRef / 2), 2);
    const chord = Math.max(0.032 * R, Math.min(0.26 * R, cOpt * solidityMult));
    const sigmaR = (blades * chord) / (2 * Math.PI * r);

    // Iteración BEM (a, a') con Prandtl + Glauert-Buhl
    let a = 0.25;
    let aPrime = 0.01;
    let cn = 0;
    let ctForce = 0;
    let phi = 0.3;
    let wLocal = vWind;

    for (let iter = 0; iter < 18; iter++) {
      const vAx = vWind * (1 - a);
      const vTan = vWind * lamR * (1 + aPrime);
      phi = Math.atan2(Math.max(0.02, vAx), Math.max(0.05, vTan));
      const sinP = Math.max(0.02, Math.sin(phi));
      const cosP = Math.cos(phi);

      wLocal = Math.sqrt(vAx * vAx + vTan * vTan);
      const reLocal = (wLocal * chord) / nu;
      const alphaDeg = (phi * 180) / Math.PI - (twistDeg + pitchDeg);
      const { cl, cd } = evalAirfoilPolar(profile, alphaDeg, reLocal, surfaceCondition);

      cn = cl * cosP + cd * sinP;
      ctForce = cl * sinP - cd * cosP;

      // Factor de pérdidas de punta y raíz de Prandtl
      const fTipArg = Math.min(20, (blades / 2) * ((1 - mu) / (mu * sinP)));
      const fHubArg = Math.min(20, (blades / 2) * ((mu - rHubFrac) / (rHubFrac * sinP)));
      const fTip = (2 / Math.PI) * Math.acos(Math.min(1, Math.exp(-fTipArg)));
      const fHub = (2 / Math.PI) * Math.acos(Math.min(1, Math.exp(-fHubArg)));
      const F = Math.max(0.05, fTip * fHub);

      // Actualización de inducción axial (con corrección empírica de Glauert-Buhl si a > 0,4)
      const kAx = (4 * F * sinP * sinP) / Math.max(1e-5, sigmaR * Math.max(0.01, cn));
      let aNew;
      if (cn <= 0) {
        aNew = 0;
      } else {
        const aClassic = 1 / (kAx + 1);
        if (aClassic <= 0.4) {
          aNew = aClassic;
        } else {
          // Buhl (2005) para estela turbulenta
          const ctLocal = (sigmaR * (1 - a) * (1 - a) * cn) / (sinP * sinP);
          const ac = 0.4;
          const K = 4 * F * sinP * sinP / Math.max(1e-5, sigmaR * cn);
          const num = 18 * F - 20 - 3 * Math.sqrt(Math.max(0, ctLocal * (50 - 36 * F) + 12 * F * (3 * F - 4)));
          const den = 36 * F - 50;
          aNew = Math.abs(den) > 1e-4 ? Math.max(ac, Math.min(0.92, num / den)) : Math.min(0.85, 1 / (K + 1));
        }
      }

      const kTan = (4 * F * sinP * cosP) / Math.max(1e-5, sigmaR * Math.max(0.001, Math.abs(ctForce)));
      const aPrimeNew = ctForce > 0 ? Math.min(0.5, 1 / Math.max(1.5, kTan - 1)) : 0;

      const diff = Math.abs(aNew - a) + Math.abs(aPrimeNew - aPrime);
      a = 0.65 * a + 0.35 * Math.max(0, Math.min(0.92, aNew));
      aPrime = 0.65 * aPrime + 0.35 * Math.max(0, Math.min(0.5, aPrimeNew));
      if (diff < 1e-4) break;
    }

    const wRatio2 = (wLocal * wLocal) / Math.max(0.01, vWind * vWind);
    const dCt = sigmaR * wRatio2 * cn * 2 * mu * drFrac;
    const dCq = sigmaR * wRatio2 * ctForce * 2 * mu * mu * drFrac;

    ctIntegral += Math.max(0, dCt);
    cpIntegral += dCq * lambda;

    const reElem = (wLocal * chord) / nu;
    reWeightedSum += reElem * mu;
    reWeightTotal += mu;
  }

  const cp = Math.max(0, Math.min(CONSTANTS.BETZ_LIMIT, cpIntegral));
  const ct = Math.max(0, Math.min(1.35, ctIntegral));
  const cq = lambda > 0.05 ? cp / lambda : 0;
  const reAvg = reWeightTotal > 0 ? reWeightedSum / reWeightTotal : 1e5;

  return { cp, ct, cq, reAvg };
}

/**
 * Simulación completa del Taller de Pruebas: genera curva Cp(λ), curva P(v),
 * AEP anual, cargas en torre, ruido acústico y diagnósticos de ingeniería.
 */
export function simulateCustomDesign(design) {
  const {
    architecture = 'hawt',
    blades = 3,
    rotorDiameterM = 5.0,
    rotorHeightRatio = 1.4, // solo para VAWT/Savonius (H_rotor / D)
    hubHeightM = 18,
    ratedPowerKW = 5.0,
    vTipMaxMs = 68,
    drivetrain = 'direct_pmdd',
    control = 'pitch',
    vRef = 5.4,
    z0 = 0.03,
    weibullK = 2.0,
    altitudeM = 350,
    tempC = 15,
    turbulenceTI = 14
  } = design;

  const air = calcAirDensity(altitudeM, tempC);
  const shear = calcHubWindSpeed(vRef, hubHeightM, z0);
  const cSite = calcWeibullScale(shear.vHub, weibullK);
  const R = rotorDiameterM / 2;

  const sweptAreaM2 = (architecture === 'hawt' || architecture === 'archimedes')
    ? Math.PI * R * R
    : rotorDiameterM * (rotorDiameterM * rotorHeightRatio);

  const etaDrive = (DRIVETRAIN_OPTIONS[drivetrain]?.eta ?? 0.92) * 0.94; // × eficiencia inversor
  const ctrl = CONTROL_STRATEGIES[control] || CONTROL_STRATEGIES.pitch;

  // 1) Barrido completo de la curva aerodinámica BEM Cp(λ) y CT(λ)
  const lamMax = architecture === 'savonius' ? 2.2 : architecture === 'archimedes' ? 4.2 : architecture === 'vawt' ? 6.5 : 11.5;
  const lamStep = (architecture === 'savonius' || architecture === 'archimedes') ? 0.15 : 0.4;
  const cpCurve = [];
  let cpPeak = 0;
  let tsrOpt = 6.0;
  let ctAtOpt = 0.78;
  let reAtOpt = 2e5;

  for (let lam = 0.4; lam <= lamMax + 0.01; lam += lamStep) {
    const res = solveAtTSR(design, lam, Math.max(4.5, shear.vHub), air.rho);
    cpCurve.push({
      lambda: Number(lam.toFixed(2)),
      cp: Number(res.cp.toFixed(4)),
      ct: Number(res.ct.toFixed(3)),
      cq: Number(res.cq.toFixed(4))
    });
    if (res.cp > cpPeak) {
      cpPeak = res.cp;
      tsrOpt = lam;
      ctAtOpt = res.ct;
      reAtOpt = res.reAvg;
    }
  }

  // Velocidad de arranque (cut-in) física basada en par de arranque (mayor solidez y más palas bajan el cut-in; hélice mejora autoarranque)
  const bladeTorqueBoost = Math.min(1.4, (blades * (design.solidityMult || 1)) / 3);
  const helicalFrac = architecture === 'vawt' ? Math.min(1, (design.helicalTwistDeg || 0) / 120) : 0;
  const cutInBase = architecture === 'archimedes' ? 2.0 : architecture === 'savonius' ? 2.1 : architecture === 'vawt' ? (3.95 - 0.45 * helicalFrac) : 2.9;
  const cutInMs = Math.max(1.8, Math.min(5.2, cutInBase / Math.pow(bladeTorqueBoost, 0.25)));
  const cutOutMs = architecture === 'savonius' ? 32 : 25;

  // 2) Curva de potencia eléctrica P(v) con seguimiento MPPT y límite v_tip_max / P_rated
  const powerCurve = [];
  const evalPowerAtV = (v) => {
    const availKW = (0.5 * air.rho * sweptAreaM2 * Math.pow(v, 3)) / 1000;
    const betzKW = availKW * CONSTANTS.BETZ_LIMIT;
    if (v < cutInMs || v > cutOutMs || cpPeak <= 0.01) {
      return { powerKW: 0, betzKW, cpElec: 0, thrustKN: 0, rpm: 0, tipSpeedMs: 0 };
    }

    // TSR real acotado por límite acústico/estructural de punta de pala
    const lamEffective = Math.min(tsrOpt, vTipMaxMs / Math.max(0.5, v));
    const bemAtV = solveAtTSR(design, lamEffective, v, air.rho);

    // Pérdidas por turbulencia en campo
    const turbLoss = Math.min(0.28, Math.max(0, turbulenceTI - 12) * (architecture === 'hawt' ? 0.008 : 0.004));
    const rawElecKW = availKW * bemAtV.cp * etaDrive * (1 - turbLoss);

    let powerKW = rawElecKW;
    let thrustCt = bemAtV.ct;
    if (rawElecKW > ratedPowerKW) {
      // Regulación por encima de velocidad nominal
      const excessRatio = (rawElecKW - ratedPowerKW) / ratedPowerKW;
      powerKW = ratedPowerKW * Math.max(0.65, 1 - ctrl.overRatedDecay * excessRatio * 2.5);
      // En pitch activo el empuje baja al poner palas en bandera; en stall/furling se mantiene alto
      thrustCt = control === 'pitch'
        ? bemAtV.ct * Math.pow(ratedPowerKW / rawElecKW, 0.55)
        : bemAtV.ct * 0.88;
    }

    const tipSpeedMs = Math.min(vTipMaxMs, lamEffective * v);
    const rpm = (tipSpeedMs / Math.max(0.2, R)) * (60 / (2 * Math.PI));
    const thrustKN = (0.5 * air.rho * sweptAreaM2 * v * v * thrustCt) / 1000;
    const cpElec = availKW > 1e-5 ? powerKW / availKW : 0;

    return { powerKW, betzKW, cpElec, thrustKN, rpm, tipSpeedMs };
  };

  for (let v = 0; v <= 26; v += 0.5) {
    const r = evalPowerAtV(v);
    powerCurve.push({
      v,
      powerKW: Number(r.powerKW.toFixed(3)),
      betzKW: Number(r.betzKW.toFixed(3)),
      thrustKN: Number(r.thrustKN.toFixed(2)),
      rpm: Math.round(r.rpm)
    });
  }

  // 3) Integración AEP anual sobre Weibull (Δv = 0,25 m/s)
  let aepNetKWh = 0;
  let maxThrustKN = 0;
  const dv = 0.25;
  for (let v = dv / 2; v <= 30; v += dv) {
    const res = evalPowerAtV(v);
    const pdf = weibullPDF(v, weibullK, cSite);
    aepNetKWh += res.powerKW * pdf * dv * CONSTANTS.HOURS_YEAR * 0.95; // 95% disponibilidad
    if (v <= cutOutMs && res.thrustKN > maxThrustKN) maxThrustKN = res.thrustKN;
  }

  const instantAtHub = evalPowerAtV(shear.vHub);
  const cfPct = (aepNetKWh / Math.max(1, ratedPowerKW * CONSTANTS.HOURS_YEAR)) * 100;
  const specificPowerWm2 = (ratedPowerKW * 1000) / Math.max(0.1, sweptAreaM2);
  const baseMomentKNm = maxThrustKN * hubHeightM;

  // Ruido aerodinámico estimado a 10 m de la base (ley acústica de borde de salida ~ v_tip^5; la hélice suaviza pulsaciones)
  const tipRef = Math.max(8, instantAtHub.tipSpeedMs);
  const helicalNoiseDrop = architecture === 'vawt' ? 3.5 * Math.min(1, (design.helicalTwistDeg || 0) / 120) : 0;
  const noiseDb = architecture === 'savonius'
    ? Math.max(26, 24 + 14 * Math.log10(tipRef / 5))
    : Math.max(27, 34 + 38 * Math.log10(tipRef / 38) + 4 * Math.log10(Math.max(1, rotorDiameterM / 3)) - helicalNoiseDrop);

  // Diagnósticos de ingeniería en tiempo real
  const alerts = [];
  const clearanceM = architecture === 'hawt' ? hubHeightM - R : hubHeightM - (rotorDiameterM * rotorHeightRatio) / 2;
  if (clearanceM < 2.5) {
    alerts.push({
      level: 'error',
      text: `Colisión / despeje insuficiente al suelo (${clearanceM.toFixed(1)} m). Sube la altura de buje por encima de ${(R + 3).toFixed(0)} m.`
    });
  }
  if (specificPowerWm2 > 580) {
    alerts.push({
      level: 'warn',
      text: `Generador sobredimensionado (${Math.round(specificPowerWm2)} W/m²): el rotor es demasiado pequeño para alcanzar ${ratedPowerKW} kW en vientos normales.`
    });
  } else if (specificPowerWm2 < 100 && architecture === 'hawt') {
    alerts.push({
      level: 'info',
      text: `Rotor muy generoso (${Math.round(specificPowerWm2)} W/m²): alto factor de capacidad en vientos flojos, pero recortará energía en rachas fuertes.`
    });
  }
  if (reAtOpt < 1.1e5 && architecture === 'hawt') {
    alerts.push({
      level: 'warn',
      text: `Bajo número de Reynolds (Re ≈ ${Math.round(reAtOpt).toLocaleString('es-ES')}): usa perfil SG6043 o aumenta el diámetro/solidez para evitar caída brusca de L/D.`
    });
  }
  if (noiseDb > 52) {
    alerts.push({
      level: 'warn',
      text: `Ruido aerodinámico elevado (~${noiseDb.toFixed(0)} dB): reduce la velocidad máxima de punta (v_tip_max) para uso residencial.`
    });
  }

  return {
    design,
    air,
    shear,
    sweptAreaM2,
    clearanceM,
    cutInMs,
    cutOutMs,
    cpPeak,
    tsrOpt,
    ctAtOpt,
    reAtOpt,
    aepNetKWh,
    dailyKWh: aepNetKWh / 365,
    monthlyKWh: aepNetKWh / 12,
    cfPct,
    specificPowerWm2,
    instantAtHub,
    maxThrustKN,
    baseMomentKNm,
    noiseDb,
    cpCurve,
    powerCurve,
    alerts
  };
}
