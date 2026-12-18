/**
 * Orquestador Principal de AERO·LAB // Observatorio Eólico de Precisión
 * 9 familias tecnológicas · 22 modelos reales verificados · 7 regímenes en túnel 2D
 */

import { TECH_FAMILIES, TURBINES, getTurbineById } from '../data/turbines.js';
import { FIELD_CASES } from '../data/cases.js';
import { CERTIFICATIONS, SITE_PRESETS } from '../data/certifications.js';
import { simulateTurbine, calcStrouhalFreq } from '../physics/engine.js';
import { buildAuditEquations } from '../physics/formulas.js';
import { WindTunnelCanvas } from './windTunnel.js';
import { ChartsController } from './charts.js';
import { COMPARE_PRESETS, renderComparatorTable, populateTurbineSelects } from './comparator.js';
import { PageEffects } from './effects.js';
import { getTurbineMedia, wireImageFallbacks, PhotoLightbox } from './media.js';
import { GlossaryWidget } from './glossary.js';
import { WorkshopController } from './workshop.js';

const state = {
  theme: 'dark',
  mode: 'didactic', // 'didactic' | 'audit'
  fxEnabled: true,
  activeWorkspace: 'explore', // 'explore' | 'simulate' | 'compare' | 'field'
  activeSimSubtab: 'sim',    // 'sim' | 'workshop' | 'audit'
  activeTurbineId: 'bergey15',
  tunnelMode: 'hawt',
  techFilter: 'all',
  galleryFilter: 'all',
  compareIds: ['bergey15', 'qr6', 'windlens_3kw'],
  compareChartMode: 'aep', // 'aep' | 'curve'
  compareEqualHeight: false,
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
let lightbox = null;
let workshop = null;
let lastSimulation = null;
let hasInitialized = false;
let pendingUpdateRaf = null;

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

/**
 * Evita recalcular/redibujar más de una vez por frame durante arrastres rápidos de slider.
 */
function scheduleUpdate(withPulse = false) {
  if (pendingUpdateRaf) return;
  pendingUpdateRaf = requestAnimationFrame(() => {
    pendingUpdateRaf = null;
    updateAll(withPulse);
  });
}

/* ==========================================================================
   Renderizado de secciones
   ========================================================================== */

function renderTechFamilies() {
  const container = $('techFamiliesGrid');
  if (!container) return;

  const filtered = state.techFilter === 'all'
    ? TECH_FAMILIES
    : TECH_FAMILIES.filter((t) => t.categoryGroup === state.techFilter);

  container.innerHTML = filtered.map(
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
          data-rep-model="${tech.repModelId}"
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
      selectTurbine(modelId, true);
      $('heroSection')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  effects?.observeReveals(container);
}

function renderModelsGallery() {
  const container = $('modelsGalleryGrid');
  if (!container) return;

  const filtered = TURBINES.filter((t) => {
    if (state.galleryFilter === 'all') return true;
    if (state.galleryFilter === 'pico_micro') return t.category === 'pico' || t.category === 'micro';
    return t.category === state.galleryFilter;
  });

  container.innerHTML = filtered.map((t, idx) => {
    const media = getTurbineMedia(t);
    const pStr = t.ratedPowerKW >= 1000 ? `${t.ratedPowerKW / 1000} MW` : `${t.ratedPowerKW} kW`;
    const isActive = t.id === state.activeTurbineId;
    return `
    <article class="surface-card card-interactive rounded-2xl overflow-hidden flex flex-col justify-between ${isActive ? 'ring-1 ring-[var(--accent-wind)]' : ''}" data-reveal="up" data-stagger="${idx % 4}">
      <div>
        <div class="photo-frame h-40 w-full overflow-hidden border-0 border-b border-[var(--border-hairline)]">
          <img
            src="${media.imageUrl}"
            alt="Foto real de ${t.name}"
            data-turbine-img="${t.id}"
            loading="lazy"
            referrerpolicy="no-referrer"
            class="turbine-photo w-full h-full object-cover cursor-zoom-in"
            title="Haz clic para ampliar (${media.credit})"
          />
          <span class="absolute top-2 left-2 tunnel-hud-chip rounded-md px-2 py-0.5 text-[10px] font-mono-tech font-semibold">${pStr}</span>
          <span class="absolute top-2 right-2 tunnel-hud-chip rounded-md px-2 py-0.5 text-[10px] font-mono-tech text-cyan-300">D ${t.rotorDiameterM} m</span>
        </div>
        <div class="p-3.5">
          <div class="text-[10px] font-mono-tech uppercase tracking-wider text-muted-var">${t.categoryLabel}</div>
          <h3 class="font-display text-sm font-bold text-primary-var mt-0.5 leading-snug">${t.name}</h3>
          <div class="text-[11px] text-secondary-var mt-0.5">${t.manufacturer} (${t.country})</div>
          <div class="flex flex-wrap gap-1 mt-2">
            <span class="text-[10px] font-mono-tech px-1.5 py-0.5 rounded bg-wind-dim text-wind">${t.certifications[0]}</span>
            <span class="text-[10px] font-mono-tech px-1.5 py-0.5 rounded surface-inset text-secondary-var">A ${t.sweptAreaM2} m²</span>
          </div>
        </div>
      </div>
      <div class="px-3.5 pb-3.5 pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px]">
        <button type="button" data-zoom-model="${t.id}" class="text-secondary-var hover:text-[var(--text-primary)] cursor-pointer">Ampliar foto</button>
        <button type="button" data-sim-model="${t.id}" class="font-semibold text-wind hover:underline cursor-pointer">Simular →</button>
      </div>
    </article>`;
  }).join('');

  wireImageFallbacks(container, getTurbineById, (t, src) => lightbox?.open(t, src));

  container.querySelectorAll('[data-zoom-model]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = getTurbineById(btn.getAttribute('data-zoom-model'));
      lightbox?.open(t);
    });
  });

  container.querySelectorAll('[data-sim-model]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectTurbine(btn.getAttribute('data-sim-model'), true);
      setWorkspace('simulate');
      setSimSubtab('sim');
      $('simulatorSection')?.scrollIntoView({ behavior: 'smooth' });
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
    bahrain: { preset: 'offshore_coast', model: 'bahrain_225', hub: 130 },
    'bmw-aeromine': { preset: 'suburban', model: 'aeromine_5kw', hub: 15 },
    powernest: { preset: 'suburban', model: 'aeromine_5kw', hub: 45 },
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
      selectTurbine(cfg.model, false, cfg.hub);
      renderSitePresets();
      setWorkspace('simulate');
      setSimSubtab('sim');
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
   Actualización Reactiva Global (con rango dinámico físico de altura z)
   ========================================================================== */

function configureHubSliderForTurbine(turbine, explicitHub = null) {
  const slider = $('sliderHub');
  const minH = turbine.minHubHeightM ?? 6;
  const maxH = turbine.maxHubHeightM ?? 45;
  const stepH = maxH > 120 ? 5 : 1;

  if (slider) {
    slider.min = String(minH);
    slider.max = String(maxH);
    slider.step = String(stepH);
  }

  const target = explicitHub !== null ? explicitHub : turbine.defaultHubHeightM;
  state.site.hubHeightM = Math.max(minH, Math.min(maxH, target));
}

function selectTurbine(id, useDefaultHub = true, explicitHub = null) {
  const t = getTurbineById(id);
  state.activeTurbineId = t.id;
  if (useDefaultHub || explicitHub !== null) {
    configureHubSliderForTurbine(t, explicitHub);
  } else {
    configureHubSliderForTurbine(t, state.site.hubHeightM);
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
    hawt: 'Disco actuador HAWT: expansión del tubo de corriente, extracción óptima ≤ 59,3% y sensibilidad a yaw (θ).',
    vawt: 'Rotor helicoidal VAWT: omnidireccional 360°, menor ruido pero pala atravesando su propia estela.',
    savonius: 'Savonius en "S" (arrastre): par de arranque extremo y supervivencia ártica, limitado físicamente a TSR < 1 y Cp ≤ 0,20.',
    viv: 'Vortex Bladeless (VIV): desprendimiento alterno de vórtices de von Kármán (St ≈ 0,20) y resonancia sin palas.',
    dawt: 'WindLens (DAWT): la brida trasera induce depresión y acelera el flujo en la garganta (v_rotor > v∞).',
    bawt: 'Canal Venturi / Bernoulli (Bahrain WTC · Aeromine): perfiles o torres estáticas acelerando el flujo hacia el rotor.',
    awe: 'Cometa SkySails (AWE): vuelo cruzado en "8" a 150–600 m en ciclo yo-yo (ecuación límite de Loyd).'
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
  const s = sim.site;
  const t = sim.turbine;

  $('valVref').textContent = `${fmtDec(s.vRef, 1)} m/s`;
  $('heroWindVal').textContent = `${fmtDec(s.vRef, 1)} m/s`;
  $('valHub').textContent = t.architecture === 'awe'
    ? `${fmtInt(s.hubHeightM)} m (vuelo cometa)`
    : `${fmtInt(s.hubHeightM)} m (${t.minHubHeightM ?? 6}–${t.maxHubHeightM ?? 45} m)`;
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
    $('hudKinVal').textContent = `${fmtInt(s.hubHeightM)} m`;
  } else {
    $('hudKinLabel').textContent = 'Velocidad Rotor';
    $('hudKinVal').textContent = `${fmtInt(sim.kinematics.rpm)} RPM`;
  }
  $('hudPowerNow').textContent = sim.instant.powerKW >= 1000
    ? `${fmtDec(sim.instant.powerKW / 1000, 2)} MW`
    : sim.instant.powerKW < 1
      ? `${fmtInt(sim.instant.powerKW * 1000)} W`
      : `${fmtDec(sim.instant.powerKW, 2)} kW`;

  // KPIs Principales del Simulador
  const aepNetEl = $('kpiAepReal');
  aepNetEl.textContent = Math.abs(sim.aepRealNetKWh) >= 1000000
    ? `${fmtDec(sim.aepRealNetKWh / 1000000, 2)} GWh`
    : `${fmtInt(sim.aepRealNetKWh)} kWh`;
  aepNetEl.className = `font-mono-tech text-2xl sm:text-3xl font-bold mt-1 ${sim.aepRealNetKWh <= 0 ? 'text-loss' : 'text-energy'}`;

  const gapBadge = $('kpiAepGap');
  const catStr = sim.aepCatalogKWh >= 1000000
    ? `${fmtDec(sim.aepCatalogKWh / 1000000, 2)} GWh`
    : `${fmtInt(sim.aepCatalogKWh)} kWh`;
  gapBadge.textContent = `Catálogo: ${catStr} (${sim.gapPct >= 0 ? '+' : ''}${fmtDec(sim.gapPct, 1)}%)`;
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
    ? `Payback ~${fmtDec(pb, 1)} años · ${sim.economics.co2AvoidedKg >= 1000000 ? `${fmtDec(sim.economics.co2AvoidedKg / 1000, 0)} t` : `${fmtInt(sim.economics.co2AvoidedKg)} kg`} CO₂/año`
    : `Sin amortización en vida útil (${t.lifetimeYears} años)`;

  const media = getTurbineMedia(t);
  const metaEl = $('activeModelMeta');
  if (metaEl) {
    metaEl.innerHTML = `
      <div class="flex flex-col sm:flex-row gap-4 items-start">
        <div class="photo-frame rounded-xl w-full sm:w-52 h-36 shrink-0 overflow-hidden">
          <img
            src="${media.imageUrl}"
            alt="Foto real de referencia de ${t.name}"
            data-turbine-img="${t.id}"
            loading="lazy"
            referrerpolicy="no-referrer"
            class="turbine-photo w-full h-full object-cover cursor-zoom-in"
            title="Haz clic para ampliar (${media.credit})"
          />
          <span class="absolute bottom-1.5 right-1.5 tunnel-hud-chip rounded px-1.5 py-0.5 text-[9px] font-mono-tech pointer-events-none">Ampliar ⤢</span>
        </div>
        <div class="flex-1 min-w-0">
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
          <div class="mt-2 text-[10px] text-muted-var flex flex-wrap items-center justify-between gap-2">
            <span>Foto ref.: ${media.credit}</span>
            <a href="${media.sourceUrl}" target="_blank" rel="noopener noreferrer" class="text-wind hover:underline">Fuente oficial ↗</a>
          </div>
        </div>
      </div>
    `;
    wireImageFallbacks(metaEl, getTurbineById, (turb, src) => lightbox?.open(turb, src));
  }
}

function updateAll(withPulse = false) {
  const turbine = getTurbineById(state.activeTurbineId);
  const sim = simulateTurbine(turbine, state.site);
  lastSimulation = sim;

  updateLabelsAndKPIs(sim);

  effects?.setWindSpeed(sim.shear.vHub);
  if (withPulse && hasInitialized) {
    effects?.pulseElements(['kpiAepReal', 'kpiCfReal', 'kpiVhub', 'kpiLcoe', 'hudPowerNow']);
  }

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

  charts?.renderPowerCurve($('powerCurveChart'), sim);
  charts?.renderWeibull($('weibullChart'), sim);
  charts?.renderWaterfall($('waterfallChart'), sim);

  renderAuditEquations(sim);

  const cmpSims = renderComparatorTable(
    $('comparatorTableWrap'),
    $('comparatorVerdict'),
    state.compareIds,
    state.site,
    state.compareEqualHeight,
    (turb, src) => lightbox?.open(turb, src)
  );
  charts?.renderComparison($('compareChart'), cmpSims, state.compareChartMode);
}

/* ==========================================================================
   Eventos e Inicialización
   ========================================================================== */

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  const label = state.theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro';
  if ($('themeToggleLabel')) $('themeToggleLabel').textContent = label;
  if ($('mobileThemeBtn')) $('mobileThemeBtn').textContent = label;
  effects?.setTheme(state.theme);
  workshop?.refreshTheme();
  updateAll(false);
}

