/**
 * Orquestador Principal de AERO·LAB // Observatorio Eólico de Precisión
 */

import { TECH_FAMILIES, getTurbineById } from '../data/turbines.js';
import { FIELD_CASES } from '../data/cases.js';
import { CERTIFICATIONS, SITE_PRESETS } from '../data/certifications.js';
import { simulateTurbine, calcStrouhalFreq } from '../physics/engine.js';
import { buildAuditEquations } from '../physics/formulas.js';
import { WindTunnelCanvas } from './windTunnel.js';
import { ChartsController } from './charts.js';
import { COMPARE_PRESETS, renderComparatorTable, populateTurbineSelects } from './comparator.js';
import { PageEffects } from './effects.js';

const state = {
  theme: 'dark',
  mode: 'didactic', // 'didactic' | 'audit'
  fxEnabled: true,
  activeTurbineId: 'bergey15',
  tunnelMode: 'hawt',
  compareIds: ['bergey15', 'qr6', 'windlens_3kw'],
  compareChartMode: 'aep', // 'aep' | 'curve'
  caseFilter: 'all',
  activePresetId: 'rural_open',
  site: {
    vRef: 5.4,
    weibullK: 2.0,
    hubHeightM: 24,
    z0: 0.03,
    altitudeM: 350,
    tempC: 15,
    turbulenceTI: 14,
    yawDeg: 8,
    availabilityPct: 95,
    electricityPriceEur: 0.18
  }
};

let tunnel = null;
let charts = null;
let effects = null;
let lastSimulation = null;
let hasInitialized = false;

function fmtInt(n) {
  if (!Number.isFinite(n)) return '—';
  return Math.round(n).toLocaleString('es-ES');
}

function fmtDec(n, d = 2) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function describeRoughness(z0) {
  if (z0 <= 0.005) return 'Mar abierto / costa lisa';
  if (z0 <= 0.05) return 'Campo rural abierto';
  if (z0 <= 0.25) return 'Cultivos y setos dispersos';
  if (z0 <= 0.65) return 'Suburbano / arbolado';
  return 'Centro urbano denso';
}

function $(id) {
  return document.getElementById(id);
}

/* ==========================================================================
   Renderizado de secciones estáticas/semi-dinámicas
   ========================================================================== */

