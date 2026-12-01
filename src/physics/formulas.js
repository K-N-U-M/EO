/**
 * Generador de Auditoría de Fórmulas en Vivo (Unidades SI).
 * Sustituye en tiempo real cada variable física con cita normativa o bibliográfica.
 */

import { calcStrouhalFreq } from './engine.js';

function fmt(val, dec = 2) {
  if (!Number.isFinite(val)) return '∞';
  return val.toLocaleString('es-ES', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
}

export function buildAuditEquations(sim) {
  const { turbine, site, air, shear, weibull, instant, losses, aepCatalogKWh, aepRealNetKWh } = sim;

  const equations = [
    {
      id: 'density',
      step: '01',
      title: 'Densidad real del aire (Atmósfera Estándar ISA + Gas Ideal)',
      citation: 'ISO 2533 / IEC 61400-12-1',
      symbolic: 'ρ(h, T) = [P₀ / (R_d · T)] · (1 − L·h / T₀)^(g / (R_d·L))',
      substituted: `ρ(${fmt(site.altitudeM, 0)} m, ${fmt(air.tempK, 2)} K) = [${fmt(air.pressurePa, 0)} Pa] / (287,06 · ${fmt(air.tempK, 2)})`,
      result: `${fmt(air.rho, 4)} kg/m³`,
      deltaNote: `Ratio respecto a ρ₀ (1,225 kg/m³): ${fmt(air.ratioToStd * 100, 1)}% (impacto aislado en AEP: ${losses.deltaRhoKWh >= 0 ? '+' : ''}${fmt(losses.deltaRhoKWh, 0)} kWh/año).`
    },
    {
      id: 'shear',
      step: '02',
      title: 'Perfil logarítmico de cizalladura vertical del viento',
      citation: 'Capa límite neutra (Monin-Obukhov) · z_ref = 10 m',
      symbolic: 'v(z) = v_ref · ln(z / z₀) / ln(z_ref / z₀)',
      substituted: `v(${fmt(shear.effectiveZ, 0)} m) = ${fmt(site.vRef, 2)} · ln(${fmt(shear.zModel, 1)} / ${fmt(site.z0, 4)}) / ln(${fmt(shear.zRef, 1)} / ${fmt(site.z0, 4)})`,
      result: `${fmt(shear.vHub, 2)} m/s`,
      deltaNote: `Factor de cizalladura = ${fmt(shear.shearFactor, 3)}× (energía cúbica ×${fmt(Math.pow(shear.shearFactor, 3), 2)}; delta AEP por emplazamiento: ${losses.deltaShearKWh >= 0 ? '+' : ''}${fmt(losses.deltaShearKWh, 0)} kWh/año).`
    },
    {
      id: 'betz',
      step: '03',
      title: 'Potencia cinética disponible y techo físico del principio activo',
      citation: 'Albert Betz (1920) · Conservación de momento',
      symbolic: 'P_viento = ½ · ρ · A · v³   |   P_Betz = (16/27) · P_viento',
      substituted: `½ · ${fmt(air.rho, 3)} · ${fmt(turbine.sweptAreaM2, 2)} m² · (${fmt(shear.vHub, 2)} m/s)³ = ${fmt(instant.availableKW, 3)} kW`,
      result: `Techo = ${fmt(instant.betzKW, 3)} kW  |  P_el(v̄) = ${fmt(instant.powerKW, 3)} kW`,
      deltaNote: `Cp eléctrico instantáneo en v̄ = ${fmt(instant.cpEff, 3)}. Techo graficado: ${instant.ceilingLabel}.`
    },
    {
      id: 'weibull',
      step: '04',
      title: 'Distribución de Weibull y Factor de Patrón Energético (K_e)',
      citation: 'IEC 61400-2 / Estadística de recurso eólico',
      symbolic: 'c = v̄ / Γ(1 + 1/k)   |   P̄/A = ½ · ρ · c³ · Γ(1 + 3/k)',
      substituted: `k = ${fmt(weibull.k, 2)} → c = ${fmt(weibull.cSite, 2)} m/s  |  K_e = ${fmt(weibull.ke, 2)}`,
      result: `${fmt(weibull.windPowerDensityWm2, 1)} W/m²`,
      deltaNote: `Por la asimetría cúbica de Weibull (K_e = ${fmt(weibull.ke, 2)}), la densidad energética real es ${fmt(weibull.ke, 2)}× mayor que evaluar ½·ρ·v̄³ en la media.`
    },
    {
      id: 'aep',
      step: '05',
      title: 'Integración AEP Real Neta y Cadena de Pérdidas',
      citation: 'Integración discreta Δv = 0,25 m/s · 8.760 h/año',
      symbolic: 'AEP_real = [8760 · ∫ P(v)·f(v) dv] · (1−L_TI)·(1−L_yaw)·(1−L_elec)·η_disp − E_standby',
      substituted: `${fmt(sim.aepSiteDensityKWh, 0)} · (1−${fmt(losses.lossTurbFrac * 100, 1)}%) · (1−${fmt(losses.lossYawFrac * 100, 1)}%) · (1−${fmt(losses.lossElecWakeFrac * 100, 1)}%) · ${fmt(losses.availFrac * 100, 0)}% − ${fmt(losses.standbyKWh, 0)} kWh`,
      result: `${fmt(aepRealNetKWh, 0)} kWh/año`,
      deltaNote: `Frente a ${fmt(aepCatalogKWh, 0)} kWh/año en condición estándar de catálogo (brecha neta: ${sim.gapPct >= 0 ? '+' : ''}${fmt(sim.gapPct, 1)}%).`
    }
  ];

  // Ecuación #6 especializada según principio físico
  if (turbine.architecture === 'viv') {
    const fs = calcStrouhalFreq(shear.vHub, turbine.rotorDiameterM, turbine.strouhal);
    equations.push({
      id: 'special_viv',
      step: '06',
      title: 'Resonancia Aeroelástica por Vórtices (Strouhal / Lock-in)',
      citation: 'Vortex Bladeless Green Paper · Calle de von Kármán',
      symbolic: 'f_s = (St · v) / Φ   (resonancia cuando f_s ≈ f_natural)',
      substituted: `f_s = (${fmt(turbine.strouhal, 2)} · ${fmt(shear.vHub, 2)} m/s) / ${fmt(turbine.rotorDiameterM, 2)} m`,
      result: `f_s = ${fmt(fs, 2)} Hz (f_n ≈ ${fmt(turbine.naturalFreqHz, 1)} Hz)`,
      deltaNote: 'El sintonizador magnético ajusta la rigidez aparente del mástil para sostener el acoplamiento (lock-in) sin engranajes.'
    });
  } else if (turbine.architecture === 'dawt') {
    equations.push({
      id: 'special_dawt',
      step: '06',
      title: 'Auditoría Anti-Mito WindLens: Cp(A_rotor) vs. Cp(A_exit)',
      citation: 'Prof. Y. Ohya (Kyushu Univ.) & Jamieson (2009)',
      symbolic: 'Cp_exit = Cp_rotor · (A_rotor / A_exit) ≤ 16/27 (0,5926)',
      substituted: `${fmt(instant.cpEff, 3)} · (${fmt(turbine.sweptAreaM2, 2)} m² / ${fmt(turbine.exitAreaM2, 2)} m²)`,
      result: `Cp_rotor = ${fmt(instant.cpEff, 3)}  →  Cp_exit = ${fmt(instant.cpExit, 3)}`,
      deltaNote: 'Aunque el difusor multiplica ×2–3 la potencia frente a un rotor de 2,5 m, normalizado al área de salida (9,35 m²) respeta la conservación de momento.'
    });
  } else if (turbine.architecture === 'awe') {
    const loydFactor = (2 / 27) * turbine.clWing * Math.pow(turbine.glidingRatioLD, 2);
    const loydKW = (0.5 * air.rho * turbine.wingAreaM2 * Math.pow(shear.vHub, 3) * (2 * loydFactor)) / 1000;
    equations.push({
      id: 'special_awe',
      step: '06',
      title: 'Límite Teórico de Loyd para Cometas en Vuelo Cruzado (AWE)',
      citation: 'Miles L. Loyd (1980), Journal of Energy · SkySails Power',
      symbolic: 'P_Loyd = (2/27) · ρ · A_w · v³ · C_L · (C_L / C_D)²',
      substituted: `(2/27) · ${fmt(air.rho, 3)} · ${fmt(turbine.wingAreaM2, 0)} m² · ${fmt(shear.vHub, 2)}³ · ${fmt(turbine.clWing, 2)} · (${fmt(turbine.glidingRatioLD, 1)})²`,
      result: `P_Loyd = ${fmt(loydKW, 1)} kW  →  Neto ciclo = ${fmt(instant.powerKW, 1)} kW`,
      deltaNote: `El término cuadrático (C_L/C_D)² = ${fmt(Math.pow(turbine.glidingRatioLD, 2), 1)} permite a una cometa de 120 m² generar 150 kW sin torre de acero.`
    });
  } else if (turbine.architecture === 'savonius') {
    const kin = sim.kinematics;
    equations.push({
      id: 'special_savonius',
      step: '06',
      title: 'Límite Físico de Arrastre en Rotores Savonius (TSR < 1)',
      citation: 'Sigurd J. Savonius (1922) · Mecánica de Fluidos',
      symbolic: 'λ = (ω·R)/v < 1   |   Cp_arrastre ≤ (4/27)·C_D ≈ 0,20',
      substituted: `v_punta = ${fmt(kin.tipSpeedMs, 1)} m/s < v = ${fmt(shear.vHub, 2)} m/s  →  ${fmt(kin.rpm, 0)} RPM`,
      result: `λ_opt = ${fmt(turbine.tsrOpt, 2)}  |  Cp_real = ${fmt(instant.cpEff, 3)}`,
      deltaNote: 'La pala que retrocede contra el flujo impide superar la velocidad del viento: altísimo par de arranque y supervivencia extrema, pero Cp intrínsecamente bajo.'
    });
  } else if (turbine.architecture === 'bernoulli') {
    const vAccel = shear.vHub * 1.38;
    const deltaP = 0.5 * air.rho * (Math.pow(vAccel, 2) - Math.pow(shear.vHub, 2));
    equations.push({
      id: 'special_bernoulli',
      step: '06',
      title: 'Succión por Depresión Bernoulli (Perfil Estático Aeromine)',
      citation: 'Principio de Bernoulli · Patente US20170298900A1',
      symbolic: 'ΔP = ½ · ρ · (v_perfil² − v_∞²)',
      substituted: `½ · ${fmt(air.rho, 3)} · (${fmt(vAccel, 2)}² − ${fmt(shear.vHub, 2)}²)`,
      result: `ΔP ≈ ${fmt(deltaP, 1)} Pa  →  P_el = ${fmt(instant.powerKW, 2)} kW`,
      deltaNote: 'La caída de presión entre los perfiles estáticos aspira aire desde la base hacia el rotor interno protegido, eliminando palas móviles externas.'
    });
  } else if (turbine.architecture === 'bawt') {
    const vVenturi = shear.vHub * (turbine.venturiGain || 1.15);
    equations.push({
      id: 'special_bawt',
      step: '06',
      title: 'Aceleración Venturi Arquitectónica y Penalización Direccional',
      citation: 'Atkins / TU Eindhoven (Blocken, 2014)',
      symbolic: 'v_puente = k_V · v(z)   |   P_efectiva ∝ (k_V · cos θ)³',
      substituted: `k_V = ${fmt(turbine.venturiGain || 1.15, 2)} · ${fmt(shear.vHub, 2)} m/s → v_local = ${fmt(vVenturi, 2)} m/s (Yaw = ${fmt(site.yawDeg, 0)}°)`,
      result: `Ganancia frontal +${fmt((Math.pow(turbine.venturiGain || 1.15, 3) - 1) * 100, 0)}% · Pérdida Yaw -${fmt(losses.lossYawFrac * 100, 1)}%`,
      deltaNote: 'Las torres-vela aceleran el viento en su eje frontal, pero los rotores fijos no pueden orientarse y pierden drásticamente potencia con vientos oblicuos.'
    });
  } else {
    const kin = sim.kinematics;
    equations.push({
      id: 'special_tsr',
      step: '06',
      title: 'Cinemática del Rotor: Tip Speed Ratio (λ) y Velocidad Periférica',
      citation: 'Aerodinámica BEM (Blade Element Momentum)',
      symbolic: 'λ = (ω · R) / v   |   RPM = (60 · ω) / (2π)',
      substituted: `v_punta = ${fmt(kin.tipSpeedMs, 1)} m/s  |  R = ${fmt(turbine.rotorDiameterM / 2, 2)} m  |  λ_opt = ${fmt(turbine.tsrOpt, 1)}`,
      result: `${fmt(kin.rpm, 0)} RPM  (ω = ${fmt(kin.omegaRadS, 2)} rad/s)`,
      deltaNote: 'Mantener λ en su punto óptimo mediante control MPPT evita la entrada en pérdida (stall) y minimiza el ruido de borde de salida.'
    });
  }

  return equations;
}
