/**
 * Taller de Pruebas Eólico Independiente (BEM + DMST) — Aero-lab CoopGeeni
 * Permite cargar cualquier modelo base o diseñar desde cero combinando:
 * arquitectura, perfil aerodinámico, nº palas, diámetro, solidez, pitch, superficie,
 * altura de buje, potencia del generador, tren de potencia, control y viento de ensayo.
 * Incluye banco de pruebas para guardar y comparar hasta 4 configuraciones simultáneas.
 */

import { TURBINES, getTurbineById } from '../data/turbines.js';
import {
  BLADE_PROFILES,
  DRIVETRAIN_OPTIONS,
  SURFACE_CONDITIONS,
  CONTROL_STRATEGIES,
  getProfileById,
  simulateCustomDesign
} from '../physics/bem.js';

const DEFAULT_DESIGN = {
  label: 'Prototipo HAWT 3P · SG6043',
  architecture: 'hawt',
  profileId: 'sg6043',
  blades: 3,
  rotorDiameterM: 5.5,
  rotorHeightRatio: 1.4,
  solidityMult: 1.0,
  pitchDeg: 0.0,
  helicalTwistDeg: 60,
  savoniusOverlap: 0.20,
  surfaceCondition: 'clean',
  hubHeightM: 18,
  ratedPowerKW: 5.0,
  drivetrain: 'direct_pmdd',
  control: 'pitch',
  vTipMaxMs: 65,
  vRef: 6.0,
  z0: 0.03,
  weibullK: 2.0,
  altitudeM: 250,
  tempC: 15,
  turbulenceTI: 14
};

const QUICK_BUILDS = {
  micro_sg: {
    ...DEFAULT_DESIGN,
    label: 'Micro HAWT 3P · SG6043 (3,2 m)',
    architecture: 'hawt',
    profileId: 'sg6043',
    blades: 3,
    rotorDiameterM: 3.2,
    hubHeightM: 12,
    ratedPowerKW: 1.8,
    solidityMult: 1.05,
    vTipMaxMs: 60
  },
  mini_nrel: {
    ...DEFAULT_DESIGN,
    label: 'Mini HAWT 3P · NREL S822 (10 m)',
    architecture: 'hawt',
    profileId: 'nrel_s822',
    blades: 3,
    rotorDiameterM: 10.0,
    hubHeightM: 24,
    ratedPowerKW: 18.0,
    solidityMult: 1.0,
    drivetrain: 'gearbox_1',
    vTipMaxMs: 72
  },
  vawt_urban: {
    ...DEFAULT_DESIGN,
    label: 'VAWT H-Rotor 3P · NACA 0018',
    architecture: 'vawt',
    profileId: 'naca0018',
    blades: 3,
    rotorDiameterM: 3.6,
    rotorHeightRatio: 1.45,
    hubHeightM: 14,
    ratedPowerKW: 2.5,
    solidityMult: 1.0,
    control: 'stall',
    vTipMaxMs: 46,
    z0: 0.40,
    turbulenceTI: 22
  },
  diy_piggott: {
    ...DEFAULT_DESIGN,
    label: 'Autoconstrucción 5P · Madera',
    architecture: 'hawt',
    profileId: 'piggott_wood',
    blades: 5,
    rotorDiameterM: 3.0,
    hubHeightM: 12,
    ratedPowerKW: 1.2,
    solidityMult: 1.25,
    control: 'furling',
    vTipMaxMs: 52
  }
};

function getThemeColors() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  return {
    isLight,
    text: isLight ? '#473d22' : '#d5d0ca',
    muted: isLight ? '#7a6c4b' : '#9c9386',
    grid: isLight ? 'rgba(71, 61, 34, 0.10)' : 'rgba(213, 208, 202, 0.12)',
    tooltipBg: isLight ? '#2e2715' : '#12100a',
    tooltipBorder: isLight ? '#473d22' : 'rgba(213, 208, 202, 0.28)',
    wind: isLight ? '#5c7e31' : '#87b34c',
    windFill: isLight ? 'rgba(108, 145, 59, 0.16)' : 'rgba(135, 179, 76, 0.16)',
    energy: isLight ? '#a68900' : '#fde11a',
    energyFill: isLight ? 'rgba(253, 225, 26, 0.24)' : 'rgba(253, 225, 26, 0.16)',
    warn: isLight ? '#c26a00' : '#f59e0b',
    loss: isLight ? '#c93b3b' : '#e85d5d',
    savedPalette: isLight
      ? ['#0284c7', '#9333ea', '#c26a00', '#be123c']
      : ['#38bdf8', '#c084fc', '#fb923c', '#f43f5e']
  };
}

function $(id) {
  return document.getElementById(id);
}

function fmtInt(n) {
  return Number.isFinite(n) ? Math.round(n).toLocaleString('es-ES') : '—';
}

function fmtDec(n, d = 2) {
  return Number.isFinite(n)
    ? n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
    : '—';
}

