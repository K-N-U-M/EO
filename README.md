# AERO·LAB (`EO`) — Estudio Comparativo y Simulador Físico de Tecnologías Eólicas

Plataforma web científica e interactiva diseñada para analizar, comparar y simular tecnologías eólicas desde la **pico y microeólica (< 1 – 7 kW)** y **minieólica certificada (7 – 100 kW)** hasta la **frontera disruptiva** (**Vortex Bladeless VIV**, **WindLens DAWT**, **Cometas AWE SkySails** y **Turbinas Integradas en Edificios BAWT**) y la referencia de escala **offshore de 15 MW**.

## Características Principales

- **Túnel de Viento 2D Interactivo en HTML5 Canvas**: Visualización en tiempo real de 5 regímenes físicos (`HAWT 3P`, `VAWT Helicoidal`, `Vortex Bladeless VIV`, `WindLens DAWT` y `Cometa AWE`), sincronizada con la velocidad del viento, turbulencia y TSR.
- **Motor Físico Auditable en Unidades SI** (`src/physics/engine.js`):
  - Densidad real del aire según atmósfera estándar ISA + gas ideal $\rho(h, T)$.
  - Perfil logarítmico de cizalladura del viento $v(z)$ con rugosidad del terreno $z_0$.
  - Distribución estadística de Weibull con función Gamma de Lanczos y factor energético $K_e$.
  - Límite de Betz ($16/27$), ecuación de Strouhal (VIV), auditoría anti-mito $C_{p,\text{rotor}}$ vs. $C_{p,\text{exit}}$ (WindLens) y límite de Loyd (AWE).
  - Cascada transparente de pérdidas reales (turbulencia $TI$, error de orientación *yaw*, eficiencia de inversor en baja carga, disponibilidad y consumo en standby).
- **Modo Didáctico ⇄ Modo Auditoría Física**: Despliega las 6 ecuaciones sustituidas en tiempo real con variables vivas, unidades SI y citas normativas.
- **Comparador Cara a Cara**: Enfrenta hasta 3 modelos reales verificados (13 modelos en catálogo) bajo idénticas condiciones de emplazamiento con veredicto físico automático y LCOE en EUR.
- **Evidencia Forense de Campo y Certificaciones**: Análisis de *Warwick Wind Trials*, *NREL Urban Turbines*, *Strata SE1*, *Bahrain WTC*, *Hakata Bay WindLens* y *DOE/PNNL*, junto con normativa **IEC 61400-2, ICC-SWCC, MCS 006 y RD 244/2019 (España/UE)**.
- **Exportación**: Descarga del escenario simulado en JSON y vista optimizada para impresión/PDF.

## Arquitectura Modular (Zero-Build para GitHub Pages)

```text
EO/
├── index.html                  # Estructura semántica, Tailwind CSS CDN y Chart.js 4
├── assets/styles/main.css      # Sistema de diseño dual (Dark Aerospace / Light Scientific)
└── src/
    ├── data/
    │   ├── turbines.js         # Catálogo de 13 modelos reales y 6 familias tecnológicas
    │   ├── cases.js            # Instalaciones reales documentadas (teoría vs. campo)
    │   └── certifications.js   # Marco normativo IEC/SWCC/MCS/UE y presets de terreno
    ├── physics/
    │   ├── engine.js           # Motor de cálculo físico y económico en unidades SI
    │   └── formulas.js         # Generador de auditoría de fórmulas en vivo
    └── ui/
        ├── windTunnel.js       # Simulación 2D interactiva en Canvas
        ├── charts.js           # Gráficas sincronizadas (Betz, Weibull, Cascada, Comparador)
        ├── comparator.js       # Tabla comparativa y veredicto físico automático
        └── app.js              # Orquestador reactivo, temas y exportación
```

## Despliegue en GitHub Pages

1. Sube esta rama a tu repositorio en GitHub.
2. Ve a **Settings → Pages → Build and deployment**.
3. Selecciona **Source: Deploy from a branch**, rama `main` y carpeta `/ (root)`.
4. Guarda los cambios: GitHub Pages publicará `index.html` directamente sin pasos de compilación.

## Ejecución Local

Al utilizar módulos ES6 (`type="module"`), sirve la carpeta con cualquier servidor HTTP estático:

```bash
python3 -m http.server 8080
```
