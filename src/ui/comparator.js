/**
 * Módulo Comparador Cara a Cara de Modelos Reales — AERO·LAB
 */

import { TURBINES, getTurbineById } from '../data/turbines.js';
import { simulateTurbine } from '../physics/engine.js';

export const COMPARE_PRESETS = [
  {
    id: 'hawt_vawt_dawt',
    label: 'HAWT vs. VAWT vs. WindLens',
    ids: ['bergey15', 'qr6', 'windlens_3kw']
  },
  {
    id: 'micro_es',
    label: 'Microeólica España vs. Vortex',
    ids: ['enair70pro', 'bornay253', 'vortex_tacoma']
  },
  {
    id: 'disruptive',
    label: 'Frontera Disruptiva (VIV · DAWT · AWE)',
    ids: ['vortex_tacoma', 'windlens_3kw', 'skysails_pn14']
  },
  {
    id: 'scale_law',
    label: 'Ley de Escala (1,5 kW · 25 kW · 15 MW)',
    ids: ['bornay13', 'eocycle_s16', 'vestas_v236']
  }
];

function fmtInt(n) {
  if (!Number.isFinite(n)) return '—';
  return Math.round(n).toLocaleString('es-ES');
}

function fmtDec(n, d = 2) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function renderComparatorTable(container, verdictEl, selectedIds, site) {
  const sims = selectedIds.map((id) => {
    const t = getTurbineById(id);
    // Cada modelo usa su altura de torre por defecto escalada proporcionalmente al ajuste del usuario, o mínimo realista
    const scaledSite = {
      ...site,
      hubHeightM: t.architecture === 'awe' ? Math.max(200, site.hubHeightM * 10) : Math.max(t.defaultHubHeightM, site.hubHeightM)
    };
    return simulateTurbine(t, scaledSite);
  });

  // Mejor LCOE real y mayor CF real
  const sortedByLcoe = [...sims].sort((a, b) => a.economics.lcoeEurKWh - b.economics.lcoeEurKWh);
  const sortedByCf = [...sims].sort((a, b) => b.cfRealPct - a.cfRealPct);
  const bestLcoe = sortedByLcoe[0];
  const bestCf = sortedByCf[0];

  const rows = [
    {
      label: 'Categoría / Arquitectura',
      render: (s) => `<span class="text-xs font-medium">${s.turbine.categoryLabel}</span>`
    },
    {
      label: 'Potencia Nominal (kW)',
      render: (s) => `<span class="font-mono-tech font-semibold">${fmtDec(s.turbine.ratedPowerKW, s.turbine.ratedPowerKW < 1 ? 2 : 1)} kW</span>`
    },
    {
      label: 'Diámetro / Área Barrida',
      render: (s) => `<span class="font-mono-tech">${fmtDec(s.turbine.rotorDiameterM, 2)} m · ${fmtDec(s.turbine.sweptAreaM2, 1)} m²</span>`
    },
    {
      label: 'Potencia Específica (W/m²)',
      render: (s) => `<span class="font-mono-tech">${fmtInt(s.economics.specificPowerWm2)} W/m²</span>`
    },
    {
      label: 'Altura de operación / v̄(z)',
      render: (s) => `<span class="font-mono-tech">${fmtInt(s.shear.effectiveZ)} m → <strong class="text-wind">${fmtDec(s.shear.vHub, 2)} m/s</strong></span>`
    },
    {
      label: 'AEP Catálogo (Estándar IEC)',
      render: (s) => `<span class="font-mono-tech text-secondary-var">${fmtInt(s.aepCatalogKWh)} kWh/año</span>`
    },
    {
      label: 'AEP Real Neta (en este sitio)',
      render: (s) => {
        const cls = s.aepRealNetKWh <= 0 ? 'text-loss' : 'text-energy';
        return `<span class="font-mono-tech font-bold ${cls}">${fmtInt(s.aepRealNetKWh)} kWh/año</span>`;
      }
    },
    {
      label: 'Brecha Real vs. Catálogo',
      render: (s) => {
        const cls = s.gapPct < -35 ? 'text-loss' : s.gapPct < -15 ? 'text-warn' : 'text-energy';
        return `<span class="font-mono-tech font-semibold ${cls}">${s.gapPct >= 0 ? '+' : ''}${fmtDec(s.gapPct, 1)}%</span>`;
      }
    },
    {
      label: 'Factor de Capacidad Real',
      render: (s) => `<span class="font-mono-tech font-semibold">${fmtDec(s.cfRealPct, 1)}%</span>`
    },
    {
      label: 'LCOE Estimado (€/kWh)',
      render: (s) => {
        const val = s.economics.lcoeEurKWh;
        if (!Number.isFinite(val) || val > 50) return `<span class="font-mono-tech text-loss">Inviable (&gt;50 €)</span>`;
        const cls = val <= 0.15 ? 'text-energy' : val <= 0.35 ? 'text-warn' : 'text-loss';
        return `<span class="font-mono-tech font-bold ${cls}">${fmtDec(val, 2)} €/kWh</span>`;
      }
    },
    {
      label: 'Ruido / Certificaciones',
      render: (s) => `<div class="text-xs"><span class="font-mono-tech">${s.turbine.noiseDb} dB</span> · <span class="text-secondary-var">${s.turbine.certifications.slice(0, 2).join(', ')}</span></div>`
    }
  ];

  const headerCols = sims
    .map(
      (s, i) => `
      <th class="min-w-[175px]">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full" style="background:${i === 0 ? 'var(--accent-wind)' : i === 1 ? 'var(--accent-energy)' : 'var(--accent-warn)'}"></span>
          <span class="text-primary-var normal-case text-sm font-bold tracking-normal">${s.turbine.name}</span>
        </div>
        <div class="text-[11px] font-normal text-muted-var normal-case mt-0.5">${s.turbine.manufacturer} (${s.turbine.country})</div>
      </th>`
    )
    .join('');

  const bodyRows = rows
    .map(
      (row) => `
      <tr>
        <td class="font-medium text-secondary-var whitespace-nowrap">${row.label}</td>
        ${sims.map((s) => `<td>${row.render(s)}</td>`).join('')}
      </tr>`
    )
    .join('');

  container.innerHTML = `
    <div class="overflow-x-auto">
      <table class="tech-table w-full">
        <thead>
          <tr>
            <th class="min-w-[190px]">Parámetro Físico / Técnico</th>
            ${headerCols}
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>
  `;

  if (verdictEl) {
    const lcoeStr = Number.isFinite(bestLcoe.economics.lcoeEurKWh) && bestLcoe.economics.lcoeEurKWh < 50
      ? `${fmtDec(bestLcoe.economics.lcoeEurKWh, 2)} €/kWh`
      : 'inviable económicamente en este viento';

    const urbanWarning = site.z0 >= 0.8 || site.vRef < 3.6
      ? ' Atención: el emplazamiento simulado tiene rugosidad urbana o viento muy bajo; incluso el mejor modelo sufre fuertes pérdidas cúbicas (v³) frente a la energía solar fotovoltaica (~0,06–0,10 €/kWh).'
      : '';

    verdictEl.innerHTML = `
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div class="text-xs font-mono-tech uppercase tracking-wider text-energy font-semibold">Veredicto Físico del Escenario Activo</div>
          <p class="text-sm text-secondary-var mt-1">
            Con <strong class="text-primary-var">v_ref = ${fmtDec(site.vRef, 1)} m/s</strong> y rugosidad <strong class="text-primary-var">z₀ = ${site.z0} m</strong>,
            el mayor aprovechamiento del recurso lo logra <strong class="text-primary-var">${bestCf.turbine.name}</strong> (CF real <strong class="text-energy">${fmtDec(bestCf.cfRealPct, 1)}%</strong>)
            y el menor coste por energía generada corresponde a <strong class="text-primary-var">${bestLcoe.turbine.name}</strong> (<strong class="text-wind">${lcoeStr}</strong>).${urbanWarning}
          </p>
        </div>
      </div>
    `;
  }

  return sims;
}

export function populateTurbineSelects(selectEls, defaults) {
  const groups = [
    { key: 'pico', label: 'Picoeólica (< 1 kW)' },
    { key: 'micro', label: 'Microeólica (1 – 7 kW)' },
    { key: 'mini', label: 'Minieólica Certificada (7 – 100 kW)' },
    { key: 'disruptive', label: 'Tecnologías Disruptivas (VIV · DAWT · AWE)' },
    { key: 'utility', label: 'Referencia Gran Escala Offshore' }
  ];

  const html = groups
    .map((g) => {
      const items = TURBINES.filter((t) => t.category === g.key);
      return `<optgroup label="${g.label}">${items
        .map((t) => `<option value="${t.id}">${t.name} (${t.ratedPowerKW} kW)</option>`)
        .join('')}</optgroup>`;
    })
    .join('');

  selectEls.forEach((sel, idx) => {
    sel.innerHTML = html;
    if (defaults[idx]) sel.value = defaults[idx];
  });
}