function mapTurbineToDesign(turbine, currentSite) {
  const fam = turbine.family || 'hawt';
  let architecture = 'hawt';
  let profileId = 'naca4412';

  if (turbine.id === 'liam_f1') {
    architecture = 'archimedes';
    profileId = 'naca4412';
  } else if (fam === 'savonius') {
    architecture = 'savonius';
    profileId = 'naca0018';
  } else if (fam === 'vawt' || fam === 'bawt') {
    architecture = 'vawt';
    profileId = 'naca0018';
  } else if (turbine.rotorDiameterM < 4.2) {
    profileId = 'sg6043';
  } else if (turbine.rotorDiameterM < 16) {
    profileId = 'nrel_s822';
  } else {
    profileId = 'nrel_s809';
  }

  const diameter = Math.max(0.8, Math.min(60, turbine.rotorDiameterM || 5));
  const hubHeight = Math.max(
    Math.ceil(diameter / 2 + 3),
    Math.min(120, turbine.defaultHubHeightM || Math.round(diameter * 2.2))
  );
  const ratedKW = Math.max(0.2, Math.min(500, turbine.ratedPowerKW || 5));
  const blades = turbine.blades && Number.isFinite(turbine.blades) ? Math.max(2, Math.min(8, turbine.blades)) : 3;

  return {
    ...DEFAULT_DESIGN,
    ...currentSite,
    label: `Base: ${turbine.name}`,
    architecture,
    profileId,
    blades,
    rotorDiameterM: Number(diameter.toFixed(1)),
    hubHeightM: Math.round(hubHeight),
    ratedPowerKW: Number(ratedKW.toFixed(1)),
    drivetrain: ratedKW > 30 ? 'gearbox_1' : 'direct_pmdd',
    control: ratedKW >= 10 ? 'pitch' : (architecture === 'hawt' ? 'furling' : 'stall'),
    vTipMaxMs: architecture === 'savonius' ? 35 : architecture === 'vawt' ? 48 : (ratedKW >= 15 ? 74 : 64)
  };
}

export class WorkshopController {
  constructor() {
    this.design = { ...DEFAULT_DESIGN };
    this.savedConfigs = [];
    this.lastResult = null;
    this.powerChart = null;
    this.cpChart = null;
    this.rotorAngle = 0;
    this.rafId = null;
    this.pendingCalcRaf = null;
    this.lastFrameTs = 0;

    if (!$('workshopSection')) return;
    this.populateSelects();
    this.syncInputsFromDesign();
    this.bindEvents();
    this.runSimulation();
    this.startRotorLoop();
  }

  populateSelects() {
    const baseSel = $('wsBaseModelSelect');
    if (baseSel) {
      baseSel.innerHTML = `<option value="">— Diseño libre (personalizado) —</option>` +
        TURBINES.map((t) => `<option value="${t.id}">${t.name} (${t.ratedPowerKW} kW · Ø ${t.rotorDiameterM} m)</option>`).join('');
    }

    const profSel = $('wsProfileSelect');
    if (profSel) {
      profSel.innerHTML = BLADE_PROFILES.map(
        (p) => `<option value="${p.id}">${p.name}</option>`
      ).join('');
    }

    const driveSel = $('wsDrivetrainSelect');
    if (driveSel) {
      driveSel.innerHTML = Object.entries(DRIVETRAIN_OPTIONS)
        .map(([k, v]) => `<option value="${k}">${v.label} (${Math.round(v.eta * 100)}%)</option>`)
        .join('');
    }

    const surfSel = $('wsSurfaceSelect');
    if (surfSel) {
      surfSel.innerHTML = Object.entries(SURFACE_CONDITIONS)
        .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
        .join('');
    }

    const ctrlSel = $('wsControlSelect');
    if (ctrlSel) {
      ctrlSel.innerHTML = Object.entries(CONTROL_STRATEGIES)
        .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
        .join('');
    }
  }

  syncInputsFromDesign() {
    const d = this.design;
    const setVal = (id, v) => { const el = $(id); if (el) el.value = String(v); };

    setVal('wsArchSelect', d.architecture);
    setVal('wsProfileSelect', d.profileId);
    setVal('wsBladesSlider', d.blades);
    setVal('wsDiameterSlider', d.rotorDiameterM);
    setVal('wsSoliditySlider', d.solidityMult);
    setVal('wsPitchSlider', d.pitchDeg);
    setVal('wsHelicalSlider', d.helicalTwistDeg ?? 60);
    setVal('wsOverlapSlider', d.savoniusOverlap ?? 0.20);
    setVal('wsSurfaceSelect', d.surfaceCondition);
    setVal('wsHubSlider', d.hubHeightM);
    setVal('wsRatedSlider', d.ratedPowerKW);
    setVal('wsDrivetrainSelect', d.drivetrain);
    setVal('wsControlSelect', d.control);
    setVal('wsTipSpeedSlider', d.vTipMaxMs);
    setVal('wsVrefSlider', d.vRef);
    setVal('wsZ0Slider', d.z0);
    setVal('wsWeibullKSlider', d.weibullK);
    setVal('wsAltSlider', d.altitudeM);
    setVal('wsTempSlider', d.tempC);
    setVal('wsTiSlider', d.turbulenceTI);

    this.updateLabels();
  }