function toggleFx() {
  state.fxEnabled = !state.fxEnabled;
  $('fxToggleBtn')?.classList.toggle('active', state.fxEnabled);
  $('mobileFxBtn')?.classList.toggle('active', state.fxEnabled);
  effects?.setEnabled(state.fxEnabled);
}

function exportJson() {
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
}

function bindEvents() {
  $('themeToggleBtn')?.addEventListener('click', toggleTheme);
  $('mobileThemeBtn')?.addEventListener('click', toggleTheme);

  $('fxToggleBtn')?.addEventListener('click', toggleFx);
  $('mobileFxBtn')?.addEventListener('click', toggleFx);

  $('exportJsonBtn')?.addEventListener('click', exportJson);
  $('mobileJsonBtn')?.addEventListener('click', exportJson);

  $('printReportBtn')?.addEventListener('click', () => window.print());
  $('mobilePdfBtn')?.addEventListener('click', () => window.print());

  $('modeDidacticBtn')?.addEventListener('click', () => setGlobalMode('didactic'));
  $('modeAuditBtn')?.addEventListener('click', () => setGlobalMode('audit'));

  // Filtros del Atlas de Tecnologías (9 familias)
  document.querySelectorAll('[data-tech-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.techFilter = btn.getAttribute('data-tech-filter');
      document.querySelectorAll('[data-tech-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderTechFamilies();
    });
  });

  // Filtros de la Galería Fotográfica Real (22 modelos)
  document.querySelectorAll('[data-gallery-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.galleryFilter = btn.getAttribute('data-gallery-filter');
      document.querySelectorAll('[data-gallery-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderModelsGallery();
    });
  });

  // Pestañas del Túnel de Viento (sin doble cálculo)
  document.querySelectorAll('[data-tunnel-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-tunnel-tab');
      const mapModel = {
        hawt: 'bergey15',
        vawt: 'qr6',
        savonius: 'windside_ws4',
        viv: 'vortex_tacoma',
        dawt: 'windlens_3kw',
        bawt: 'bahrain_225',
        awe: 'skysails_pn14'
      };
      if (mapModel[m]) {
        selectTurbine(mapModel[m], true);
      } else {
        setTunnelMode(m);
      }
    });
  });

  $('tunnelPauseBtn')?.addEventListener('click', () => {
    const running = tunnel?.togglePause();
    $('tunnelPauseBtn').textContent = running ? 'Pausar flujo' : 'Reanudar flujo';
  });

  $('heroWindSlider')?.addEventListener('input', (e) => {
    state.site.vRef = parseFloat(e.target.value);
    state.activePresetId = '';
    syncControlsFromState();
    renderSitePresets();
    scheduleUpdate(false);
  });

  $('activeTurbineSelect')?.addEventListener('change', (e) => {
    selectTurbine(e.target.value, true);
  });

  const bindSlider = (id, key, parser = parseFloat) => {
    $(id)?.addEventListener('input', (e) => {
      state.site[key] = parser(e.target.value);
      state.activePresetId = '';
      if (key === 'vRef' && $('heroWindSlider')) $('heroWindSlider').value = state.site.vRef;
      renderSitePresets();
      scheduleUpdate(false);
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

  $('cmpEqualHeightBtn')?.addEventListener('click', () => {
    state.compareEqualHeight = !state.compareEqualHeight;
    $('cmpEqualHeightBtn').classList.toggle('active', state.compareEqualHeight);
    $('cmpEqualHeightBtn').textContent = state.compareEqualHeight ? 'Altura igualada' : 'Altura propia modelo';
    updateAll(false);
  });

  document.querySelectorAll('[data-case-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.caseFilter = btn.getAttribute('data-case-filter');
      document.querySelectorAll('[data-case-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderFieldCases();
    });
  });
  document.querySelectorAll('[data-ws-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setWorkspace(btn.getAttribute('data-ws-tab'));
    });
  });

  document.querySelectorAll('[data-sim-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSimSubtab(btn.getAttribute('data-sim-subtab'));
    });
  });
}

