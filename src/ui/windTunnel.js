/**
 * Túnel de Viento 2D Interactivo en HTML5 Canvas — AERO·LAB
 * Visualiza en tiempo real 7 regímenes aerodinámicos:
 *   - hawt:     Rotor 3 palas + expansión tubo de corriente + visualización de error Yaw (θ)
 *   - vawt:     Rotor helicoidal 3 palas con proyección de profundidad + estela turbulenta
 *   - savonius: Cucharas en "S" de arrastre diferencial (TSR < 1)
 *   - viv:      Vortex Bladeless oscilando a frecuencia Strouhal + calle de vórtices de von Kármán
 *   - dawt:     WindLens (difusor con brida) acelerando flujo en garganta + vórtices de depresión
 *   - bawt:     Canalización Venturi / Bernoulli entre torres-vela o perfiles estáticos (Aeromine / Bahrain WTC)
 *   - awe:      Cometa SkySails en trayectoria en "8" (vuelo cruzado) + ciclo tracción / recogida
 */

import { calcStrouhalFreq } from '../physics/engine.js';

export class WindTunnelCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = 'hawt';
    this.state = {
      windMs: 6.0,
      turbulenceTI: 14,
      tsr: 6.5,
      cp: 0.38,
      cutIn: 2.5,
      cutOut: 25,
      blades: 3,
      rotorDiameterM: 4.3,
      yawDeg: 8
    };

    this.width = 720;
    this.height = 360;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.time = 0;
    this.rotorAngle = 0;
    this.running = true;
    this.isVisible = true;
    this.rafId = null;
    this.lastTs = 0;

    this.particles = [];
    this.vortices = [];
    this.vortexTimer = 0;
    this.vortexSign = 1;

    this._initParticles();
    this._setupObservers();
    this.resize();
    this.start();
  }

  _setupObservers() {
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement);

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        this.isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    this.intersectionObserver.observe(this.canvas);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.width = Math.floor(rect.width);
    this.height = Math.floor(rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setMode(mode) {
    if (this.mode !== mode) {
      this.mode = mode;
      this.vortices = [];
      this._initParticles();
    }
  }

  updatePhysics(nextState) {
    this.state = { ...this.state, ...nextState };
  }

  togglePause() {
    this.running = !this.running;
    return this.running;
  }

  _initParticles() {
    const count = 135;
    this.particles = [];
    for (let i = 0; i < count; i++) {
      this.particles.push(this._spawnParticle(Math.random() * this.width));
    }
  }

  _spawnParticle(xPos = -10) {
    return {
      x: xPos,
      y: 22 + Math.random() * (this.height - 44),
      speedMult: 0.85 + Math.random() * 0.35,
      size: 1.2 + Math.random() * 1.4,
      alpha: 0.35 + Math.random() * 0.55,
      colorState: 'free',
      trail: []
    };
  }

  start() {
    const loop = (ts) => {
      if (!this.lastTs) this.lastTs = ts;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;

      if (this.running && this.isVisible) {
        this._step(dt);
        this._render();
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  _step(dt) {
    const { windMs, turbulenceTI, tsr, cutIn, cutOut, yawDeg } = this.state;
    const active = windMs >= cutIn && windMs <= cutOut;
    this.time += dt;

    if (active) {
      const speedScale = this.mode === 'savonius' ? 3.2 : 9.5;
      const omegaVis = Math.min(11, (windMs * Math.max(0.85, tsr)) / speedScale);
      this.rotorAngle += omegaVis * dt;
    } else if (windMs > 1.2 && windMs < cutIn) {
      this.rotorAngle += 0.45 * dt;
    }

    const w = this.width;
    const h = this.height;
    const cx = this.mode === 'awe' ? w * 0.62 : w * 0.36;
    const cy = h * 0.50;
    const rotorR = Math.min(h * 0.30, 96);

    const basePxSpeed = 38 + windMs * 24;
    const turbAmp = (turbulenceTI / 100) * 55;
    const yawRad = (this.mode === 'hawt' || this.mode === 'bawt') ? ((yawDeg * Math.PI) / 180) * 0.45 : 0;

    if (this.mode === 'viv') {
      const fs = Math.min(7, Math.max(0.8, calcStrouhalFreq(windMs, 0.30, 0.20) * 0.55));
      const period = 1 / (2 * fs);
      this.vortexTimer += dt;
      if (this.vortexTimer >= period) {
        this.vortexTimer = 0;
        this.vortexSign *= -1;
        this.vortices.push({
          x: cx + 18,
          y: cy + this.vortexSign * 22,
          sign: this.vortexSign,
          radius: 10,
          life: 1.0
        });
      }
      for (const vtx of this.vortices) {
        vtx.x += basePxSpeed * 0.72 * dt;
        vtx.radius += 16 * dt;
        vtx.life -= 0.36 * dt;
      }
      this.vortices = this.vortices.filter((vtx) => vtx.life > 0.04 && vtx.x < w + 60);
    }

    for (const p of this.particles) {
      let localVx = basePxSpeed * p.speedMult * Math.cos(yawRad);
      let localVy = basePxSpeed * p.speedMult * Math.sin(yawRad) * 0.45
        + Math.sin(this.time * 2.2 + p.x * 0.02 + p.y * 0.05) * turbAmp * 0.35;
      let colorState = 'free';

      const dx = p.x - cx;
      const dy = p.y - cy;

      if (this.mode === 'hawt') {
        const inRotorBand = Math.abs(dy) < rotorR * 1.12;
        if (dx > -40 && dx < 20 && inRotorBand) {
          localVy += Math.sign(dy || 1) * (18 + windMs * 2.4) * (1 - Math.abs(dy) / (rotorR * 1.25));
        }
        if (dx >= 0 && Math.abs(dy) < rotorR * (1.05 + Math.min(0.45, dx / (w * 0.9)))) {
          const wakeDeficit = active ? 0.56 : 0.88;
          localVx *= wakeDeficit + 0.24 * Math.min(1, dx / (w * 0.65));
          localVy += Math.sin(this.time * 7 - dx * 0.05 + dy * 0.04) * (14 + turbAmp * 0.65);
          colorState = 'wake';
        }
      } else if (this.mode === 'vawt' || this.mode === 'savonius') {
        const halfH = rotorR * 0.85;
        if (dx > -38 && dx < 38 && Math.abs(dy) < halfH) {
          localVy += Math.cos(this.rotorAngle * 2 + dy * 0.05) * (this.mode === 'savonius' ? 42 : 30);
          localVx *= this.mode === 'savonius' ? 0.62 : 0.76;
          colorState = 'wake';
        } else if (dx >= 38 && Math.abs(dy) < halfH * 1.25) {
          localVx *= this.mode === 'savonius' ? 0.54 : 0.66;
          localVy += Math.sin(this.time * 7.5 - dx * 0.06) * (24 + turbAmp * 0.7);
          colorState = 'wake';
        }
      } else if (this.mode === 'viv') {
        for (const vtx of this.vortices) {
          const vdx = p.x - vtx.x;
          const vdy = p.y - vtx.y;
          const dist2 = vdx * vdx + vdy * vdy;
          if (dist2 < 2600 && dist2 > 9) {
            const force = (1900 * vtx.life) / dist2;
            localVx += -vdy * force * vtx.sign * 0.04;
            localVy += vdx * force * vtx.sign * 0.04;
            colorState = 'wake';
          }
        }
      } else if (this.mode === 'dawt') {
        const throatR = rotorR * 0.62;
        if (dx > -70 && dx < 45 && Math.abs(dy) < throatR * 1.45) {
          if (dx < 0) localVy += -dy * 0.75;
          if (Math.abs(dy) < throatR * 0.95) {
            localVx *= 1.34;
            colorState = 'fast';
          }
        } else if (dx >= 45 && Math.abs(dy) > throatR * 0.65 && Math.abs(dy) < throatR * 1.65 && dx < 190) {
          localVx *= 0.48;
          localVy += Math.sign(dy) * Math.sin(this.time * 10 - dx * 0.07) * 34;
          colorState = 'wake';
        }
      } else if (this.mode === 'bawt') {
        // Canal Venturi entre dos perfiles/torres-vela (aceleración en garganta central)
        const gapR = rotorR * 0.56;
        if (dx > -75 && dx < 65 && Math.abs(dy) < rotorR * 1.4) {
          if (Math.abs(dy) < gapR) {
            localVx *= 1.28;
            localVy += -dy * 0.55;
            colorState = 'fast';
          } else {
            // Desviación alrededor de la fachada exterior
            localVy += Math.sign(dy) * 58;
            localVx *= 0.72;
            colorState = 'wake';
          }
        } else if (dx >= 65 && Math.abs(dy) < rotorR * 1.1) {
          localVx *= 0.72;
          localVy += Math.sin(this.time * 6 - dx * 0.05) * (18 + turbAmp * 0.6);
          colorState = 'wake';
        }
      } else if (this.mode === 'awe') {
        const altFrac = 1 - p.y / h;
        localVx *= 0.68 + altFrac * 0.65;
        if (altFrac > 0.62) colorState = 'fast';
      }

      p.x += localVx * dt;
      p.y += localVy * dt;
      p.colorState = colorState;

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.shift();

      if (p.x > w + 20 || p.y < 6 || p.y > h - 6) {
        const fresh = this._spawnParticle(-12 - Math.random() * 20);
        p.x = fresh.x;
        p.y = fresh.y;
        p.speedMult = fresh.speedMult;
        p.trail = [];
      }
    }
  }

  _render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.fillStyle = '#060b14';
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(w * 0.38, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.75);
    grad.addColorStop(0, 'rgba(14, 165, 233, 0.08)');
    grad.addColorStop(1, 'rgba(6, 11, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (this.mode === 'awe') {
      this._drawAweAltitudeBands(ctx, w, h);
    }

    for (const p of this.particles) {
      if (p.trail.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      if (p.colorState === 'fast') {
        ctx.strokeStyle = `rgba(16, 185, 129, ${p.alpha * 0.85})`;
      } else if (p.colorState === 'wake') {
        ctx.strokeStyle = `rgba(245, 158, 11, ${p.alpha * 0.58})`;
      } else {
        ctx.strokeStyle = `rgba(34, 211, 238, ${p.alpha * 0.52})`;
      }
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    const cx = this.mode === 'awe' ? w * 0.62 : w * 0.36;
    const cy = h * 0.50;
    const rotorR = Math.min(h * 0.30, 96);

    if (this.mode === 'hawt') this._drawHAWT(ctx, cx, cy, rotorR, h);
    else if (this.mode === 'vawt') this._drawVAWT(ctx, cx, cy, rotorR, h);
    else if (this.mode === 'savonius') this._drawSavonius(ctx, cx, cy, rotorR);
    else if (this.mode === 'viv') this._drawVIV(ctx, cx, cy, rotorR, h);
    else if (this.mode === 'dawt') this._drawDAWT(ctx, cx, cy, rotorR, h);
    else if (this.mode === 'bawt') this._drawBAWT(ctx, cx, cy, rotorR);
    else if (this.mode === 'awe') this._drawAWE(ctx, w, h);

    this._drawFlowIndicator(ctx, 22, h - 22);
  }

  _drawFlowIndicator(ctx, x, y) {
    const yawDeg = (this.mode === 'hawt' || this.mode === 'bawt') ? this.state.yawDeg : 0;
    const rad = (yawDeg * Math.PI) / 180 * 0.45;
    ctx.save();
    ctx.strokeStyle = yawDeg > 14 ? 'rgba(245, 158, 11, 0.85)' : 'rgba(148, 163, 184, 0.6)';
    ctx.fillStyle = yawDeg > 14 ? 'rgba(245, 158, 11, 0.9)' : 'rgba(148, 163, 184, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rad);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(27, -4);
    ctx.lineTo(27, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.font = '600 10px "JetBrains Mono", monospace';
    const yawTxt = yawDeg > 0 ? ` · yaw θ=${yawDeg}°` : '';
    ctx.fillText(`v∞ = ${this.state.windMs.toFixed(1)} m/s${yawTxt}`, x + 42, y + 3);
    ctx.restore();
  }

  _drawHAWT(ctx, cx, cy, R, h) {
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, cy - R * 0.78);
    ctx.quadraticCurveTo(cx, cy - R * 0.96, this.width, cy - R * 1.25);
    ctx.moveTo(0, cy + R * 0.78);
    ctx.quadraticCurveTo(cx, cy + R * 0.96, this.width, cy + R * 1.25);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    const towerGrad = ctx.createLinearGradient(cx - 8, cy, cx + 12, cy);
    towerGrad.addColorStop(0, '#475569');
    towerGrad.addColorStop(0.5, '#cbd5e1');
    towerGrad.addColorStop(1, '#334155');
    ctx.fillStyle = towerGrad;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy + 4);
    ctx.lineTo(cx + 12, cy + 4);
    ctx.lineTo(cx + 17, h);
    ctx.lineTo(cx - 3, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(cx - 10, cy - 8, 34, 16, 6);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 24, cy);
    ctx.lineTo(cx + 46, cy);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(cx + 44, cy - 11);
    ctx.lineTo(cx + 58, cy - 15);
    ctx.lineTo(cx + 58, cy + 9);
    ctx.lineTo(cx + 44, cy + 5);
    ctx.closePath();
    ctx.fill();

    const blades = this.state.blades || 3;
    const hubX = cx - 10;
    for (let i = 0; i < blades; i++) {
      const a = this.rotorAngle + (i * Math.PI * 2) / blades;
      const tipX = hubX + Math.cos(a) * R * 0.24;
      const tipY = cy + Math.sin(a) * R;
      const depth = 0.72 + 0.28 * Math.cos(a);

      ctx.strokeStyle = `rgba(241, 245, 249, ${depth})`;
      ctx.lineWidth = 5.5 * depth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hubX, cy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3 * depth;
      ctx.beginPath();
      ctx.moveTo(hubX + (tipX - hubX) * 0.82, cy + (tipY - cy) * 0.82);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(hubX, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(hubX, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawVAWT(ctx, cx, cy, R, h) {
    const halfH = R * 0.86;
    const radiusX = R * 0.48;

    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.fillRect(cx - 5, cy + halfH, 10, h - (cy + halfH));
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - halfH - 8);
    ctx.lineTo(cx, cy + halfH + 8);
    ctx.stroke();

    const blades = 3;
    for (let b = 0; b < blades; b++) {
      const baseAngle = this.rotorAngle + (b * Math.PI * 2) / blades;
      const segments = 26;
      for (let s = 0; s < segments; s++) {
        const t0 = s / segments;
        const t1 = (s + 1) / segments;
        const twist0 = baseAngle + t0 * (Math.PI * 0.72);
        const twist1 = baseAngle + t1 * (Math.PI * 0.72);

        const x0 = cx + Math.sin(twist0) * radiusX;
        const y0 = cy - halfH + t0 * (halfH * 2);
        const x1 = cx + Math.sin(twist1) * radiusX;
        const y1 = cy - halfH + t1 * (halfH * 2);
        const zDepth = Math.cos((twist0 + twist1) / 2);

        ctx.strokeStyle = zDepth > 0
          ? `rgba(241, 245, 249, ${0.55 + zDepth * 0.45})`
          : `rgba(56, 189, 248, ${0.32 + (zDepth + 1) * 0.25})`;
        ctx.lineWidth = zDepth > 0 ? 4.5 : 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy - halfH, radiusX, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(cx, cy + halfH, radiusX, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawSavonius(ctx, cx, cy, R) {
    // Vista en planta cenital del rotor Savonius en "S" (arrastre diferencial)
    const scoopR = R * 0.42;
    ctx.save();
    ctx.translate(cx, cy);

    // Anillo guía de barrido
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, scoopR * 1.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.rotate(this.rotorAngle);

    // Pala cóncava 1 (empuje positivo)
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(scoopR * 0.72, 0, scoopR, Math.PI, 0, false);
    ctx.stroke();

    // Pala cóncava 2 (opuesta en S)
    ctx.strokeStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(-scoopR * 0.72, 0, scoopR, 0, Math.PI, false);
    ctx.stroke();

    // Eje central
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#10b981';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('Arrastre diferencial (TSR < 1)', cx - 78, cy - R * 0.92);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.fillText('Pala retorno frena flujo (Cp ≤ 0,20)', cx - 88, cy + R * 1.02);
    ctx.restore();
  }

  _drawVIV(ctx, cx, cy, R, h) {
    const { windMs, cutIn, cutOut } = this.state;
    const active = windMs >= cutIn && windMs <= cutOut;
    const fs = calcStrouhalFreq(windMs, 0.30, 0.20);

    ctx.save();
    for (const vtx of this.vortices) {
      ctx.beginPath();
      ctx.arc(vtx.x, vtx.y, vtx.radius, 0, Math.PI * 1.65);
      ctx.strokeStyle = vtx.sign > 0
        ? `rgba(34, 211, 238, ${vtx.life * 0.55})`
        : `rgba(245, 158, 11, ${vtx.life * 0.55})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    const baseY = h - 26;
    const mastH = R * 1.85;
    const resonanceFactor = active ? Math.exp(-0.5 * Math.pow((windMs - 9.0) / 5.0, 2)) : 0.08;
    const ampPx = active ? (10 + 26 * resonanceFactor) : 2;
    const sway = Math.sin(this.time * Math.min(18, Math.max(3, fs * 2.2))) * ampPx;

    ctx.fillStyle = active ? 'rgba(16, 185, 129, 0.20)' : 'rgba(100, 116, 139, 0.15)';
    ctx.beginPath();
    ctx.arc(cx, baseY - 12, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - 18, baseY - 8, 36, 14);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(cx - 10, baseY - 14, 20, 6);

    const topX = cx + sway;
    const topY = baseY - mastH;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(cx - 5, baseY - 12);
    ctx.quadraticCurveTo(cx + sway * 0.35 - 10, baseY - mastH * 0.55, topX - 13, topY);
    ctx.arc(topX, topY, 13, Math.PI, 0);
    ctx.quadraticCurveTo(cx + sway * 0.35 + 10, baseY - mastH * 0.55, cx + 5, baseY - 12);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(topX - 12, topY + 20);
    ctx.lineTo(topX + 12, topY + 20);
    ctx.stroke();

    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText(`St≈0,20 · f_s=${fs.toFixed(1)} Hz`, cx - 54, topY - 14);
    ctx.restore();
  }

  _drawDAWT(ctx, cx, cy, R, h) {
    const throatR = R * 0.58;
    const exitR = R * 0.84;

    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.fillRect(cx - 5, cy + throatR + 6, 10, h - (cy + throatR + 6));

    const swirlA = this.time * 6;
    for (const dir of [-1, 1]) {
      const vx = cx + 62;
      const vy = cy + dir * (exitR + 10);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(vx, vy, 13, swirlA * dir, swirlA * dir + Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(vx + 22, vy + dir * 4, 9, -swirlA * dir, -swirlA * dir + Math.PI * 1.3);
      ctx.stroke();
    }

    for (let i = 0; i < 3; i++) {
      const a = this.rotorAngle + (i * Math.PI * 2) / 3;
      const tipX = cx - 4 + Math.cos(a) * throatR * 0.18;
      const tipY = cy + Math.sin(a) * (throatR - 6);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(cx - 4, cy, 5, 0, Math.PI * 2);
    ctx.fill();

    for (const dir of [-1, 1]) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy + dir * (throatR + 6));
      ctx.quadraticCurveTo(cx - 4, cy + dir * (throatR - 2), cx + 44, cy + dir * exitR);
      ctx.lineTo(cx + 44, cy + dir * (exitR + 18));
      ctx.stroke();
    }

    ctx.fillStyle = '#10b981';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('v_rotor > v∞ (Venturi)', cx - 42, cy - exitR - 24);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.fillText('Depresión tras brida', cx + 46, cy + exitR + 34);
    ctx.restore();
  }

  _drawBAWT(ctx, cx, cy, R) {
    // Corte en planta de dos torres-vela / perfiles espejo Bernoulli (Bahrain WTC / Aeromine)
    const gapR = R * 0.50;
    ctx.save();
    for (const dir of [-1, 1]) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy + dir * (gapR + 58));
      ctx.quadraticCurveTo(cx - 4, cy + dir * (gapR - 4), cx + 44, cy + dir * (gapR + 28));
      ctx.quadraticCurveTo(cx - 6, cy + dir * (gapR + 66), cx - 56, cy + dir * (gapR + 58));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Puente estructural y rotor en la garganta Venturi
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - gapR - 6);
    ctx.lineTo(cx + 4, cy + gapR + 6);
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const a = this.rotorAngle + (i * Math.PI * 2) / 3;
      const tipX = cx + 4 + Math.cos(a) * gapR * 0.22;
      const tipY = cy + Math.sin(a) * (gapR - 4);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(cx + 4, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10b981';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('Canal Venturi / Succión Bernoulli', cx - 72, cy - gapR - 72);
    ctx.restore();
  }

  _drawAweAltitudeBands(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.font = '500 9px "JetBrains Mono", monospace';
    const bands = [
      { y: h * 0.20, label: 'z = 400 m (flujo laminar intenso)' },
      { y: h * 0.48, label: 'z = 200 m' },
      { y: h * 0.78, label: 'z = 30 m (capa superficial)' }
    ];
    for (const b of bands) {
      ctx.beginPath();
      ctx.moveTo(0, b.y);
      ctx.lineTo(w, b.y);
      ctx.stroke();
      ctx.fillText(b.label, 14, b.y - 5);
    }
    ctx.restore();
  }

  _drawAWE(ctx, w, h) {
    const { windMs, cutIn } = this.state;
    const active = windMs >= cutIn;
    const stationX = w * 0.14;
    const stationY = h - 22;

    const cyclePhase = (this.time * 0.18) % 1;
    const isTraction = cyclePhase < 0.76;

    const centerX = w * 0.68;
    const centerY = h * 0.32;
    const spanX = Math.min(w * 0.16, 110);
    const spanY = Math.min(h * 0.18, 56);

    const t = this.time * (active ? 1.85 : 0.5);
    const kiteX = centerX + Math.sin(t) * spanX;
    const kiteY = centerY + Math.sin(2 * t) * 0.5 * spanY + (isTraction ? 0 : 18);

    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.24)';
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.1) {
      const px = centerX + Math.sin(a) * spanX;
      const py = centerY + Math.sin(2 * a) * 0.5 * spanY;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(stationX - 24, stationY - 18, 48, 18);
    ctx.strokeRect(stationX - 24, stationY - 18, 48, 18);
    ctx.fillStyle = isTraction ? '#10b981' : '#f59e0b';
    ctx.fillRect(stationX - 18, stationY - 13, 12, 8);

    ctx.strokeStyle = isTraction ? '#10b981' : '#f59e0b';
    ctx.lineWidth = isTraction ? 2.0 : 1.4;
    ctx.beginPath();
    ctx.moveTo(stationX + 12, stationY - 18);
    ctx.quadraticCurveTo(
      (stationX + kiteX) * 0.5,
      (stationY + kiteY) * 0.5 + 24,
      kiteX,
      kiteY
    );
    ctx.stroke();

    ctx.save();
    ctx.translate(kiteX, kiteY);
    ctx.rotate(Math.cos(t) * 0.35 - 0.2);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.quadraticCurveTo(0, -14, 22, 6);
    ctx.quadraticCurveTo(0, -2, -22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = isTraction ? '#10b981' : '#f59e0b';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText(
      isTraction ? 'FASE TRACCIÓN · Generando (vuelo cruzado)' : 'FASE RECOGIDA · Ciclo Yo-Yo (-12% E)',
      w * 0.42,
      h - 20
    );
    ctx.restore();
  }
}