  updateLabels() {
    const d = this.design;
    const setTxt = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    const prof = getProfileById(d.profileId);

    setTxt('wsBladesVal', `${d.blades} palas`);
    setTxt('wsDiameterVal', `${fmtDec(d.rotorDiameterM, 1)} m`);
    setTxt('wsSolidityVal', `${fmtDec(d.solidityMult, 2)}×`);
    setTxt('wsPitchVal', `${d.pitchDeg >= 0 ? '+' : ''}${fmtDec(d.pitchDeg, 1)}°`);
    setTxt('wsHelicalVal', `${Math.round(d.helicalTwistDeg ?? 60)}°`);
    setTxt('wsOverlapVal', fmtDec(d.savoniusOverlap ?? 0.20, 2));
    $('wsHelicalGroup')?.classList.toggle('hidden', d.architecture !== 'vawt');
    $('wsOverlapGroup')?.classList.toggle('hidden', d.architecture !== 'savonius');
    $('wsAirfoilGroup')?.classList.toggle('hidden', d.architecture === 'savonius');
    $('wsPitchGroup')?.classList.toggle('hidden', d.architecture === 'savonius');
    setTxt('wsHubVal', `${Math.round(d.hubHeightM)} m`);
    setTxt('wsRatedVal', `${fmtDec(d.ratedPowerKW, 1)} kW`);
    setTxt('wsTipSpeedVal', `${Math.round(d.vTipMaxMs)} m/s`);
    setTxt('wsVrefVal', `${fmtDec(d.vRef, 1)} m/s`);
    setTxt('wsZ0Val', `${fmtDec(d.z0, 3)} m`);
    setTxt('wsWeibullKVal', fmtDec(d.weibullK, 2));
    setTxt('wsAltVal', `${Math.round(d.altitudeM)} m`);
    setTxt('wsTempVal', `${Math.round(d.tempC)} °C`);
    setTxt('wsTiVal', `${Math.round(d.turbulenceTI)} %`);
    setTxt('wsProfileNote', prof.note);
    this.renderAirfoilGallery();
  }

