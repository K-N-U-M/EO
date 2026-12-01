/**
 * Glosario Flotante de Términos y Siglas Eólicas — Aero-lab CoopGeeni
 * Incluye búsqueda instantánea y filtros por categoría (Aerodinámica, Recurso, Normativa, Tecnologías).
 */

export const GLOSSARY_TERMS = [
  { term: 'HAWT', category: 'Tecnologías', def: 'Horizontal Axis Wind Turbine. Aerogenerador de eje horizontal (2 o 3 palas) que opera por sustentación aerodinámica. Mayor eficiencia real (Cp 0,34–0,49).' },
  { term: 'VAWT', category: 'Tecnologías', def: 'Vertical Axis Wind Turbine. Aerogenerador de eje vertical (Darrieus, H-Rotor, helicoidal o Savonius). Capta viento 360° sin mecanismo de orientación.' },
  { term: 'DAWT / WindLens', category: 'Tecnologías', def: 'Diffuser Augmented Wind Turbine. Turbina carenada con difusor y brida trasera que induce depresión en la estela y acelera el flujo en el rotor.' },
  { term: 'VIV (Vortex Bladeless)', category: 'Tecnologías', def: 'Vortex-Induced Vibration. Generador resonante sin palas ni engranajes que oscila por el desprendimiento alterno de vórtices de von Kármán.' },
  { term: 'AWE', category: 'Tecnologías', def: 'Airborne Wind Energy. Cometas o alas cautivas que vuelan en trayectorias cruzadas a 150–750 m de altitud accionando un generador en tierra.' },
  { term: 'BAWT', category: 'Tecnologías', def: 'Building-Augmented / Building-Integrated Wind Turbine. Turbinas integradas en edificios para aprovechar aceleraciones locales tipo Venturi.' },
  { term: 'Cp (Coeficiente de Potencia)', category: 'Aerodinámica', def: 'Fracción de la potencia cinética del viento que la turbina convierte en potencia útil. Acotado físicamente por el Límite de Betz (16/27 ≈ 0,5926).' },
  { term: 'Límite de Betz', category: 'Aerodinámica', def: 'Máximo teórico universal de extracción de energía de un flujo libre sin difusor: 16/27 (59,26%), demostrado por Albert Betz en 1920.' },
  { term: 'TSR (λ)', category: 'Aerodinámica', def: 'Tip Speed Ratio. Relación entre la velocidad tangencial de la punta de pala (ω·R) y la velocidad del viento libre. HAWT ≈ 5–8; Savonius < 1.' },
  { term: 'Número de Strouhal (St)', category: 'Aerodinámica', def: 'Número adimensional que relaciona la frecuencia de desprendimiento de vórtices f_s con la velocidad del viento y el diámetro Φ: f_s = St·v/Φ (St ≈ 0,20).' },
  { term: 'Límite de Loyd', category: 'Aerodinámica', def: 'Potencia máxima teórica de una cometa en vuelo cruzado (1980): P_Loyd = (2/27)·ρ·A_w·v³·C_L·(C_L/C_D)².' },
  { term: 'Error de Yaw (θ)', category: 'Aerodinámica', def: 'Ángulo de desalineación entre el eje del rotor y la dirección instantánea del viento. Degrada la potencia capturada aproximadamente con cos³(θ).' },
  { term: 'Weibull (k, c)', category: 'Recurso', def: 'Distribución estadística de velocidades del viento: k es el factor de forma (k=2 corresponde a Rayleigh) y c el factor de escala (m/s).' },
  { term: 'Rugosidad (z₀)', category: 'Recurso', def: 'Longitud de rugosidad aerodinámica del terreno (m): desde 0,0002 m en mar abierto hasta 1,4 m en centro urbano denso. Determina el perfil logarítmico v(z).' },
  { term: 'TI (Intensidad de Turbulencia)', category: 'Recurso', def: 'Desviación estándar de la velocidad del viento dividida por su media (%). Valores > 20% en entornos urbanos reducen el rendimiento y aceleran la fatiga.' },
  { term: 'AEP', category: 'Recurso', def: 'Annual Energy Production. Energía eléctrica neta generada en un año completo (kWh/año o GWh/año) integrando la curva P(v) sobre Weibull.' },
  { term: 'CF (Factor de Capacidad)', category: 'Recurso', def: 'Cociente entre la energía real generada en un año y la que produciría la turbina operando el 100% del tiempo a potencia nominal: AEP / (P_nom · 8.760 h).' },
  { term: 'Cut-in / Cut-out / Supervivencia', category: 'Recurso', def: 'Cut-in: velocidad a la que empieza a inyectar energía útil (no confundir con start-up en vacío). Cut-out: parada de protección. Supervivencia: ráfaga máxima estructural.' },
  { term: 'LCOE', category: 'Normativa', def: 'Levelized Cost of Energy (€/kWh). Coste unitario nivelado de la energía a lo largo de la vida útil incluyendo CAPEX, OPEX y tasa de descuento.' },
  { term: 'IEC 61400-2', category: 'Normativa', def: 'Norma internacional de diseño y seguridad para pequeños aerogeneradores con área barrida A ≤ 200 m².' },
  { term: 'ICC-SWCC / MCS 006', category: 'Normativa', def: 'Certificaciones independientes (EE. UU. y Reino Unido) que auditan curvas de potencia reales, emisión acústica y AEP garantizada a 5 m/s.' },
  { term: 'RD 244/2019 & UNE 217001', category: 'Normativa', def: 'Marco español de autoconsumo eléctrico (RD 244/2019) y requisitos de protección anti-isla y calidad de red para inversores conectados.' }
];

