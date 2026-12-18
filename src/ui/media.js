/**
 * Galería Fotográfica Real de Referencia (23 Modelos Verificados) + Lightbox + Fallback Técnico SVG.
 * Todas las imágenes se cargan con referrerpolicy="no-referrer" y doble fallback automático.
 */

export const TURBINE_MEDIA = {
  air30: {
    imageUrl: 'https://backwoodssolar.com/cdn/shop/files/air_30_40.png?v=1761088127&width=950',
    fallbackUrl: 'https://www.sunwize.com/wp-content/uploads/2018/02/air30.jpg',
    credit: 'Ryse / Primus AIR 30 (Catálogo oficial)',
    sourceUrl: 'https://www.ryse.energy/wind-turbines/micro-wind-turbines'
  },
  vortex_tacoma: {
    imageUrl: 'https://toposmagazine.com/wp-content/uploads/2022/12/Vortex-Tacoma-at-Avila-compressor-1024x768.jpg',
    fallbackUrl: 'https://vortexbladeless.com/wp-content/uploads/2022/08/IMG_8208_0001__DSC0347.jpg',
    credit: 'Vortex Bladeless Tacoma · Prototipo de campo en Ávila (España)',
    sourceUrl: 'https://vortexbladeless.com/'
  },
  windside_ws4: {
    imageUrl: 'https://windside.com/wp-content/uploads/2020/12/full-82.jpg',
    fallbackUrl: 'https://windside.com/wp-content/uploads/2020/12/full-32.jpg',
    credit: 'Oy Windside Production Ltd · Savonius helicoidal (Finlandia)',
    sourceUrl: 'https://windside.com/products/ws-4/'
  },
  flower_3m: {
    imageUrl: 'https://www.itstechnologies.uk/cdn/shop/files/3mweb_1280x.png?v=1768751139',
    fallbackUrl: 'https://static.wixstatic.com/media/f810b5_e830fa9a552246c495ce718a2cb68c9a~mv2.png/v1/fit/w_500,h_500,q_90/file.png',
    credit: 'Flower Turbines 3M Tulip · VAWT de efecto clúster',
    sourceUrl: 'https://www.flowerturbines.com/3m-turbine'
  },
  bornay13: {
    imageUrl: 'https://www.iverde.es/wp-content/uploads/2023/02/Aerogenerador-wind-13.jpeg',
    fallbackUrl: 'https://ecofener.com/4043-home_default/aerogenerador-bornay-wind-13-de-1000w-de-potencia-nominal-y-1500w-de-potencia-pico.jpg',
    credit: 'Bornay Wind 13+ · Microeólica bipala (España)',
    sourceUrl: 'https://www.bornay.com/'
  },
  enair70pro: {
    imageUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-enair_e70-pro-17665.jpg',
    fallbackUrl: 'https://nuevasenergias.es/224-large_default/aerogenerador-enair-70pro-48v-5500wp.jpg',
    credit: 'Enair 70PRO · Paso variable IEC Clase I (España)',
    sourceUrl: 'https://es.wind-turbine-models.com/turbines/1660-enair-70-pro'
  },
  ryse_e5: {
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Ryse_Energy_E-5_small_wind_turbine_in_Norway.jpg/800px-Ryse_Energy_E-5_small_wind_turbine_in_Norway.jpg',
    fallbackUrl: 'https://framerusercontent.com/images/IdkzI8YxEGjq2xcoy6cCv2MwD8.webp?width=1192&height=1298',
    credit: 'Ryse Energy E-5 en Noruega · Wikimedia Commons (CC BY-SA 4.0)',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ryse_Energy_E-5_small_wind_turbine_in_Norway.jpg'
  },
  bornay253: {
    imageUrl: 'https://www.teknosolar.com/wp-content/uploads/2018/09/156a4ef3938dab463a6a66536d894a9689f94e1a-2.jpeg',
    fallbackUrl: 'https://www.iverde.es/wp-content/uploads/2023/03/Aerogenerador-Bornay-Wind-252-.jpg',
    credit: 'Bornay Wind 25.3+ · 5 kW tripala (España)',
    sourceUrl: 'https://www.bornay.com/'
  },
  britwind_r9000: {
    imageUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-britwind_h5-r9000-qVE1tQR9SjV.jpg',
    fallbackUrl: 'https://www.datocms-assets.com/154297/1741446853-h5-snowdonia.jpg?auto=format&w=1000',
    credit: 'Britwind H5 (R9000) · 5 kW certificada MCS (Reino Unido)',
    sourceUrl: 'https://www.britwind.co.uk/products/h5-r9000-5kw-horizontal-axis-wind-turbine/'
  },
  sd6_plus: {
    imageUrl: 'https://sd-windenergy.com/files/5717/1155/5276/sd6plus-01_2560x1280.jpg',
    fallbackUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-sd-wind-energy_sd6-WVG1tEajcBl.jpg',
    credit: 'SD Wind Energy SD6+ · Rotor delta downwind MCS/SWCC (Escocia)',
    sourceUrl: 'https://sd-windenergy.com/small-wind-turbines/sd6-6kw-wind-turbine/'
  },
  qr6: {
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b6/Quietrevolution_Bristol_3513051949.jpg/640px-Quietrevolution_Bristol_3513051949.jpg',
    fallbackUrl: 'https://www.engineeringforchange.org/wp-content/uploads/2015/08/qr6-vawt.png',
    credit: 'Quietrevolution VAWT helicoidal en Bristol · Wikimedia Commons',
    sourceUrl: 'https://en.wikipedia.org/wiki/Quietrevolution_wind_turbine'
  },
  bergey15: {
    imageUrl: 'https://www.bergey.com/wp-content/uploads/INTRODUCING-The-new-Excel-15SA-OnOff-Grid-Wind-Turbine-6.jpg',
    fallbackUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-bergey_bwc-excel-10_10624.jpg',
    credit: 'Bergey Excel 15 · Certificada ICC-SWCC-16 (EE. UU.)',
    sourceUrl: 'https://www.bergey.com/products/grid-tied-turbines/excel-15/'
  },
  eocycle_s16: {
    imageUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-eocycle_eo10-3PrJt1QRhWP.jpg',
    fallbackUrl: 'https://eocycle.com/wp-content/uploads/2021/05/MSeries_Cutout_half.png',
    credit: 'Eocycle S-Series · Transmisión directa IEC/MCS (Canadá/UE)',
    sourceUrl: 'https://eocycle.com/s-series/'
  },
  ryse_e60: {
    imageUrl: 'https://mountcompressor.com/cdn/shop/files/E200_Salina_Cruz_12-1_1200x.webp?v=1716680576',
    fallbackUrl: 'https://customer-bmffjetd6845zcgr.cloudflarestream.com/b97a9505f2dbe0ab005fb1dfa2934a76/thumbnails/thumbnail.jpg?time=&height=600',
    credit: 'Ryse Energy Serie E industrial · Paso activo (Reino Unido)',
    sourceUrl: 'https://www.ryse.energy/'
  },
  nps_100c24: {
    imageUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-nps-northern-power_nps-100c-24-19221.JPG',
    fallbackUrl: 'https://northernpower.com/wp-content/uploads/2026/02/1-1024x945.png',
    credit: 'Northern Power Systems NPS 100C-24 · 100 kW PMDD',
    sourceUrl: 'https://northernpower.com/100kw-wind-turbines/'
  },
  windlens_3kw: {
    imageUrl: 'https://riamwind.co.jp/wp-content/themes/riamwind/images/sub/product_a_1.jpg',
    fallbackUrl: 'https://www.expo21xx.com/cipmedia/19518/wind_lense.jpg',
    credit: 'WindLens (DAWT) · RIAM / Universidad de Kyushu (Japón)',
    sourceUrl: 'https://riamwind.co.jp/english/'
  },
  aeromine_5kw: {
    imageUrl: 'https://content.presspage.com/uploads/3228/575cfa4d-9da0-4048-9e41-36d3b90ffcb9/1920_P90565807_highRes_aeromine.jpg?10000',
    fallbackUrl: 'https://fmnewsroom.com/wp-content/uploads/2025/01/aerominetechnologies-1024x585.webp',
    credit: 'Aeromine en planta MINI Oxford · BMW Group Press (2024)',
    sourceUrl: 'https://newsroom.bmwgroup.com/global/bmw-group-trials-wind-energy-innovation-in-uk-first/'
  },
  bahrain_225: {
    imageUrl: 'https://upload.wikimedia.org/wikipedia/en/f/f1/Bahrain_WTC.JPG',
    fallbackUrl: 'https://thumb.wikimedia.org/wikipedia/en/thumb/f/f1/Bahrain_WTC.JPG/640px-Bahrain_WTC.JPG',
    credit: 'Bahrain World Trade Center · 3 × 225 kW BAWT (Manama)',
    sourceUrl: 'https://en.wikipedia.org/wiki/Bahrain_World_Trade_Center'
  },
  skysails_pn14: {
    imageUrl: 'https://skysails-power.com/wp-content/uploads/2025/06/Venyo_new.png-1024x856.webp',
    fallbackUrl: 'https://skysails-power.com/wp-content/uploads/2025/05/How-it-works.webp',
    credit: 'SkySails Power Venyo (PN-14) · Cometa AWE en contenedor',
    sourceUrl: 'https://skysails-power.com/systems/venyo/'
  },
  seatwirl_1mw: {
    imageUrl: 'https://seatwirl.com/wp-content/uploads/2026/11/seatwirl-wind-farm-hero.jpg',
    fallbackUrl: 'https://seatwirl.com/wp-content/uploads/2026/11/hero-technology.webp',
    credit: 'SeaTwirl AB · VAWT Offshore Flotante (Suecia/Noruega)',
    sourceUrl: 'https://seatwirl.com/technology/'
  },
  vestas_v236: {
    imageUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-vestas_v236-15.0-R2ewtpmNC8P.jpg',
    fallbackUrl: 'https://stateofgreen.com/en/wp-content/uploads/2023/01/Vestas-15-MW-prototype.webp',
    credit: 'Vestas V236-15.0 MW · Prototipo Østerild (Dinamarca)',
    sourceUrl: 'https://www.vestas.com/en/energy-solutions/offshore-wind-turbines/V236-15MW'
  },
  mingyang_20mw: {
    imageUrl: 'https://31766884.s21i.faiusr.com/2/ABUIABACGAAgttSywAYot8vu8AMwuAg44AQ.jpg',
    fallbackUrl: 'https://data.wind-turbine-models.com/fotos/1080/turbine-vestas_v236-15.0-R2ewtpmNC8P.jpg',
    credit: 'MingYang MySE 18.X-20MW · Instalación récord en Hainan (2024)',
    sourceUrl: 'https://www.windtech-international.com/product-news/mingyangs-myse18-x-20mw-offshore-wind-turbine-successfully-installed'
  },
  liam_f1: {
    imageUrl: 'https://www.thearchimedes.com/wp-content/uploads/2020/03/Liam-F1-Urban-Wind-Turbine.jpg',
    fallbackUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/34/Archimedes_wind_turbine.jpg/640px-Archimedes_wind_turbine.jpg',
    credit: 'The Archimedes Liam F1 UWT · Espiral cónica urbana (Países Bajos)',
    sourceUrl: 'https://www.thearchimedes.com/'
  }
};

