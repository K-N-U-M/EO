/**
 * Gestor de Gráficas Interactivas (Chart.js 4) — AERO·LAB
 * 1. Curva de Potencia P(v) Real vs. Catálogo vs. Límite de Betz
 * 2. Distribución de Weibull f(v) y Contribución Energética Anual
 * 3. Cascada de Pérdidas AEP (Teórica Catálogo → Real Neta)
 * 4. Gráfica del Comparador Cara a Cara (2–3 modelos)
 */

function getThemeColors() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  return {
    text: isLight ? '#475569' : '#94a3b8',
    grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)',
    tooltipBg: isLight ? '#0f172a' : '#090e17',
    tooltipBorder: isLight ? '#334155' : 'rgba(148, 163, 184, 0.25)',
    wind: isLight ? '#0284c7' : '#22d3ee',
    windFill: isLight ? 'rgba(2, 132, 199, 0.14)' : 'rgba(34, 211, 238, 0.14)',
    energy: isLight ? '#059669' : '#10b981',
    energyFill: isLight ? 'rgba(5, 150, 105, 0.16)' : 'rgba(16, 185, 129, 0.18)',
    warn: isLight ? '#d97706' : '#f59e0b',
    loss: isLight ? '#e11d48' : '#f43f5e',
    ref: isLight ? '#64748b' : '#94a3b8'
  };
}

function baseOptions(c) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    animation: { duration: 280 },
    plugins: {
      legend: {
        labels: {
          color: c.text,
          boxWidth: 12,
          usePointStyle: true,
          font: { family: 'Inter, sans-serif', size: 11 }
        }
      },
      tooltip: {
        backgroundColor: c.tooltipBg,
        borderColor: c.tooltipBorder,
        borderWidth: 1,
        titleFont: { family: 'JetBrains Mono, monospace', size: 11 },
        bodyFont: { family: 'Inter, sans-serif', size: 11 },
        padding: 10
      }
    },
    scales: {
      x: {
        ticks: { color: c.text, font: { family: 'JetBrains Mono, monospace', size: 10 } },
        grid: { color: c.grid }
      },
      y: {
        ticks: { color: c.text, font: { family: 'JetBrains Mono, monospace', size: 10 } },
        grid: { color: c.grid }
      }
    }
  };
}

export class ChartsController {
  constructor() {
    this.powerChart = null;
    this.weibullChart = null;
    this.waterfallChart = null;
    this.compareChart = null;
  }

  _hasChartJS() {
    return typeof window !== 'undefined' && typeof window.Chart !== 'undefined';
  }

  renderPowerCurve(canvas, sim) {
    if (!this._hasChartJS() || !canvas) return;
    const c = getThemeColors();
    const labels = sim.curvePoints.map((pt) => `${pt.v.toFixed(1)}`);
    const maxP = sim.turbine.ratedPowerKW;
    // Recorta visualmente el límite de Betz a 2.2x Prated para que la curva de potencia siga siendo legible
    const betzCap = maxP * 2.25;
    const betzData = sim.curvePoints.map((pt) => (pt.betzKW <= betzCap ? Number(pt.betzKW.toFixed(3)) : null));
    const catData = sim.curvePoints.map((pt) => Number(pt.powerCatalogKW.toFixed(3)));
    const siteData = sim.curvePoints.map((pt) => Number(pt.powerSiteKW.toFixed(3)));

    const opts = baseOptions(c);
    opts.scales.x.title = { display: true, text: 'Velocidad del viento v (m/s)', color: c.text, font: { size: 11 } };
    opts.scales.y.title = { display: true, text: 'Potencia eléctrica (kW)', color: c.text, font: { size: 11 } };
    opts.scales.y.beginAtZero = true;

    const datasets = [
      {
        label: `Potencia real (ρ = ${sim.air.rho.toFixed(2)} kg/m³)`,
        data: siteData,
        borderColor: c.energy,
        backgroundColor: c.energyFill,
        borderWidth: 2.5,
        fill: true,
        tension: 0.25,
        pointRadius: 0,
        pointHoverRadius: 4
      },
      {
        label: 'Curva estándar catálogo (ρ₀ = 1,225)',
        data: catData,
        borderColor: c.wind,
        borderDash: [5, 4],
        borderWidth: 1.8,
        fill: false,
        tension: 0.25,
        pointRadius: 0
      },
      {
        label: 'Límite físico de Betz (16/27 · ½ρAv³)',
        data: betzData,
        borderColor: c.warn,
        borderDash: [2, 4],
        borderWidth: 1.6,
        fill: false,
        tension: 0.2,
        pointRadius: 0
      }
    ];

    if (this.powerChart) {
      this.powerChart.data.labels = labels;
      this.powerChart.data.datasets = datasets;
      this.powerChart.options = opts;
      this.powerChart.update();
    } else {
      this.powerChart = new window.Chart(canvas, {
        type: 'line',
        data: { labels, datasets },
        options: opts
      });
    }
  }