  buildAirfoilSvg(prof) {
    const w = 120;
    const h = 38;
    const chord = 104;
    const ox = 8;
    const oy = 21;
    const tFrac = prof.thicknessPct / 100;
    const mFrac = prof.camberPct / 100;
    const N = 22;
    const top = [];
    const bot = [];
    for (let i = 0; i <= N; i++) {
      const x = i / N;
      const yt = 5 * tFrac * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * Math.pow(x, 4));
      const yc = mFrac * 4 * x * (1 - x);
      const px = ox + x * chord;
      top.push(`${px.toFixed(1)},${(oy - (yc + yt) * chord).toFixed(1)}`);
      bot.push(`${px.toFixed(1)},${(oy - (yc - yt) * chord).toFixed(1)}`);
    }
    const d = `M ${top.join(' L ')} L ${bot.reverse().join(' L ')} Z`;
    return `
      <svg viewBox="0 0 ${w} ${h}" class="w-full h-9 block" aria-hidden="true">
        <line x1="${ox}" y1="${oy}" x2="${ox + chord}" y2="${oy}" stroke="currentColor" stroke-opacity="0.22" stroke-dasharray="2 2" stroke-width="0.8"/>
        <path d="${d}" fill="var(--accent-wind)" fill-opacity="0.24" stroke="var(--accent-energy)" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>`;
  }

  renderAirfoilGallery() {
    const container = $('wsAirfoilGallery');
    if (!container) return;
    container.innerHTML = BLADE_PROFILES.map((p) => {
      const active = p.id === this.design.profileId;
      const shortName = p.name.split('(')[0].trim();
      return `
        <button
          type="button"
          data-ws-profile-card="${p.id}"
          class="text-left rounded-xl p-2 border transition-all cursor-pointer ${
            active
              ? 'border-[var(--accent-energy)] bg-[rgba(253,225,26,0.08)]'
              : 'border-[var(--border-hairline)] surface-inset hover:border-[var(--accent-wind)]'
          }"
        >
          <div class="flex items-center justify-between gap-1 mb-0.5">
            <span class="font-mono-tech text-[10px] font-bold ${active ? 'text-energy' : 'text-primary-var'} truncate">${shortName}</span>
            <span class="font-mono-tech text-[9px] text-muted-var shrink-0">t ${p.thicknessPct}%</span>
          </div>
          ${this.buildAirfoilSvg(p)}
          <div class="flex items-center justify-between text-[9px] font-mono-tech text-muted-var mt-0.5">
            <span>Curv ${p.camberPct}%</span>
            <span>CLmax ${p.clMax.toFixed(2)}</span>
          </div>
        </button>`;
    }).join('');

    container.querySelectorAll('[data-ws-profile-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-ws-profile-card');
        if (!id) return;
        this.design.profileId = id;
        this.design.label = this.buildAutoLabel();
        if ($('wsProfileSelect')) $('wsProfileSelect').value = id;
        this.updateLabels();
        this.scheduleCalc();
      });
    });
  }

  scheduleCalc() {
    if (this.pendingCalcRaf) return;
    this.pendingCalcRaf = requestAnimationFrame(() => {
      this.pendingCalcRaf = null;
      this.runSimulation();
    });
  }

  bindEvents() {
    // Cargar modelo real como base
    $('wsBaseModelSelect')?.addEventListener('change', (e) => {
      const id = e.target.value;
      if (!id) return;
      const turbine = getTurbineById(id);
      if (!turbine) return;
      const siteKeep = {
        vRef: this.design.vRef,
        z0: this.design.z0,
        weibullK: this.design.weibullK,
        altitudeM: this.design.altitudeM,
        tempC: this.design.tempC,
        turbulenceTI: this.design.turbulenceTI
      };
      this.design = mapTurbineToDesign(turbine, siteKeep);
      this.syncInputsFromDesign();
      this.runSimulation();
    });

    // Presets rápidos del taller
    document.querySelectorAll('[data-ws-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-ws-preset');
        if (!QUICK_BUILDS[key]) return;
        this.design = { ...QUICK_BUILDS[key] };
        if ($('wsBaseModelSelect')) $('wsBaseModelSelect').value = '';
        this.syncInputsFromDesign();
        this.runSimulation();
      });
    });

    // Reiniciar
    $('wsResetBtn')?.addEventListener('click', () => {
      this.design = { ...DEFAULT_DESIGN };
      if ($('wsBaseModelSelect')) $('wsBaseModelSelect').value = '';
      this.syncInputsFromDesign();
      this.runSimulation();
    });

    // Guardar en banco de pruebas
    $('wsSaveBtn')?.addEventListener('click', () => this.saveCurrentConfig());
    $('wsClearSavedBtn')?.addEventListener('click', () => {
      this.savedConfigs = [];
      this.renderSavedTable();
      this.renderCharts();
    });

    const bindSelect = (id, key) => {
      $(id)?.addEventListener('change', (e) => {
        this.design[key] = e.target.value;
        this.design.label = this.buildAutoLabel();
        this.updateLabels();
        this.scheduleCalc();
      });
    };

    const bindNumSlider = (id, key, isInt = false) => {
      $(id)?.addEventListener('input', (e) => {
        const v = isInt ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
        if (!Number.isFinite(v)) return;
        this.design[key] = v;
        this.design.label = this.buildAutoLabel();
        this.updateLabels();
        this.scheduleCalc();
      });
    };

    bindSelect('wsArchSelect', 'architecture');
    bindSelect('wsProfileSelect', 'profileId');
    bindSelect('wsSurfaceSelect', 'surfaceCondition');
    bindSelect('wsDrivetrainSelect', 'drivetrain');
    bindSelect('wsControlSelect', 'control');

    bindNumSlider('wsBladesSlider', 'blades', true);
    bindNumSlider('wsDiameterSlider', 'rotorDiameterM', false);
    bindNumSlider('wsSoliditySlider', 'solidityMult', false);
    bindNumSlider('wsPitchSlider', 'pitchDeg', false);
    bindNumSlider('wsHelicalSlider', 'helicalTwistDeg', true);
    bindNumSlider('wsOverlapSlider', 'savoniusOverlap', false);
    bindNumSlider('wsHubSlider', 'hubHeightM', true);
    bindNumSlider('wsRatedSlider', 'ratedPowerKW', false);
    bindNumSlider('wsTipSpeedSlider', 'vTipMaxMs', true);
    bindNumSlider('wsVrefSlider', 'vRef', false);
    bindNumSlider('wsZ0Slider', 'z0', false);
    bindNumSlider('wsWeibullKSlider', 'weibullK', false);
    bindNumSlider('wsAltSlider', 'altitudeM', true);
    bindNumSlider('wsTempSlider', 'tempC', true);
    bindNumSlider('wsTiSlider', 'turbulenceTI', true);
  }

  buildAutoLabel() {
    const d = this.design;
    const archMap = { hawt: 'HAWT', vawt: 'VAWT', savonius: 'Savonius' };
    const profShort = getProfileById(d.profileId).name.split(' ')[0];
    return `${archMap[d.architecture] || 'HAWT'} ${d.blades}P · ${profShort} · Ø${fmtDec(d.rotorDiameterM, 1)}m`;
  }

  saveCurrentConfig() {
    if (!this.lastResult) return;
    if (this.savedConfigs.length >= 4) {
      this.savedConfigs.shift(); // mantiene las 4 más recientes
    }
    const idx = this.savedConfigs.length + 1;
    const snapshot = {
      id: `cfg_${Date.now()}_${idx}`,
      name: this.design.label || this.buildAutoLabel(),
      design: { ...this.design },
      result: this.lastResult
    };
    this.savedConfigs.push(snapshot);
    this.renderSavedTable();
    this.renderCharts();
  }

  runSimulation() {
    this.lastResult = simulateCustomDesign(this.design);
    this.renderKPIs();
    this.renderAlerts();
    this.renderCharts();
  }

  renderKPIs() {
    const r = this.lastResult;
    if (!r) return;
    const setTxt = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };

    setTxt('wsKpiAep', `${fmtInt(r.aepNetKWh)} kWh`);
    setTxt('wsKpiAepSub', `${fmtDec(r.dailyKWh, 1)} kWh/día · ${fmtInt(r.monthlyKWh)} kWh/mes`);

    setTxt('wsKpiPowerHub', `${fmtDec(r.instantAtHub.powerKW, 2)} kW`);
    setTxt('wsKpiCfSub', `CF ${fmtDec(r.cfPct, 1)}% · v(z) = ${fmtDec(r.shear.vHub, 2)} m/s`);

    setTxt('wsKpiCp', fmtDec(r.cpPeak, 3));
    setTxt('wsKpiAeroSub', `TSR_opt ${fmtDec(r.tsrOpt, 1)} · Re ${Math.round(r.reAtOpt / 1000)}k · A = ${fmtDec(r.sweptAreaM2, 1)} m²`);

    setTxt('wsKpiLoads', `${fmtDec(r.maxThrustKN, 2)} kN`);
    setTxt('wsKpiLoadsSub', `M_base ${fmtDec(r.baseMomentKNm, 1)} kN·m · ~${fmtDec(r.noiseDb, 0)} dB`);

    setTxt('wsCanvasMeta', `Ø ${fmtDec(this.design.rotorDiameterM, 1)} m · H ${Math.round(this.design.hubHeightM)} m · Despeje ${fmtDec(r.clearanceM, 1)} m · ${Math.round(r.instantAtHub.rpm)} RPM`);
  }

  renderAlerts() {
    const box = $('wsAlerts');
    if (!box || !this.lastResult) return;

    if (this.lastResult.alerts.length === 0) {
      box.innerHTML = `
        <div class="surface-inset rounded-xl px-3.5 py-2.5 text-xs text-wind flex items-center gap-2 border border-[var(--border-subtle)]">
          <span class="font-mono-tech font-bold">OK</span>
          <span>Configuración físicamente equilibrada: sin colisiones al suelo, número de Reynolds saludable y carga específica dentro de rango (${fmtInt(this.lastResult.specificPowerWm2)} W/m²).</span>
        </div>`;
      return;
    }

    box.innerHTML = this.lastResult.alerts.map((a) => {
      const colorClass = a.level === 'error'
        ? 'text-loss border-[rgba(232,93,93,0.45)] bg-[rgba(232,93,93,0.08)]'
        : a.level === 'warn'
          ? 'text-warn border-[rgba(245,158,11,0.40)] bg-[rgba(245,158,11,0.08)]'
          : 'text-energy border-[rgba(253,225,26,0.35)] bg-[rgba(253,225,26,0.06)]';
      const tag = a.level === 'error' ? 'CRÍTICO' : a.level === 'warn' ? 'AVISO' : 'NOTA';
      return `
        <div class="rounded-xl px-3.5 py-2 text-xs border flex items-start gap-2 ${colorClass}">
          <span class="font-mono-tech text-[10px] font-bold shrink-0 mt-0.5">[${tag}]</span>
          <span class="text-secondary-var">${a.text}</span>
        </div>`;
    }).join('');
  }

  renderSavedTable() {
    const tbody = $('wsSavedTableBody');
    const countEl = $('wsSavedCount');
    if (countEl) countEl.textContent = `${this.savedConfigs.length} / 4 guardadas`;
    if (!tbody) return;

    if (this.savedConfigs.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="py-6 text-center text-xs text-muted-var">
            Pulsa <strong>+ Guardar prueba</strong> para congelar la configuración actual y comparar varias combinaciones de palas, perfiles y diámetros sobre la misma gráfica.
          </td>
        </tr>`;
      return;
    }

    const c = getThemeColors();
    tbody.innerHTML = this.savedConfigs.map((item, i) => {
      const d = item.design;
      const r = item.result;
      const color = c.savedPalette[i % c.savedPalette.length];
      const prof = getProfileById(d.profileId).name.split(' ')[0];
      return `
        <tr class="border-t border-[var(--border-hairline)] hover:bg-[var(--bg-inset)] transition-colors">
          <td class="py-2.5 px-3 font-medium text-primary-var">
            <div class="flex items-center gap-2">
              <span class="inline-block w-2.5 h-2.5 rounded-full shrink-0" style="background:${color}"></span>
              <span class="truncate max-w-[180px]" title="${item.name}">${item.name}</span>
            </div>
          </td>
          <td class="py-2.5 px-3 font-mono-tech text-xs text-secondary-var">${prof} · ${d.blades}P · ${d.surfaceCondition}</td>
          <td class="py-2.5 px-3 font-mono-tech text-xs text-secondary-var">Ø${fmtDec(d.rotorDiameterM, 1)}m / ${Math.round(d.hubHeightM)}m</td>
          <td class="py-2.5 px-3 font-mono-tech text-xs text-wind font-semibold">${fmtDec(r.cpPeak, 3)}</td>
          <td class="py-2.5 px-3 font-mono-tech text-xs text-energy font-bold">${fmtInt(r.aepNetKWh)} kWh</td>
          <td class="py-2.5 px-3 font-mono-tech text-xs text-secondary-var">${fmtDec(r.cfPct, 1)}%</td>
          <td class="py-2.5 px-3 font-mono-tech text-xs text-secondary-var">${fmtDec(r.maxThrustKN, 2)} kN / ${fmtDec(r.noiseDb, 0)} dB</td>
          <td class="py-2.5 px-3 text-right whitespace-nowrap">
            <button type="button" data-ws-load="${item.id}" class="text-[11px] font-semibold text-wind hover:underline mr-2 cursor-pointer">Cargar</button>
            <button type="button" data-ws-del="${item.id}" class="text-[11px] text-loss hover:underline cursor-pointer">Quitar</button>
          </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-ws-load]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = this.savedConfigs.find((x) => x.id === btn.getAttribute('data-ws-load'));
        if (!item) return;
        this.design = { ...item.design };
        this.syncInputsFromDesign();
        this.runSimulation();
      });
    });

    tbody.querySelectorAll('[data-ws-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-ws-del');
        this.savedConfigs = this.savedConfigs.filter((x) => x.id !== id);
        this.renderSavedTable();
        this.renderCharts();
      });
    });
  }

  renderCharts() {
    if (!window.Chart || !this.lastResult) return;
    const c = getThemeColors();
    const r = this.lastResult;

    // 1. Gráfica de Potencia P(v) + Techo Betz + Configuraciones guardadas
    const pCanvas = $('wsPowerChart');
    if (pCanvas) {
      const labels = r.powerCurve.map((pt) => pt.v.toFixed(1));
      const maxP = Math.max(
        this.design.ratedPowerKW * 1.25,
        ...this.savedConfigs.map((s) => s.design.ratedPowerKW * 1.2),
        1
      );
      const datasets = [
        {
          label: `Diseño activo (${fmtInt(r.aepNetKWh)} kWh/año)`,
          data: r.powerCurve.map((pt) => pt.powerKW),
          borderColor: c.wind,
          backgroundColor: c.windFill,
          borderWidth: 2.6,
          fill: true,
          tension: 0.28,
          pointRadius: 0
        },
        {
          label: 'Límite de Betz (0,593 · ½ρAv³)',
          data: r.powerCurve.map((pt) => Math.min(pt.betzKW, maxP * 1.35)),
          borderColor: c.energy,
          borderWidth: 1.4,
          borderDash: [5, 5],
          fill: false,
          tension: 0.25,
          pointRadius: 0
        }
      ];

      this.savedConfigs.forEach((cfg, idx) => {
        datasets.push({
          label: `${cfg.name} (${fmtInt(cfg.result.aepNetKWh)} kWh)`,
          data: cfg.result.powerCurve.map((pt) => pt.powerKW),
          borderColor: c.savedPalette[idx % c.savedPalette.length],
          borderWidth: 2,
          borderDash: [2, 2],
          fill: false,
          tension: 0.28,
          pointRadius: 0
        });
      });

      if (this.powerChart) this.powerChart.destroy();
      this.powerChart = new window.Chart(pCanvas, {
        type: 'line',
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          animation: { duration: 180 },
          plugins: {
            legend: {
              labels: { color: c.text, boxWidth: 11, usePointStyle: true, font: { family: 'Inter, sans-serif', size: 11 } }
            },
            tooltip: {
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              borderWidth: 1,
              callbacks: {
                title: (items) => `v = ${items[0]?.label} m/s`,
                label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(2)} kW`
              }
            }
          },
          scales: {
            x: {
              title: { display: true, text: 'Velocidad del viento v (m/s)', color: c.text, font: { size: 11 } },
              ticks: { color: c.text, maxTicksLimit: 10, font: { family: 'JetBrains Mono, monospace', size: 10 } },
              grid: { color: c.grid }
            },
            y: {
              min: 0,
              suggestedMax: maxP,
              title: { display: true, text: 'Potencia eléctrica (kW)', color: c.text, font: { size: 11 } },
              ticks: { color: c.text, font: { family: 'JetBrains Mono, monospace', size: 10 } },
              grid: { color: c.grid }
            }
          }
        }
      });
    }

    // 2. Gráfica BEM Cp(λ) y CT(λ)
    const cpCanvas = $('wsCpChart');
    if (cpCanvas) {
      const labels = r.cpCurve.map((pt) => pt.lambda.toFixed(1));
      if (this.cpChart) this.cpChart.destroy();
      this.cpChart = new window.Chart(cpCanvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: `Cp(λ) Aerodinámico (pico ${fmtDec(r.cpPeak, 3)} en λ=${fmtDec(r.tsrOpt, 1)})`,
              data: r.cpCurve.map((pt) => pt.cp),
              borderColor: c.energy,
              backgroundColor: c.energyFill,
              borderWidth: 2.5,
              fill: true,
              tension: 0.3,
              pointRadius: 0,
              yAxisID: 'y'
            },
            {
              label: 'CT(λ) Coeficiente de Empuje Axial',
              data: r.cpCurve.map((pt) => pt.ct),
              borderColor: c.warn,
              borderWidth: 1.8,
              borderDash: [4, 4],
              fill: false,
              tension: 0.3,
              pointRadius: 0,
              yAxisID: 'y1'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          animation: { duration: 180 },
          plugins: {
            legend: {
              labels: { color: c.text, boxWidth: 11, usePointStyle: true, font: { family: 'Inter, sans-serif', size: 11 } }
            },
            tooltip: {
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              borderWidth: 1,
              callbacks: {
                title: (items) => `TSR λ = ${items[0]?.label}`
              }
            }
          },
          scales: {
            x: {
              title: { display: true, text: 'Tip Speed Ratio λ = ωR / v', color: c.text, font: { size: 11 } },
              ticks: { color: c.text, maxTicksLimit: 10, font: { family: 'JetBrains Mono, monospace', size: 10 } },
              grid: { color: c.grid }
            },
            y: {
              min: 0,
              max: 0.62,
              title: { display: true, text: 'Cp (límite Betz = 0,593)', color: c.energy, font: { size: 11 } },
              ticks: { color: c.text, font: { family: 'JetBrains Mono, monospace', size: 10 } },
              grid: { color: c.grid }
            },
            y1: {
              position: 'right',
              min: 0,
              max: 1.4,
              title: { display: true, text: 'Empuje CT', color: c.warn, font: { size: 11 } },
              ticks: { color: c.warn, font: { family: 'JetBrains Mono, monospace', size: 10 } },
              grid: { drawOnChartArea: false }
            }
          }
        }
      });
    }
  }

  refreshTheme() {
    this.renderSavedTable();
    this.renderCharts();
  }

  startRotorLoop() {
    const canvas = $('workshopRotorCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const draw = (ts) => {
      const dt = this.lastFrameTs ? Math.min(0.05, (ts - this.lastFrameTs) / 1000) : 0.016;
      this.lastFrameTs = ts;

      if (document.visibilityState === 'visible' && canvas.offsetParent !== null) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
            canvas.width = Math.round(rect.width * dpr);
            canvas.height = Math.round(rect.height * dpr);
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          this.renderRotorScene(ctx, rect.width, rect.height, dt);
          ctx.restore();
        }
      }
      this.rafId = requestAnimationFrame(draw);
    };
    this.rafId = requestAnimationFrame(draw);
  }

  renderRotorScene(ctx, w, h, dt) {
    const c = getThemeColors();
    const d = this.design;
    const r = this.lastResult;
    const prof = getProfileById(d.profileId);

    // Velocidad angular visual proporcional a RPM reales (acotada para que sea legible)
    const rpm = r?.instantAtHub?.rpm || 35;
    const omegaVisual = Math.min(9.5, Math.max(0.6, (rpm / 60) * 2.2));
    this.rotorAngle += omegaVisual * dt;

    ctx.clearRect(0, 0, w, h);

    // Fondo sutil con cuadrícula técnica
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    const step = 26;
    for (let x = step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Suelo y línea de despeje
    const groundY = h - 24;
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, groundY);
    ctx.lineTo(w - 16, groundY);
    ctx.stroke();

    // Escala visual del rotor y torre
    const cx = w * 0.34;
    const availH = groundY - 32;
    const maxPhysH = Math.max(d.hubHeightM + d.rotorDiameterM / 2 + 2, 12);
    const pxPerM = Math.min(availH / maxPhysH, (w * 0.26) / Math.max(1.5, d.rotorDiameterM / 2));
    const hubY = groundY - d.hubHeightM * pxPerM;
    const rotorR = Math.max(22, (d.rotorDiameterM / 2) * pxPerM);

    // Torre
    ctx.strokeStyle = c.text;
    ctx.lineWidth = Math.max(3, Math.min(7, rotorR * 0.08));
    ctx.beginPath();
    ctx.moveTo(cx, groundY);
    ctx.lineTo(cx, hubY);
    ctx.stroke();

    // Círculo de barrido punteado
    ctx.save();
    ctx.strokeStyle = c.wind;
    ctx.globalAlpha = 0.25;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    if (d.architecture === 'hawt') {
      ctx.beginPath();
      ctx.arc(cx, hubY, rotorR, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const vh = rotorR * d.rotorHeightRatio;
      ctx.strokeRect(cx - rotorR, hubY - vh, rotorR * 2, vh * 2);
    }
    ctx.restore();

    // Rotor animado
    if (d.architecture === 'hawt') {
      ctx.save();
      ctx.translate(cx, hubY);
      ctx.rotate(this.rotorAngle);
      const bladeW = Math.max(4, Math.min(18, rotorR * 0.13 * d.solidityMult));
      for (let i = 0; i < d.blades; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / d.blades);
        ctx.beginPath();
        ctx.moveTo(0, -bladeW * 0.42);
        ctx.quadraticCurveTo(rotorR * 0.32, -bladeW * 0.78, rotorR, -bladeW * 0.14);
        ctx.lineTo(rotorR, bladeW * 0.14);
        ctx.quadraticCurveTo(rotorR * 0.32, bladeW * 0.35, 0, bladeW * 0.42);
        ctx.closePath();
        ctx.fillStyle = c.wind;
        ctx.globalAlpha = 0.88;
        ctx.fill();
        ctx.strokeStyle = c.energy;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      // Buje
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(5, rotorR * 0.10), 0, Math.PI * 2);
      ctx.fillStyle = c.energy;
      ctx.fill();
      ctx.restore();
    } else if (d.architecture === 'archimedes') {
      // Espiral cónica de Arquímedes (3 palas helicoidales cónicas)
      ctx.save();
      ctx.translate(cx, hubY);
      ctx.rotate(this.rotorAngle);
      const numSpirals = Math.min(4, Math.max(2, d.blades));
      for (let i = 0; i < numSpirals; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / numSpirals);
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.05) {
          const r = t * rotorR;
          const ang = t * Math.PI * 1.15;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = i % 2 === 0 ? c.wind : c.energy;
        ctx.lineWidth = Math.max(4, rotorR * 0.16);
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.82;
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(5, rotorR * 0.11), 0, Math.PI * 2);
      ctx.fillStyle = c.energy;
      ctx.fill();
      ctx.restore();
    } else if (d.architecture === 'vawt') {
      const halfH = Math.min(rotorR * d.rotorHeightRatio, groundY - hubY - 4);
      const twistRad = ((d.helicalTwistDeg ?? 60) * Math.PI) / 180;
      // Eje central
      ctx.strokeStyle = c.energy;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, hubY - halfH);
      ctx.lineTo(cx, hubY + halfH);
      ctx.stroke();

      const steps = 18;
      for (let i = 0; i < d.blades; i++) {
        const baseTheta = this.rotorAngle + (i * Math.PI * 2) / d.blades;
        // Brazos soporte superior e inferior
        const bxTop = cx + Math.cos(baseTheta - twistRad * 0.5) * rotorR;
        const bxBot = cx + Math.cos(baseTheta + twistRad * 0.5) * rotorR;
        ctx.strokeStyle = c.muted;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, hubY - halfH * 0.55);
        ctx.lineTo(bxTop, hubY - halfH * 0.55);
        ctx.moveTo(cx, hubY + halfH * 0.55);
        ctx.lineTo(bxBot, hubY + halfH * 0.55);
        ctx.stroke();

        // Pala helicoidal (si twistRad > 0) o recta (H-Rotor)
        for (let s = 0; s < steps; s++) {
          const f0 = s / steps;
          const f1 = (s + 1) / steps;
          const th0 = baseTheta + (f0 - 0.5) * twistRad;
          const th1 = baseTheta + (f1 - 0.5) * twistRad;
          const x0 = cx + Math.cos(th0) * rotorR;
          const x1 = cx + Math.cos(th1) * rotorR;
          const y0 = hubY - halfH + f0 * halfH * 2;
          const y1 = hubY - halfH + f1 * halfH * 2;
          const depth = (Math.sin((th0 + th1) * 0.5) + 1) / 2;

          ctx.strokeStyle = c.wind;
          ctx.globalAlpha = 0.35 + 0.65 * depth;
          ctx.lineWidth = Math.max(2.5, 5.5 * d.solidityMult * (0.65 + 0.35 * depth));
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    } else {
      // Savonius: cazos semicilíndricos en S con solapamiento e/d
      const halfH = Math.min(rotorR * 1.30, groundY - hubY - 4);
      const overlap = d.savoniusOverlap ?? 0.20;
      const scoopR = rotorR * (0.52 + overlap * 0.35);

      // Tambor/cazos en vista frontal con sombreado cilíndrico
      for (let i = 0; i < d.blades; i++) {
        const theta = this.rotorAngle + (i * Math.PI * 2) / d.blades;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const xEdge = cx + cosT * rotorR;
        const xInner = cx - cosT * (rotorR * overlap * 0.6);
        const depth = (sinT + 1) / 2;

        ctx.fillStyle = i % 2 === 0 ? c.wind : c.energy;
        ctx.globalAlpha = 0.35 + 0.45 * depth;
        ctx.beginPath();
        ctx.moveTo(xInner, hubY - halfH);
        ctx.quadraticCurveTo(xEdge, hubY - halfH * 0.96, xEdge, hubY);
        ctx.quadraticCurveTo(xEdge, hubY + halfH * 0.96, xInner, hubY + halfH);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = c.text;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Mini vista superior (sección en S de los cazos) en la esquina inferior izquierda del rotor
      const topCx = cx;
      const topCy = hubY - halfH - 18;
      if (topCy > 24) {
        const rMini = Math.min(18, rotorR * 0.42);
        ctx.save();
        ctx.translate(topCx, topCy);
        ctx.rotate(this.rotorAngle);
        for (let i = 0; i < 2; i++) {
          ctx.save();
          ctx.rotate(i * Math.PI);
          ctx.beginPath();
          ctx.arc(rMini * (0.45 - overlap * 0.4), 0, rMini * 0.55, 0, Math.PI, false);
          ctx.strokeStyle = i === 0 ? c.wind : c.energy;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Recuadro derecho: Sección transversal del perfil aerodinámico (NACA / SG / NREL)
    const boxX = w * 0.58;
    const boxY = 18;
    const boxW = w * 0.39;
    const boxH = h - 54;

    ctx.save();
    ctx.strokeStyle = c.grid;
    ctx.fillStyle = c.isLight ? 'rgba(255,255,255,0.55)' : 'rgba(18,16,10,0.55)';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = c.muted;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('PERFIL AERODINÁMICO', boxX + 12, boxY + 18);
    ctx.fillStyle = c.text;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillText(prof.name.split('(')[0].trim(), boxX + 12, boxY + 34);

    // Dibujo paramétrico del perfil (espesor + curvatura + pitch)
    const chordPx = Math.min(boxW - 36, 150);
    const acx = boxX + boxW / 2;
    const acy = boxY + boxH * 0.58;
    const tFrac = prof.thicknessPct / 100;
    const mFrac = prof.camberPct / 100;

    ctx.save();
    ctx.translate(acx, acy);
    ctx.rotate((-d.pitchDeg * Math.PI) / 180);

    // Línea de cuerda
    ctx.strokeStyle = c.muted;
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-chordPx / 2, 0);
    ctx.lineTo(chordPx / 2, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Contorno superior e inferior NACA 4-dígitos aproximado
    const ptsTop = [];
    const ptsBot = [];
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const x = i / N;
      const yt = 5 * tFrac * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * Math.pow(x, 4));
      const yc = mFrac * 4 * x * (1 - x);
      const px = (x - 0.5) * chordPx;
      ptsTop.push([px, -(yc + yt) * chordPx]);
      ptsBot.push([px, -(yc - yt) * chordPx]);
    }

    ctx.beginPath();
    ptsTop.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    for (let i = ptsBot.length - 1; i >= 0; i--) ctx.lineTo(ptsBot[i][0], ptsBot[i][1]);
    ctx.closePath();
    ctx.fillStyle = c.windFill;
    ctx.fill();
    ctx.strokeStyle = c.energy;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = c.muted;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(`t/c: ${prof.thicknessPct}% · Curv: ${prof.camberPct}% · Pitch: ${d.pitchDeg >= 0 ? '+' : ''}${d.pitchDeg.toFixed(1)}°`, boxX + 12, boxY + boxH - 10);
    ctx.restore();
  }
}