function renderTechFamilies() {
  const container = $('techFamiliesGrid');
  if (!container) return;

  const repModelByTech = {
    hawt: 'bergey15',
    vawt: 'qr6',
    viv: 'vortex_tacoma',
    dawt: 'windlens_3kw',
    awe: 'skysails_pn14',
    bawt: 'ryse_e5'
  };

  container.innerHTML = TECH_FAMILIES.map(
    (tech, idx) => `
    <article class="surface-card card-interactive rounded-2xl p-5 flex flex-col justify-between gap-4" data-reveal="up" data-stagger="${idx % 3}">
      <div>
        <div class="flex items-center justify-between gap-2 mb-3">
          <span class="font-mono-tech text-xs font-bold px-2.5 py-1 rounded-md bg-wind-dim text-wind">${tech.code}</span>
          <span class="text-xs text-muted-var font-medium">${tech.badge}</span>
        </div>
        <h3 class="font-display text-lg font-bold text-primary-var">${tech.name}</h3>
        <p class="text-xs text-secondary-var mt-1.5 leading-relaxed">${tech.principle}</p>

        <div class="grid grid-cols-2 gap-2 mt-4">
          <div class="surface-inset rounded-lg p-2.5">
            <div class="text-[10px] uppercase tracking-wider text-muted-var">Cp Típico</div>
            <div class="font-mono-tech text-xs font-semibold text-energy mt-0.5">${tech.cpRange}</div>
          </div>
          <div class="surface-inset rounded-lg p-2.5">
            <div class="text-[10px] uppercase tracking-wider text-muted-var">TSR / Régimen</div>
            <div class="font-mono-tech text-xs font-semibold text-wind mt-0.5">${tech.tsrRange}</div>
          </div>
        </div>

        <div class="mt-4 space-y-2 text-xs">
          <div>
            <div class="font-semibold text-energy mb-1">Ventajas físicas</div>
            <ul class="space-y-1 text-secondary-var list-disc list-inside">
              ${tech.pros.map((p) => `<li>${p}</li>`).join('')}
            </ul>
          </div>
          <div class="pt-1">
            <div class="font-semibold text-warn mb-1">Límites de ingeniería</div>
            <ul class="space-y-1 text-secondary-var list-disc list-inside">
              ${tech.cons.map((c) => `<li>${c}</li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="audit-only audit-formula-box mt-3 text-xs text-secondary-var">
          <span class="font-mono-tech text-[10px] uppercase text-energy font-bold block mb-1">Nota de Física Avanzada</span>
          ${tech.physicsNote}
        </div>
      </div>

      <div class="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <span class="text-[11px] text-muted-var truncate">${tech.scales}</span>
        <button
          type="button"
          data-load-tech="${tech.id}"
          data-rep-model="${repModelByTech[tech.id]}"
          data-tunnel-mode="${tech.tunnelMode}"
          class="shrink-0 text-xs font-semibold text-wind hover:underline cursor-pointer"
        >
          Probar en túnel →
        </button>
      </div>
    </article>`
  ).join('');

  container.querySelectorAll('[data-load-tech]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modelId = btn.getAttribute('data-rep-model');
      const tunnelMode = btn.getAttribute('data-tunnel-mode');
      selectTurbine(modelId, true);
      setTunnelMode(tunnelMode);
      $('heroSection')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  effects?.observeReveals(container);
}

function renderSitePresets() {
  const container = $('sitePresetsBar');
  if (!container) return;

  container.innerHTML = SITE_PRESETS.map(
    (p) => `
    <button
      type="button"
      data-preset-id="${p.id}"
      class="preset-btn text-xs px-3 py-1.5 rounded-lg cursor-pointer ${p.id === state.activePresetId ? 'active' : ''}"
      title="${p.note}"
    >
      ${p.label}
    </button>`
  ).join('');

  container.querySelectorAll('[data-preset-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = SITE_PRESETS.find((x) => x.id === btn.getAttribute('data-preset-id'));
      if (!preset) return;
      state.activePresetId = preset.id;
      state.site.vRef = preset.vRef;
      state.site.weibullK = preset.weibullK;
      state.site.z0 = preset.z0;
      state.site.altitudeM = preset.altitude;
      state.site.tempC = preset.tempC;
      state.site.turbulenceTI = preset.turbulenceTI;
      state.site.yawDeg = preset.yawDeg;
      syncControlsFromState();
      updateAll(true);
      renderSitePresets();
    });
  });
}

function renderFieldCases() {
  const container = $('fieldCasesGrid');
  if (!container) return;

  const filtered = state.caseFilter === 'all'
    ? FIELD_CASES
    : FIELD_CASES.filter((c) => c.verdict === state.caseFilter);

  const badgeStyle = {
    'brecha-severa': 'bg-loss-dim text-loss',
    mixto: 'bg-warn-dim text-warn',
    positivo: 'bg-energy-dim text-energy'
  };

  const replicateAction = {
    warwick: { preset: 'urban_roof', model: 'bornay13', hub: 10 },
    'nrel-uge': { preset: 'urban_roof', model: 'qr6', hub: 9 },
    'qr-aberystwyth': { preset: 'urban_roof', model: 'qr6', hub: 12 },
    hakata: { preset: 'offshore_coast', model: 'windlens_3kw', hub: 15 },
    'doe-rural': { preset: 'rural_open', model: 'bergey15', hub: 24 }
  };

  container.innerHTML = filtered.map((c, idx) => {
    const rep = replicateAction[c.id];
    return `
    <article class="surface-card card-interactive rounded-2xl p-5 flex flex-col justify-between gap-4" data-reveal="up" data-stagger="${idx % 3}">
      <div>
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span class="text-[11px] font-semibold px-2.5 py-1 rounded-md ${badgeStyle[c.verdict]}">${c.verdictLabel}</span>
          <span class="font-mono-tech text-xs font-bold ${c.cfRealPct < 5 ? 'text-loss' : 'text-energy'}">CF real: ${fmtDec(c.cfRealPct, c.cfRealPct < 1 ? 2 : 1)}%</span>
        </div>
        <h3 class="font-display text-base font-bold text-primary-var">${c.title}</h3>
        <div class="text-xs text-muted-var mt-0.5">${c.location} · ${c.technology}</div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3.5 text-xs">
          <div class="surface-inset rounded-lg p-2.5">
            <div class="text-[10px] uppercase text-muted-var">Promesa / Teórica</div>
            <div class="text-primary-var font-medium mt-0.5">${c.theoreticalText}</div>
          </div>
          <div class="surface-inset rounded-lg p-2.5">
            <div class="text-[10px] uppercase text-muted-var">Medición Real</div>
            <div class="font-semibold ${c.verdict === 'brecha-severa' ? 'text-loss' : 'text-energy'} mt-0.5">${c.realText}</div>
          </div>
        </div>

        <p class="text-xs text-secondary-var mt-3 leading-relaxed"><strong class="text-primary-var">Diagnóstico físico:</strong> ${c.physicsDiagnosis}</p>
        <p class="text-xs text-muted-var mt-2 leading-relaxed">${c.standbyNote}</p>
      </div>

      <div class="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px]">
        <span class="text-muted-var truncate" title="${c.source}">Fuente: ${c.source}</span>
        ${rep ? `<button type="button" data-replicate="${c.id}" class="shrink-0 font-semibold text-wind hover:underline cursor-pointer">Replicar en simulador →</button>` : ''}
      </div>
    </article>`;
  }).join('');

  container.querySelectorAll('[data-replicate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cfg = replicateAction[btn.getAttribute('data-replicate')];
      if (!cfg) return;
      const preset = SITE_PRESETS.find((p) => p.id === cfg.preset);
      if (preset) {
        state.activePresetId = preset.id;
        state.site.vRef = preset.vRef;
        state.site.weibullK = preset.weibullK;
        state.site.z0 = preset.z0;
        state.site.altitudeM = preset.altitude;
        state.site.tempC = preset.tempC;
        state.site.turbulenceTI = preset.turbulenceTI;
        state.site.yawDeg = preset.yawDeg;
      }
      state.site.hubHeightM = cfg.hub;
      selectTurbine(cfg.model, false);
      syncControlsFromState();
      renderSitePresets();
      updateAll(true);
      $('simulatorSection')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  effects?.observeReveals(container);
}

function renderCertifications() {
  const container = $('certificationsGrid');
  if (!container) return;

  container.innerHTML = CERTIFICATIONS.map(
    (cert, idx) => `
    <article class="surface-card card-interactive rounded-2xl p-5 flex flex-col gap-2.5" data-reveal="up" data-stagger="${idx % 3}">
      <div class="flex items-center justify-between gap-2">
        <span class="font-mono-tech text-xs font-bold text-wind">${cert.code}</span>
        <span class="text-[11px] text-muted-var">${cert.region}</span>
      </div>
      <div class="text-xs font-semibold text-primary-var">${cert.scope}</div>
      <p class="text-xs text-secondary-var leading-relaxed"><strong class="text-primary-var">Qué verifica:</strong> ${cert.whatItTests}</p>
      <p class="text-xs text-secondary-var leading-relaxed didactic-note mt-1">${cert.whyItMatters}</p>
    </article>`
  ).join('');

  effects?.observeReveals(container);
}

function renderAuditEquations(sim) {
  const container = $('auditEquationsGrid');
  if (!container) return;
  const eqs = buildAuditEquations(sim);

  container.innerHTML = eqs
    .map(
      (eq) => `
      <div class="surface-card card-interactive rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono-tech text-[11px] font-bold text-energy">ECUACIÓN ${eq.step}</span>
            <span class="text-[11px] text-muted-var">${eq.citation}</span>
          </div>
          <h4 class="font-display text-sm sm:text-base font-bold text-primary-var mt-1">${eq.title}</h4>

          <div class="surface-inset rounded-xl p-3 mt-3 space-y-1.5 overflow-x-auto">
            <div class="font-mono-tech text-xs text-wind">${eq.symbolic}</div>
            <div class="font-mono-tech text-[11px] text-secondary-var">${eq.substituted}</div>
            <div class="font-mono-tech text-sm font-bold text-energy pt-1 border-t border-[var(--border-hairline)]">⇒ ${eq.result}</div>
          </div>
        </div>
        <p class="text-xs text-secondary-var leading-relaxed">${eq.deltaNote}</p>
      </div>`
    )
    .join('');
}

/* ==========================================================================
   Actualización Reactiva Global
   ========================================================================== */

function selectTurbine(id, useDefaultHub = true) {
  const t = getTurbineById(id);
  state.activeTurbineId = t.id;
  if (useDefaultHub) {
    state.site.hubHeightM = t.architecture === 'awe' ? 30 : Math.min(45, t.defaultHubHeightM);
  }
  const sel = $('activeTurbineSelect');
  if (sel) sel.value = t.id;
  setTunnelMode(t.tunnelMode);
  syncControlsFromState();
  updateAll(true);
}

function setTunnelMode(mode) {
  state.tunnelMode = mode;
  tunnel?.setMode(mode);
  document.querySelectorAll('[data-tunnel-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-tunnel-tab') === mode);
  });
  const modeDesc = {
    hawt: 'Disco actuador HAWT: expansión del tubo de corriente y extracción óptima cerca de Cp ≤ 0,593.',
    vawt: 'Rotor helicoidal VAWT: omnidireccional 360°, menor ruido pero pala atravesando su propia estela.',
    viv: 'Vortex Bladeless (VIV): desprendimiento alterno de vórtices de von Kármán (St ≈ 0,20) y resonancia sin palas.',
    dawt: 'WindLens (DAWT): la brida trasera induce depresión y acelera el flujo en la garganta (v_rotor > v∞).',
    awe: 'Cometa SkySails (AWE): vuelo cruzado en "8" a 200–750 m en ciclo yo-yo (ecuación límite de Loyd).'
  };
  const descEl = $('tunnelModeCaption');
  if (descEl) descEl.textContent = modeDesc[mode] || '';
}

function syncControlsFromState() {
  const s = state.site;
  const setVal = (id, val) => {
    const el = $(id);
    if (el) el.value = val;
  };
  setVal('sliderVref', s.vRef);
  setVal('heroWindSlider', s.vRef);
  setVal('sliderHub', s.hubHeightM);
  setVal('sliderZ0', s.z0);
  setVal('sliderWeibullK', s.weibullK);
  setVal('sliderAltitude', s.altitudeM);
  setVal('sliderTemp', s.tempC);
  setVal('sliderTurb', s.turbulenceTI);
  setVal('sliderYaw', s.yawDeg);
  setVal('sliderAvail', s.availabilityPct);
  setVal('sliderElecPrice', s.electricityPriceEur);
}

function updateLabelsAndKPIs(sim) {
  const s = state.site;
  const t = sim.turbine;

  // Etiquetas de sliders
  $('valVref').textContent = `${fmtDec(s.vRef, 1)} m/s`;
  $('heroWindVal').textContent = `${fmtDec(s.vRef, 1)} m/s`;
  $('valHub').textContent = t.architecture === 'awe'
    ? `${fmtInt(sim.shear.effectiveZ)} m (altitud cometa)`
    : `${fmtInt(s.hubHeightM)} m`;
  $('valZ0').textContent = `${s.z0 < 0.01 ? fmtDec(s.z0, 4) : fmtDec(s.z0, 2)} m · ${describeRoughness(s.z0)}`;
  $('valWeibullK').textContent = `${fmtDec(s.weibullK, 2)} ${Math.abs(s.weibullK - 2) < 0.06 ? '(Rayleigh)' : ''}`;
  $('valAltitude').textContent = `${fmtInt(s.altitudeM)} m`;
  $('valTemp').textContent = `${fmtInt(s.tempC)} °C`;
  $('valTurb').textContent = `${fmtInt(s.turbulenceTI)}%`;
  $('valYaw').textContent = `${fmtInt(s.yawDeg)}°`;
  $('valAvail').textContent = `${fmtInt(s.availabilityPct)}%`;
  $('valElecPrice').textContent = `${fmtDec(s.electricityPriceEur, 2)} €/kWh`;

  // HUD del Túnel de Viento
  $('hudWindHub').textContent = `${fmtDec(sim.shear.vHub, 2)} m/s`;
  $('hudAirRho').textContent = `${fmtDec(sim.air.rho, 3)} kg/m³`;
  $('hudCp').textContent = t.architecture === 'dawt'
    ? `${fmtDec(sim.instant.cpEff, 2)} (exit ${fmtDec(sim.instant.cpExit, 2)})`
    : fmtDec(sim.instant.cpEff, 2);

  if (t.architecture === 'viv') {
    const fs = calcStrouhalFreq(sim.shear.vHub, t.rotorDiameterM, t.strouhal);
    $('hudKinLabel').textContent = 'Frec. Vórtices';
    $('hudKinVal').textContent = `${fmtDec(fs, 1)} Hz`;
  } else if (t.architecture === 'awe') {
    $('hudKinLabel').textContent = 'Altitud Cometa';
    $('hudKinVal').textContent = `${fmtInt(sim.shear.effectiveZ)} m`;
  } else {
    $('hudKinLabel').textContent = 'Velocidad Rotor';
    $('hudKinVal').textContent = `${fmtInt(sim.kinematics.rpm)} RPM`;
  }
  $('hudPowerNow').textContent = sim.instant.powerKW < 1
    ? `${fmtInt(sim.instant.powerKW * 1000)} W`
    : `${fmtDec(sim.instant.powerKW, 2)} kW`;

  // KPIs Principales del Simulador
  const aepNetEl = $('kpiAepReal');
  aepNetEl.textContent = `${fmtInt(sim.aepRealNetKWh)} kWh`;
  aepNetEl.className = `font-mono-tech text-2xl sm:text-3xl font-bold mt-1 ${sim.aepRealNetKWh <= 0 ? 'text-loss' : 'text-energy'}`;

  const gapBadge = $('kpiAepGap');
  gapBadge.textContent = `Catálogo: ${fmtInt(sim.aepCatalogKWh)} kWh (${sim.gapPct >= 0 ? '+' : ''}${fmtDec(sim.gapPct, 1)}%)`;
  gapBadge.className = `text-xs font-mono-tech mt-1 ${sim.gapPct < -30 ? 'text-loss' : sim.gapPct < -10 ? 'text-warn' : 'text-secondary-var'}`;

  $('kpiCfReal').textContent = `${fmtDec(sim.cfRealPct, 1)}%`;
  $('kpiCfSub').textContent = `Catálogo: ${fmtDec(sim.cfCatalogPct, 1)}% · Pot. esp.: ${fmtInt(sim.economics.specificPowerWm2)} W/m²`;

  $('kpiVhub').textContent = `${fmtDec(sim.shear.vHub, 2)} m/s`;
  $('kpiRhoSub').textContent = `ρ = ${fmtDec(sim.air.rho, 3)} kg/m³ (${fmtDec(sim.air.ratioToStd * 100, 0)}% ISA) · ${fmtInt(sim.weibull.windPowerDensityWm2)} W/m²`;

  const lcoe = sim.economics.lcoeEurKWh;
  $('kpiLcoe').textContent = Number.isFinite(lcoe) && lcoe < 50 ? `${fmtDec(lcoe, 2)} €/kWh` : 'Inviable';
  $('kpiLcoe').className = `font-mono-tech text-2xl sm:text-3xl font-bold mt-1 ${lcoe <= 0.16 ? 'text-energy' : lcoe <= 0.35 ? 'text-warn' : 'text-loss'}`;
  const pb = sim.economics.paybackYears;
  $('kpiPayback').textContent = Number.isFinite(pb) && pb < 80
    ? `Payback ~${fmtDec(pb, 1)} años · ${fmtInt(sim.economics.co2AvoidedKg)} kg CO₂/año`
    : `Sin amortización en vida útil (${t.lifetimeYears} años)`;

  // Tarjeta resumen físico del modelo activo
  $('activeModelMeta').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <span class="font-display font-bold text-base text-primary-var">${t.name}</span>
        <span class="text-xs text-muted-var ml-2">${t.manufacturer} (${t.country}) · ${t.categoryLabel}</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        ${t.certifications.map((c) => `<span class="text-[11px] font-mono-tech px-2 py-0.5 rounded bg-wind-dim text-wind">${c}</span>`).join('')}
      </div>
    </div>
    <p class="text-xs text-secondary-var mt-2 leading-relaxed">${t.summary}</p>
    <p class="text-xs text-primary-var mt-2 didactic-note leading-relaxed"><strong>Clave física:</strong> ${t.physicsHighlight}</p>
  `;
}

function updateAll(withPulse = false) {
  const turbine = getTurbineById(state.activeTurbineId);
  const sim = simulateTurbine(turbine, state.site);
  lastSimulation = sim;

  updateLabelsAndKPIs(sim);

  // Sincronizar velocidad de viento con partículas ambientales y rotor del logo
  effects?.setWindSpeed(sim.shear.vHub);
  if (withPulse && hasInitialized) {
    effects?.pulseElements(['kpiAepReal', 'kpiCfReal', 'kpiVhub', 'kpiLcoe', 'hudPowerNow']);
  }

  // Actualizar Túnel de Viento 2D
  tunnel?.updatePhysics({
    windMs: sim.shear.vHub,
    turbulenceTI: state.site.turbulenceTI,
    tsr: turbine.tsrOpt || 5.5,
    cp: sim.instant.cpEff,
    cutIn: turbine.cutInMs,
    cutOut: turbine.cutOutMs,
    blades: turbine.blades || 3,
    rotorDiameterM: turbine.rotorDiameterM,
    yawDeg: state.site.yawDeg
  });

  // Actualizar 3 Gráficas del Simulador
  charts?.renderPowerCurve($('powerCurveChart'), sim);
  charts?.renderWeibull($('weibullChart'), sim);
  charts?.renderWaterfall($('waterfallChart'), sim);

  // Actualizar Auditoría de Fórmulas en vivo
  renderAuditEquations(sim);

  // Actualizar Comparador Cara a Cara
  const cmpSims = renderComparatorTable($('comparatorTableWrap'), $('comparatorVerdict'), state.compareIds, state.site);
  charts?.renderComparison($('compareChart'), cmpSims, state.compareChartMode);
}

/* ==========================================================================
   Eventos e Inicialización
   ========================================================================== */

function bindEvents() {
  // Tema Oscuro / Claro
  $('themeToggleBtn')?.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    $('themeToggleLabel').textContent = state.theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro';
    effects?.setTheme(state.theme);
    updateAll();
  });

  // Toggle FX (Partículas y Animaciones Ambientales)
  $('fxToggleBtn')?.addEventListener('click', () => {
    state.fxEnabled = !state.fxEnabled;
    $('fxToggleBtn').classList.toggle('active', state.fxEnabled);
    effects?.setEnabled(state.fxEnabled);
  });

  // Modo Didáctico vs. Auditoría Física
  $('modeDidacticBtn')?.addEventListener('click', () => setGlobalMode('didactic'));
  $('modeAuditBtn')?.addEventListener('click', () => setGlobalMode('audit'));

  // Pestañas del Túnel de Viento
  document.querySelectorAll('[data-tunnel-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-tunnel-tab');
      const mapModel = { hawt: 'bergey15', vawt: 'qr6', viv: 'vortex_tacoma', dawt: 'windlens_3kw', awe: 'skysails_pn14' };
      setTunnelMode(m);
      if (mapModel[m]) {
        selectTurbine(mapModel[m], true);
      }
    });
  });

  // Pausar / Reanudar Túnel
  $('tunnelPauseBtn')?.addEventListener('click', () => {
    const running = tunnel?.togglePause();
    $('tunnelPauseBtn').textContent = running ? 'Pausar flujo' : 'Reanudar flujo';
  });

  // Slider rápido de viento en Hero
  $('heroWindSlider')?.addEventListener('input', (e) => {
    state.site.vRef = parseFloat(e.target.value);
    state.activePresetId = '';
    syncControlsFromState();
    renderSitePresets();
    updateAll(false);
  });

  // Selector de modelo activo en Simulador
  $('activeTurbineSelect')?.addEventListener('change', (e) => {
    selectTurbine(e.target.value, true);
  });

  // Sliders del Simulador Físico
  const bindSlider = (id, key, parser = parseFloat) => {
    $(id)?.addEventListener('input', (e) => {
      state.site[key] = parser(e.target.value);
      state.activePresetId = '';
      if (key === 'vRef' && $('heroWindSlider')) $('heroWindSlider').value = state.site.vRef;
      renderSitePresets();
      updateAll(false);
    });
    $(id)?.addEventListener('change', () => {
      effects?.pulseElements(['kpiAepReal', 'kpiCfReal', 'kpiVhub', 'kpiLcoe']);
    });
  };

  bindSlider('sliderVref', 'vRef');
  bindSlider('sliderHub', 'hubHeightM');
  bindSlider('sliderZ0', 'z0');
  bindSlider('sliderWeibullK', 'weibullK');
  bindSlider('sliderAltitude', 'altitudeM');
  bindSlider('sliderTemp', 'tempC');
  bindSlider('sliderTurb', 'turbulenceTI');
  bindSlider('sliderYaw', 'yawDeg');
  bindSlider('sliderAvail', 'availabilityPct');
  bindSlider('sliderElecPrice', 'electricityPriceEur');

  // Comparador Cara a Cara
  const cmpSelects = [$('cmpSelect0'), $('cmpSelect1'), $('cmpSelect2')];
  cmpSelects.forEach((sel, idx) => {
    sel?.addEventListener('change', (e) => {
      state.compareIds[idx] = e.target.value;
      updateAll(false);
    });
  });

  document.querySelectorAll('[data-compare-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = COMPARE_PRESETS.find((p) => p.id === btn.getAttribute('data-compare-preset'));
      if (!preset) return;
      state.compareIds = [...preset.ids];
      cmpSelects.forEach((s, i) => {
        if (s) s.value = state.compareIds[i];
      });
      updateAll(false);
    });
  });

  $('cmpChartAepBtn')?.addEventListener('click', () => {
    state.compareChartMode = 'aep';
    $('cmpChartAepBtn').classList.add('active');
    $('cmpChartCurveBtn').classList.remove('active');
    updateAll(false);
  });

  $('cmpChartCurveBtn')?.addEventListener('click', () => {
    state.compareChartMode = 'curve';
    $('cmpChartCurveBtn').classList.add('active');
    $('cmpChartAepBtn').classList.remove('active');
    updateAll(false);
  });

  // Filtros de Casos Reales
  document.querySelectorAll('[data-case-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.caseFilter = btn.getAttribute('data-case-filter');
      document.querySelectorAll('[data-case-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderFieldCases();
    });
  });

  // Exportar JSON del escenario simulado
  $('exportJsonBtn')?.addEventListener('click', () => {
    if (!lastSimulation) return;
    const payload = {
      app: 'AERO·LAB // Observatorio Eólico de Precisión',
      exportedAt: new Date().toISOString(),
      model: lastSimulation.turbine.name,
      siteParameters: lastSimulation.site,
      airDensityKgM3: Number(lastSimulation.air.rho.toFixed(4)),
      hubWindSpeedMs: Number(lastSimulation.shear.vHub.toFixed(2)),
      aepCatalogKWh: Math.round(lastSimulation.aepCatalogKWh),
      aepRealNetKWh: Math.round(lastSimulation.aepRealNetKWh),
      capacityFactorRealPct: Number(lastSimulation.cfRealPct.toFixed(2)),
      lcoeEurKWh: Number.isFinite(lastSimulation.economics.lcoeEurKWh) ? Number(lastSimulation.economics.lcoeEurKWh.toFixed(3)) : null,
      waterfall: lastSimulation.waterfall
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aerolab_${lastSimulation.turbine.id}_${Math.round(state.site.vRef * 10)}ms.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Imprimir / Guardar PDF
  $('printReportBtn')?.addEventListener('click', () => {
    window.print();
  });
}

function setGlobalMode(mode) {
  state.mode = mode;
  document.body.setAttribute('data-mode', mode);
  $('modeDidacticBtn')?.classList.toggle('active', mode === 'didactic');
  $('modeAuditBtn')?.classList.toggle('active', mode === 'audit');
}

function init() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.body.setAttribute('data-mode', state.mode);

  // Inicializar motor de efectos, partículas ambientales y scroll-reveals
  effects = new PageEffects();
  state.fxEnabled = effects.enabled;
  $('fxToggleBtn')?.classList.toggle('active', state.fxEnabled);

  // Poblar selectores de modelos
  populateTurbineSelects([$('activeTurbineSelect')], [state.activeTurbineId]);
  populateTurbineSelects([$('cmpSelect0'), $('cmpSelect1'), $('cmpSelect2')], state.compareIds);

  // Renderizar botones presets del comparador
  const cmpPresetBar = $('comparePresetsBar');
  if (cmpPresetBar) {
    cmpPresetBar.innerHTML = COMPARE_PRESETS.map(
      (p) => `<button type="button" data-compare-preset="${p.id}" class="preset-btn text-xs px-3 py-1.5 rounded-lg cursor-pointer">${p.label}</button>`
    ).join('');
  }

  // Inicializar Túnel de Viento y Gráficas
  const tunnelCanvas = $('windTunnelCanvas');
  if (tunnelCanvas) {
    tunnel = new WindTunnelCanvas(tunnelCanvas);
  }
  charts = new ChartsController();

  renderTechFamilies();
  renderSitePresets();
  renderFieldCases();
  renderCertifications();
  syncControlsFromState();
  bindEvents();
  setTunnelMode(state.tunnelMode);
  updateAll(false);
  hasInitialized = true;
}

document.addEventListener('DOMContentLoaded', init);