export class GlossaryWidget {
  constructor() {
    this.toggleBtn = document.getElementById('glossaryFabBtn');
    this.drawer = document.getElementById('glossaryDrawer');
    this.closeBtn = document.getElementById('glossaryCloseBtn');
    this.searchInput = document.getElementById('glossarySearchInput');
    this.listEl = document.getElementById('glossaryList');
    this.catFilter = 'Todas';

    this._bindEvents();
    this.render();
  }

  _bindEvents() {
    this.toggleBtn?.addEventListener('click', () => this.toggle());
    this.closeBtn?.addEventListener('click', () => this.close());
    this.searchInput?.addEventListener('input', () => this.render());

    document.querySelectorAll('[data-glossary-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.catFilter = btn.getAttribute('data-glossary-cat');
        document.querySelectorAll('[data-glossary-cat]').forEach((b) => b.classList.toggle('active', b === btn));
        this.render();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.drawer && !this.drawer.classList.contains('hidden')) {
        this.close();
      }
    });
  }

  toggle() {
    if (!this.drawer) return;
    if (this.drawer.classList.contains('hidden')) this.open();
    else this.close();
  }

  open() {
    if (!this.drawer) return;
    this.drawer.classList.remove('hidden');
    this.toggleBtn?.setAttribute('aria-expanded', 'true');
    setTimeout(() => this.searchInput?.focus(), 60);
  }

  close() {
    if (!this.drawer) return;
    this.drawer.classList.add('hidden');
    this.toggleBtn?.setAttribute('aria-expanded', 'false');
  }

  render() {
    if (!this.listEl) return;
    const q = (this.searchInput?.value || '').trim().toLowerCase();

    const items = GLOSSARY_TERMS.filter((item) => {
      const matchCat = this.catFilter === 'Todas' || item.category === this.catFilter;
      const matchText = !q || item.term.toLowerCase().includes(q) || item.def.toLowerCase().includes(q);
      return matchCat && matchText;
    });

    if (items.length === 0) {
      this.listEl.innerHTML = `<div class="text-xs text-muted-var py-6 text-center">No se encontraron términos para "${q}".</div>`;
      return;
    }

    this.listEl.innerHTML = items
      .map(
        (item) => `
      <div class="surface-inset p-3 transition-colors duration-300">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-tech text-xs font-bold text-wind">${item.term}</span>
          <span class="text-[10px] font-mono-tech text-muted-var">${item.category}</span>
        </div>
        <p class="text-xs text-secondary-var mt-1 leading-relaxed">${item.def}</p>
      </div>`
      )
      .join('');
  }
}