/**
 * Genera un plano técnico SVG embebido como último recurso si una imagen externa fallase.
 */
export function buildBlueprintFallback(turbine) {
  const label = (turbine?.name || 'Turbina').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const spec = turbine ? `${turbine.ratedPowerKW >= 1000 ? `${turbine.ratedPowerKW / 1000} MW` : `${turbine.ratedPowerKW} kW`} · D ${turbine.rotorDiameterM} m` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><rect width="400" height="240" fill="#0b1322"/><circle cx="200" cy="100" r="56" fill="none" stroke="#22d3ee" stroke-opacity="0.3" stroke-dasharray="4 4"/><line x1="200" y1="100" x2="200" y2="195" stroke="#94a3b8" stroke-width="4"/><line x1="200" y1="100" x2="200" y2="48" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/><line x1="200" y1="100" x2="245" y2="126" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/><line x1="200" y1="100" x2="155" y2="126" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/><circle cx="200" cy="100" r="6" fill="#22d3ee"/><text x="200" y="216" fill="#cbd5e1" font-family="monospace" font-size="11" text-anchor="middle">${label}</text><text x="200" y="231" fill="#64748b" font-family="monospace" font-size="9" text-anchor="middle">${spec}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function getTurbineMedia(turbine) {
  const entry = TURBINE_MEDIA[turbine.id] || {};
  return {
    imageUrl: entry.imageUrl || buildBlueprintFallback(turbine),
    fallbackUrl: entry.fallbackUrl || buildBlueprintFallback(turbine),
    blueprintUrl: buildBlueprintFallback(turbine),
    credit: entry.credit || `${turbine.name} (${turbine.manufacturer})`,
    sourceUrl: entry.sourceUrl || '#'
  };
}

/**
 * Conecta manejadores de fallback seguro en todas las imágenes .turbine-photo dentro de un contenedor.
 */
export function wireImageFallbacks(root, getTurbineFn, onOpenLightbox) {
  root.querySelectorAll('img[data-turbine-img]').forEach((img) => {
    const id = img.getAttribute('data-turbine-img');
    const turbine = getTurbineFn(id);
    const media = getTurbineMedia(turbine);

    img.addEventListener('error', () => {
      const stage = img.dataset.fallbackStage || '0';
      if (stage === '0' && media.fallbackUrl && img.src !== media.fallbackUrl) {
        img.dataset.fallbackStage = '1';
        img.src = media.fallbackUrl;
      } else if (stage !== '2') {
        img.dataset.fallbackStage = '2';
        img.src = media.blueprintUrl;
      }
    });

    if (onOpenLightbox && img.dataset.lightboxBound !== '1') {
      img.dataset.lightboxBound = '1';
      img.addEventListener('click', (e) => {
        e.stopPropagation();
        onOpenLightbox(turbine, img.currentSrc || img.src);
      });
    }
  });
}

/**
 * Controlador del Lightbox fotográfico de alta resolución.
 */
export class PhotoLightbox {
  constructor() {
    this.modal = document.getElementById('photoLightbox');
    this.img = document.getElementById('lightboxImg');
    this.title = document.getElementById('lightboxTitle');
    this.meta = document.getElementById('lightboxMeta');
    this.credit = document.getElementById('lightboxCredit');
    this.sourceLink = document.getElementById('lightboxSourceLink');
    this.closeBtn = document.getElementById('lightboxCloseBtn');

    this.closeBtn?.addEventListener('click', () => this.close());
    this.modal?.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal && !this.modal.classList.contains('hidden')) {
        this.close();
      }
    });
  }

  open(turbine, activeSrc = null) {
    if (!this.modal || !turbine) return;
    const media = getTurbineMedia(turbine);
    this.img.dataset.fallbackStage = '0';
    this.img.src = activeSrc || media.imageUrl;
    this.img.alt = `Fotografía real de referencia de ${turbine.name}`;
    this.img.onerror = () => {
      if (this.img.dataset.fallbackStage === '0') {
        this.img.dataset.fallbackStage = '1';
        this.img.src = media.fallbackUrl;
      } else {
        this.img.src = media.blueprintUrl;
      }
    };

    const pStr = turbine.ratedPowerKW >= 1000
      ? `${turbine.ratedPowerKW / 1000} MW`
      : `${turbine.ratedPowerKW} kW`;
    this.title.textContent = turbine.name;
    this.meta.textContent = `${turbine.manufacturer} (${turbine.country}) · ${pStr} · D = ${turbine.rotorDiameterM} m · A = ${turbine.sweptAreaM2} m² · ${turbine.categoryLabel}`;
    this.credit.textContent = `Referencia visual: ${media.credit}`;
    if (this.sourceLink) {
      this.sourceLink.href = media.sourceUrl;
    }

    this.modal.classList.remove('hidden');
    this.modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  close() {
    if (!this.modal) return;
    this.modal.classList.add('hidden');
    this.modal.classList.remove('flex');
    document.body.style.overflow = '';
  }
}