function setWorkspace(wsId) {
  state.activeWorkspace = wsId;
  document.querySelectorAll('[data-workspace]').forEach((el) => {
    const isMatch = el.getAttribute('data-workspace') === wsId;
    el.classList.toggle('hidden', !isMatch);
    if (isMatch) {
      el.querySelectorAll('[data-reveal]').forEach((r) => r.classList.add('is-revealed'));
    }
  });
  document.querySelectorAll('[data-ws-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-ws-tab') === wsId);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (wsId === 'simulate') {
    setSimSubtab(state.activeSimSubtab);
  }
  if (wsId === 'compare') {
    updateAll(false);
  }
}

function setSimSubtab(subId) {
  state.activeSimSubtab = subId;
  const map = {
    sim: $('simulatorSection'),
    workshop: $('workshopSection'),
    audit: $('auditSection')
  };
  Object.entries(map).forEach(([k, el]) => {
    if (!el) return;
    const show = k === subId;
    el.classList.toggle('hidden', !show);
    if (show) {
      el.querySelectorAll('[data-reveal]').forEach((r) => r.classList.add('is-revealed'));
    }
  });
  document.querySelectorAll('[data-sim-subtab]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-sim-subtab') === subId);
  });
  if (subId === 'workshop') {
    workshop?.refreshTheme();
  } else if (subId === 'sim') {
    updateAll(false);
  }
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

  effects = new PageEffects();
  lightbox = new PhotoLightbox();
  new GlossaryWidget();
  state.fxEnabled = effects.enabled;
  $('fxToggleBtn')?.classList.toggle('active', state.fxEnabled);
  $('mobileFxBtn')?.classList.toggle('active', state.fxEnabled);

  populateTurbineSelects([$('activeTurbineSelect')], [state.activeTurbineId]);
  populateTurbineSelects([$('cmpSelect0'), $('cmpSelect1'), $('cmpSelect2')], state.compareIds);

  const cmpPresetBar = $('comparePresetsBar');
  if (cmpPresetBar) {
    cmpPresetBar.innerHTML = COMPARE_PRESETS.map(
      (p) => `<button type="button" data-compare-preset="${p.id}" class="preset-btn text-xs px-3 py-1.5 rounded-lg cursor-pointer">${p.label}</button>`
    ).join('');
  }

  const tunnelCanvas = $('windTunnelCanvas');
  if (tunnelCanvas) {
    tunnel = new WindTunnelCanvas(tunnelCanvas);
  }
  charts = new ChartsController();
  workshop = new WorkshopController();

  configureHubSliderForTurbine(getTurbineById(state.activeTurbineId));
  renderTechFamilies();
  renderModelsGallery();
  renderSitePresets();
  renderFieldCases();
  renderCertifications();
  syncControlsFromState();
  bindEvents();
  setTunnelMode(state.tunnelMode);
  setSimSubtab(state.activeSimSubtab);
  setWorkspace(state.activeWorkspace);
  updateAll(false);
  hasInitialized = true;
}

document.addEventListener('DOMContentLoaded', init);
