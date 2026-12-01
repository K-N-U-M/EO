/**
 * Marco normativo, certificaciones internacionales y regulación España/UE.
 */

export const CERTIFICATIONS = [
  {
    code: 'IEC 61400-2:2013',
    region: 'Internacional (CEI)',
    scope: 'Aerogeneradores pequeños: A ≤ 200 m² (~50–65 kW), V < 1.000 VAC / 1.500 VDC',
    whatItTests: 'Integridad estructural, fatiga a 20 años, clases de viento (I a IV, V_ref hasta 50 m/s), sistemas de frenado y seguridad eléctrica.',
    whyItMatters: 'Es la base técnica indispensable. Sin diseño conforme a IEC 61400-2, una turbina puede colapsar en su primer temporal fuerte.'
  },
  {
    code: 'IEC 61400-12-1 & 11',
    region: 'Internacional (CEI)',
    scope: 'Ensayo independiente de curva de potencia (12-1) y emisión acústica (11)',
    whatItTests: 'Medición real en campo con anemómetro calibrado en intervalos de 10 minutos, normalizada a ρ₀ = 1,225 kg/m³.',
    whyItMatters: 'Desmonta las curvas "dibujadas por marketing". Garantiza que los kW declarados son eléctricos netos a la salida del inversor.'
  },
  {
    code: 'ICC-SWCC (AWEA 9.1)',
    region: 'EE. UU. / Referencia Global',
    scope: 'Certificación independiente de pequeñas turbinas (Small Wind Certification Council)',
    whatItTests: 'Publica una etiqueta estandarizada con 3 datos auditables: Potencia Nominal a 11 m/s, AEP anual a 5 m/s (Rayleigh) y Nivel Acústico.',
    whyItMatters: 'Evita el truco comercial de anunciar la potencia pico a 15 m/s. Permite comparar modelos cara a cara con total transparencia.'
  },
  {
    code: 'MCS 006 (Microgeneration)',
    region: 'Reino Unido / Referencia UE',
    scope: 'Esquema de certificación de producto e instalador para micro y minieólica ≤ 50 kW',
    whatItTests: 'Combina IEC 61400-2, ensayo acústico, auditoría de fábrica y cálculo conservador de emplazamiento.',
    whyItMatters: 'Tras los resultados del Warwick Wind Trials, MCS endureció las exigencias para frenar promesas irreales en zonas urbanas.'
  },
  {
    code: 'CE + RD 244/2019 (ES/UE)',
    region: 'España y Unión Europea',
    scope: 'Seguridad de producto (Directiva Máquinas 2006/42/CE) + Autoconsumo en España',
    whatItTests: 'Cumplimiento REBT (ITC-BT-40 instalaciones generadoras), inversor con protección anti-isla UNE 217001 / NTS y compensación de excedentes.',
    whyItMatters: 'En España el marcado CE acredita seguridad, NO producción energética. Para financiar o legalizar en red exige proyecto técnico, licencia urbanística y boletín.'
  }
];

export const SITE_PRESETS = [
  {
    id: 'offshore_coast',
    label: 'Costa / Mar Abierto',
    vRef: 7.4,
    weibullK: 2.2,
    z0: 0.002,
    altitude: 10,
    tempC: 15,
    turbulenceTI: 10,
    yawDeg: 5,
    note: 'Flujo laminar muy limpio; máximo rendimiento físico para HAWT y WindLens.'
  },
  {
    id: 'rural_open',
    label: 'Rural Despejado (IEC)',
    vRef: 5.4,
    weibullK: 2.0,
    z0: 0.03,
    altitude: 350,
    tempC: 15,
    turbulenceTI: 14,
    yawDeg: 8,
    note: 'Condición estándar de referencia para minieólica agrícola con torre ≥ 18–24 m.'
  },
  {
    id: 'suburban',
    label: 'Suburbano / Arbolado',
    vRef: 4.1,
    weibullK: 1.85,
    z0: 0.40,
    altitude: 450,
    tempC: 18,
    turbulenceTI: 22,
    yawDeg: 15,
    note: 'Obstáculos dispersos reducen fuertemente el viento bajo 15 m y elevan la turbulencia.'
  },
  {
    id: 'urban_roof',
    label: 'Azotea Urbana (Warwick)',
    vRef: 3.1,
    weibullK: 1.65,
    z0: 1.40,
    altitude: 650,
    tempC: 20,
    turbulenceTI: 32,
    yawDeg: 24,
    note: 'Escenario real de ciudad: cizalladura extrema, ráfagas caóticas y brecha crítica teórico/real.'
  },
  {
    id: 'mountain_ridge',
    label: 'Cresta de Montaña',
    vRef: 6.8,
    weibullK: 1.9,
    z0: 0.08,
    altitude: 1650,
    tempC: 6,
    turbulenceTI: 18,
    yawDeg: 12,
    note: 'Viento fuerte, pero la altitud de 1.650 m reduce la densidad del aire ρ en ~16%.'
  }
];