  renderWeibull(canvas, sim) {
    if (!this._hasChartJS() || !canvas) return;
    const c = getThemeColors();
    const pts = sim.weibullPoints.filter((p) => p.v <= 22);
    const labels = pts.map((p) => `${p.v.toFixed(1)}`);
    const pdfData = pts.map((p) => Number((p.pdfSite * 100).toFixed(2)));
    const aepContribData = pts.map((p) => Number(p.aepContributionKWh.toFixed(1)));

    const opts = baseOptions(c);
    opts.scales.x.title = { display: true, text: 'Velocidad en buje v(z) (m/s)', color: c.text, font: { size: 11 } };
    opts.scales.y.title = { display: true, text: 'Probabilidad Weibull (% / m·s⁻¹)', color: c.wind, font: { size: 10 } };
    opts.scales.y.beginAtZero = true;
    opts.scales.y1 = {
      position: 'right',
      beginAtZero: true,
      ticks: { color: c.energy, font: { family: 'JetBrains Mono, monospace', size: 10 } },
      grid: { drawOnChartArea: false },
      title: { display: true, text: 'Aporte AEP (kWh/año por m/s)', color: c.energy, font: { size: 10 } }
    };

    const datasets = [
      {
        type: 'bar',
        label: 'Aporte real de energía P(v)·f(v)·8760',
        data: aepContribData,
        yAxisID: 'y1',
        backgroundColor: c.energyFill,
        borderColor: c.energy,
        borderWidth: 1,
        borderRadius: 3
      },
      {
        type: 'line',
        label: `Distribución Weibull (v̄=${sim.shear.vHub.toFixed(1)} m/s, k=${sim.weibull.k.toFixed(2)})`,
        data: pdfData,
        yAxisID: 'y',
        borderColor: c.wind,
        backgroundColor: c.windFill,
        borderWidth: 2.3,
        fill: false,
        tension: 0.35,
        pointRadius: 0
      }
    ];

    if (this.weibullChart) {
      this.weibullChart.data.labels = labels;
      this.weibullChart.data.datasets = datasets;
      this.weibullChart.options = opts;
      this.weibullChart.update();
    } else {
      this.weibullChart = new window.Chart(canvas, {
        type: 'bar',
        data: { labels, datasets },
        options: opts
      });
    }
  }

  renderWaterfall(canvas, sim) {
    if (!this._hasChartJS() || !canvas) return;
    const c = getThemeColors();
    const labels = sim.waterfall.map((w) => w.label);
    const values = sim.waterfall.map((w) => Math.round(w.value));
    const colors = sim.waterfall.map((w) => {
      if (w.type === 'base') return c.wind;
      if (w.type === 'final') return w.value > 0 ? c.energy : c.loss;
      if (w.type === 'gain') return c.energy;
      return c.loss;
    });

    const opts = baseOptions(c);
    opts.plugins.legend.display = false;
    opts.scales.y.title = { display: true, text: 'Producción acumulada (kWh/año)', color: c.text, font: { size: 11 } };
    opts.scales.x.ticks.maxRotation = 22;

    const datasets = [
      {
        label: 'kWh/año',
        data: values,
        backgroundColor: colors,
        borderRadius: 6,
        maxBarThickness: 46
      }
    ];

    if (this.waterfallChart) {
      this.waterfallChart.data.labels = labels;
      this.waterfallChart.data.datasets = datasets;
      this.waterfallChart.options = opts;
      this.waterfallChart.update();
    } else {
      this.waterfallChart = new window.Chart(canvas, {
        type: 'bar',
        data: { labels, datasets },
        options: opts
      });
    }
  }

  renderComparison(canvas, simulations, metricMode = 'aep') {
    if (!this._hasChartJS() || !canvas) return;
    const c = getThemeColors();
    const palette = [c.wind, c.energy, c.warn];

    if (metricMode === 'curve') {
      // Curva Cp(v) o potencia normalizada (% Prated) para comparar incluso escalas distintas
      const labels = simulations[0].curvePoints.map((p) => `${p.v.toFixed(1)}`);
      const datasets = simulations.map((sim, idx) => ({
        label: `${sim.turbine.name} (% P_nom)`,
        data: sim.curvePoints.map((p) => Number(((p.powerSiteKW / sim.turbine.ratedPowerKW) * 100).toFixed(1))),
        borderColor: palette[idx % palette.length],
        borderWidth: 2.4,
        fill: false,
        tension: 0.25,
        pointRadius: 0
      }));

      const opts = baseOptions(c);
      opts.scales.x.title = { display: true, text: 'Velocidad del viento v (m/s)', color: c.text, font: { size: 11 } };
      opts.scales.y.title = { display: true, text: 'Potencia normalizada (% nominal)', color: c.text, font: { size: 11 } };
      opts.scales.y.max = 105;

      if (this.compareChart) this.compareChart.destroy();
      this.compareChart = new window.Chart(canvas, {
        type: 'line',
        data: { labels, datasets },
        options: opts
      });
    } else {
      // Barras comparativas Factor de Capacidad Catálogo vs Real (%)
      const labels = simulations.map((s) => s.turbine.name);
      const opts = baseOptions(c);
      opts.scales.y.title = { display: true, text: 'Factor de Capacidad (%)', color: c.text, font: { size: 11 } };
      opts.scales.y.beginAtZero = true;

      const datasets = [
        {
          label: 'Factor Capacidad Catálogo (%)',
          data: simulations.map((s) => Number(s.cfCatalogPct.toFixed(1))),
          backgroundColor: 'rgba(56, 189, 248, 0.35)',
          borderColor: c.wind,
          borderWidth: 1.5,
          borderRadius: 6
        },
        {
          label: 'Factor Capacidad Real en Emplazamiento (%)',
          data: simulations.map((s) => Number(s.cfRealPct.toFixed(1))),
          backgroundColor: 'rgba(16, 185, 129, 0.72)',
          borderColor: c.energy,
          borderWidth: 1.5,
          borderRadius: 6
        }
      ];

      if (this.compareChart) this.compareChart.destroy();
      this.compareChart = new window.Chart(canvas, {
        type: 'bar',
        data: { labels, datasets },
        options: opts
      });
    }
  }
}
