/**
 * Módulo Comparador Cara a Cara de Modelos Reales (22 modelos) — AERO·LAB
 * Corrige el contagio de altura de torre usando por defecto la altura realista de cada modelo.
 */

import { TURBINES, getTurbineById } from '../data/turbines.js';
import { simulateTurbine } from '../physics/engine.js';
import { getTurbineMedia, wireImageFallbacks } from './media.js';

export const COMPARE_PRESETS = [
  {
    id: 'hawt_vawt_dawt',
    label: 'HAWT vs. VAWT vs. WindLens',
    ids: ['bergey15', 'qr6', 'windlens_3kw']
  },
  {
    id: 'micro_cert',
    label: 'Micro Certificada (ES / UK)',
    ids: ['enair70pro', 'britwind_r9000', 'sd6_plus']
  },
  {
    id: 'sav_dar_hawt',
    label: 'Savonius vs. Darrieus vs. HAWT',
    ids: ['windside_ws4', 'qr6', 'sd6_plus']
  },
  {
    id: 'disruptive_small',
    label: 'Disruptivas (VIV · DAWT · Bernoulli)',
    ids: ['vortex_tacoma', 'windlens_3kw', 'aeromine_5kw']
  },
  {
    id: 'disruptive_large',
    label: 'Frontera Grande (AWE · BAWT · VAWT Flot.)',
    ids: ['skysails_pn14', 'bahrain_225', 'seatwirl_1mw']
  },
  {
    id: 'scale_law',
    label: 'Ley de Escala (1,5 kW · 100 kW · 20 MW)',
    ids: ['bornay13', 'nps_100c24', 'mingyang_20mw']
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

export function renderComparatorTable(container, verdictEl, selectedIds, site, equalHeightMode = false, onOpenLightbox = null) {
  const sims = selectedIds.map((id) => {
    const t = getTurbineById(id);
    // Por defecto cada tecnología opera en su altura realista (evitando montar una micro de 1,5 kW a 150 m)
    const hubHeightM = equalHeightMode
      ? Math.max(t.minHubHeightM ?? 6, Math.min(t.maxHubHeightM ?? 60, site.hubHeightM))
      : t.defaultHubHeightM;
    return simulateTurbine(t, { ...site, hubHeightM });
  });

  const hasDuplicates = new Set(selectedIds).size < selectedIds.length;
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
      label: 'Altura buje real → v̄(z)',
      render: (s) => `<span class="font-mono-tech">${fmtInt(s.site.hubHeightM)} m → <strong class="text-wind">${fmtDec(s.shear.vHub, 2)} m/s</strong></span>`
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
    .map((s, i) => {
      const media = getTurbineMedia(s.turbine);
      return `
      <th class="min-w-[185px]">
        <div class="photo-frame rounded-lg h-24 w-full mb-2 overflow-hidden">
          <img
            src="${media.imageUrl}"
            alt="Foto real de ${s.turbine.name}"
            data-turbine-img="${s.turbine.id}"
            loading="lazy"
            referrerpolicy="no-referrer"
            class="turbine-photo w-full h-full object-cover cursor-zoom-in"
            title="Haz clic para ampliar (${media.credit})"
          />
        </div>
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${i === 0 ? 'var(--accent-wind)' : i === 1 ? 'var(--accent-energy)' : 'var(--accent-warn)'}"></span>
          <span class="text-primary-var normal-case text-sm font-bold tracking-normal">${s.turbine.name}</span>
        </div>
        <div class="text-[11px] font-normal text-muted-var normal-case mt-0.5">${s.turbine.manufacturer} (${s.turbine.country})</div>
      </th>`;
    })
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
            <th class="min-w-[190px] align-bottom">Parámetro Físico / Técnico</th>
            ${headerCols}
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>
  `;

  wireImageFallbacks(container, getTurbineById, onOpenLightbox);

  if (verdictEl) {
    const lcoeStr = Number.isFinite(bestLcoe.economics.lcoeEurKWh) && bestLcoe.economics.lcoeEurKWh < 50
      ? `${fmtDec(bestLcoe.economics.lcoeEurKWh, 2)} €/kWh`
      : 'inviable económicamente en este viento';

    const dupNote = hasDuplicates
      ? ' <span class="text-warn font-medium">(Nota: has seleccionado el mismo modelo más de una vez.)</span>'
      : '';

    const urbanWarning = site.z0 >= 0.8 || site.vRef < 3.6
      ? ' Atención: el emplazamiento simulado tiene rugosidad urbana o viento muy bajo; las pérdidas cúbicas (v³) hacen que la solar fotovoltaica (~0,06–0,10 €/kWh) sea muy superior.'
      : '';

    verdictEl.innerHTML = `
      <div>
        <div class="text-xs font-mono-tech uppercase tracking-wider text-energy font-semibold">
          Veredicto Físico del Escenario (${equalHeightMode ? 'Misma altura acotada' : 'Altura realista de cada modelo'})
        </div>
        <p class="text-sm text-secondary-var mt-1">
          Con <strong class="text-primary-var">v_ref = ${fmtDec(site.vRef, 1)} m/s</strong> y rugosidad <strong class="text-primary-var">z₀ = ${site.z0} m</strong>,
          el mayor aprovechamiento del recurso lo logra <strong class="text-primary-var">${bestCf.turbine.name}</strong> (CF real <strong class="text-energy">${fmtDec(bestCf.cfRealPct, 1)}%</strong>)
          y el menor coste por energía generada corresponde a <strong class="text-primary-var">${bestLcoe.turbine.name}</strong> (<strong class="text-wind">${lcoeStr}</strong>).${urbanWarning}${dupNote}
        </p>
      </div>
    `;
  }

  return sims;
}

export function populateTurbineSelects(selectEls, defaults) {
  const groups = [
    { key: 'pico', label: 'Picoeólica (< 1 kW)' },
    { key: 'micro', label: 'Microeólica HAWT & VAWT (1 – 7,5 kW)' },
    { key: 'mini', label: 'Minieólica y Mediana Certificada (15 – 100 kW)' },
    { key: 'disruptive', label: 'Tecnologías Disruptivas (VIV · DAWT · Bernoulli · BAWT · AWE · Flotante)' },
    { key: 'utility', label: 'Referencia Gran Escala Offshore (15 – 20 MW)' }
  ];

  const html = groups
    .map((g) => {
      const items = TURBINES.filter((t) => t.category === g.key);
      return `<optgroup label="${g.label}">${items
        .map((t) => `<option value="${t.id}">${t.name} (${t.ratedPowerKW >= 1000 ? `${t.ratedPowerKW / 1000} MW` : `${t.ratedPowerKW} kW`})</option>`)
        .join('')}</optgroup>`;
    })
    .join('');

  selectEls.forEach((sel, idx) => {
    sel.innerHTML = html;
    if (defaults[idx]) sel.value = defaults[idx];
  });
}
