import React, { useEffect, useRef } from 'react';
import { VisualizerMode } from '../types/music';
import { audioEngine } from '../utils/audioEngine';
import { brightenHex, normalizeHexColor, rgbaFromHex } from '../utils/colorUtils';

interface AudioVisualizerProps {
  mode: VisualizerMode;
  isPlaying: boolean;
  sensitivity?: number;
  color?: string;
  barCount?: number;
  glow?: boolean;
  className?: string;
}

interface PulseRing {
  progress: number;
  strength: number;
  hueShift: number;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  mode,
  isPlaying,
  sensitivity = 1.0,
  color = '#f59e0b',
  barCount = 44,
  glow = true,
  className = 'w-full h-9',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRef = useRef<number[]>(Array(barCount).fill(0.06));
  const peaksRef = useRef<number[]>(Array(barCount).fill(0.08));
  const ringsRef = useRef<PulseRing[]>([]);
  const lastBassRef = useRef(0);
  const phaseRef = useRef(0);

  useEffect(() => {
    smoothedRef.current = Array(barCount).fill(0.06);
    peaksRef.current = Array(barCount).fill(0.08);
  }, [barCount]);

  useEffect(() => {
    if (mode === 'off') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isRainbow = color === 'rainbow';
    const baseHex = isRainbow ? '#f59e0b' : normalizeHexColor(color);
    let rafId = 0;
    let width = canvas.clientWidth || 320;
    let height = canvas.clientHeight || 36;

    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      const targetW = Math.floor(width * dpr);
      const targetH = Math.floor(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const getStrokeOrFillColor = (idx: number, total: number, alpha = 0.92, phase = 0) => {
      if (isRainbow) {
        const hue = ((idx / Math.max(1, total)) * 300 + phase * 55) % 360;
        return `hsla(${hue}, 92%, 62%, ${alpha})`;
      }
      return rgbaFromHex(baseHex, alpha);
    };

    const smoothValues = (vals: number[]) => {
      for (let i = 0; i < vals.length; i++) {
        const target = vals[i];
        const prev = smoothedRef.current[i] ?? 0.06;
        const next = prev + (target - prev) * (target > prev ? 0.44 : 0.18);
        smoothedRef.current[i] = next;

        const peakPrev = peaksRef.current[i] ?? 0.08;
        peaksRef.current[i] = Math.max(next, peakPrev - 0.011);
      }
      return smoothedRef.current;
    };

    const applyGlow = (phase: number, strength = 10) => {
      if (!glow || !isPlaying) {
        ctx.shadowBlur = 0;
        return;
      }
      ctx.shadowBlur = strength;
      ctx.shadowColor = isRainbow
        ? `hsla(${(phase * 60) % 360}, 95%, 60%, 0.65)`
        : rgbaFromHex(baseHex, 0.65);
    };

    const drawBars = (rawBars: number[], mirrored: boolean, phase: number) => {
      ctx.clearRect(0, 0, width, height);
      const vals = smoothValues(rawBars);
      const count = vals.length;
      const gap = Math.max(1.5, Math.min(4.5, width / (count * 4.5)));
      const totalGap = gap * (count - 1);
      const barW = Math.max(2, (width - totalGap) / count);

      applyGlow(phase, 8);

      let solidGrad: CanvasGradient | null = null;
      if (!isRainbow) {
        solidGrad = ctx.createLinearGradient(0, height, 0, 0);
        if (mirrored) {
          solidGrad.addColorStop(0, rgbaFromHex(baseHex, 0.48));
          solidGrad.addColorStop(0.5, brightenHex(baseHex, 0.35));
          solidGrad.addColorStop(1, rgbaFromHex(baseHex, 0.48));
        } else {
          solidGrad.addColorStop(0, rgbaFromHex(baseHex, 0.4));
          solidGrad.addColorStop(0.65, rgbaFromHex(baseHex, 0.92));
          solidGrad.addColorStop(1, brightenHex(baseHex, 0.48));
        }
      }

      if (mirrored) {
        ctx.fillStyle = isRainbow
          ? `hsla(${(phase * 55) % 360}, 90%, 62%, 0.25)`
          : rgbaFromHex(baseHex, 0.22);
        ctx.fillRect(0, height / 2 - 0.5, width, 1);
      }

      for (let i = 0; i < count; i++) {
        const next = vals[i];
        const peakNext = peaksRef.current[i] ?? 0.08;
        const x = i * (barW + gap);
        const radius = Math.min(2.5, barW / 2);

        ctx.fillStyle = isRainbow
          ? getStrokeOrFillColor(i, count, 0.92, phase)
          : solidGrad!;

        if (mirrored) {
          const barH = Math.max(2, next * (height - 4));
          const y = (height - barH) / 2;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, radius);
          ctx.fill();
        } else {
          const barH = Math.max(2, next * (height - 4));
          const y = height - barH;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, radius);
          ctx.fill();

          if (isPlaying && peakNext > 0.12) {
            const peakY = Math.max(1, height - peakNext * (height - 4) - 2);
            ctx.fillStyle = isRainbow
              ? getStrokeOrFillColor(i, count, 0.95, phase + 0.5)
              : brightenHex(baseHex, 0.55);
            ctx.fillRect(x, peakY, barW, 1.5);
          }
        }
      }
      ctx.shadowBlur = 0;
    };

    const drawPulse = (rawBars: number[], bass: number, phase: number) => {
      ctx.clearRect(0, 0, width, height);
      const vals = smoothValues(rawBars);
      const avgEnergy = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
      const pulsePower = Math.max(bass, avgEnergy * 1.15);

      if (isPlaying && (pulsePower - lastBassRef.current > 0.11 || (pulsePower > 0.42 && ringsRef.current.length < 2))) {
        if (ringsRef.current.length < 6) {
          ringsRef.current.push({
            progress: 0,
            strength: Math.min(1, 0.45 + pulsePower * 0.65),
            hueShift: phase,
          });
        }
      }
      lastBassRef.current = lastBassRef.current * 0.72 + pulsePower * 0.28;

      const cx = width / 2;
      const cy = height / 2;
      const maxSpanX = width * 0.49;
      const maxSpanY = height * 0.46;

      // Ambient central energy glow
      const glowRadius = Math.max(height * 0.42, Math.min(width * 0.28, height * (0.65 + pulsePower * 0.9)));
      const radialGlow = ctx.createRadialGradient(cx, cy, 1, cx, cy, glowRadius);
      const coreColor = isRainbow
        ? `hsla(${(phase * 60) % 360}, 95%, 64%, ${0.42 + pulsePower * 0.4})`
        : rgbaFromHex(baseHex, isPlaying ? 0.38 + pulsePower * 0.45 : 0.18);
      radialGlow.addColorStop(0, coreColor);
      radialGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = radialGlow;
      ctx.fillRect(0, 0, width, height);

      // Symmetric horizontal heartbeat shockwave line + mirror ribs
      applyGlow(phase, 10);
      const halfCount = Math.max(8, Math.floor(vals.length / 2));
      const stepX = maxSpanX / halfCount;
      ctx.lineWidth = 2;
      for (let side = -1; side <= 1; side += 2) {
        ctx.beginPath();
        for (let i = 0; i <= halfCount; i++) {
          const val = vals[Math.min(vals.length - 1, i)] ?? 0.06;
          const fade = 1 - i / (halfCount + 1);
          const x = cx + side * i * stepX;
          const amp = (val * 0.6 + pulsePower * 0.45) * maxSpanY * fade;
          const yTop = cy - amp;
          if (i === 0) ctx.moveTo(x, yTop);
          else ctx.lineTo(x, yTop);
        }
        ctx.strokeStyle = isRainbow
          ? `hsla(${(phase * 60 + (side > 0 ? 40 : 0)) % 360}, 92%, 64%, 0.85)`
          : brightenHex(baseHex, 0.25);
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i <= halfCount; i++) {
          const val = vals[Math.min(vals.length - 1, i)] ?? 0.06;
          const fade = 1 - i / (halfCount + 1);
          const x = cx + side * i * stepX;
          const amp = (val * 0.6 + pulsePower * 0.45) * maxSpanY * fade;
          const yBot = cy + amp;
          if (i === 0) ctx.moveTo(x, yBot);
          else ctx.lineTo(x, yBot);
        }
        ctx.stroke();
      }

      // Expanding concentric beat rings (elliptical on wide strips, circular on tall stages)
      const nextRings: PulseRing[] = [];
      for (const ring of ringsRef.current) {
        const p = ring.progress + 0.024;
        if (p < 1) {
          nextRings.push({ ...ring, progress: p });
          const alpha = (1 - p) * ring.strength * 0.9;
          const rx = 6 + p * maxSpanX * 0.92;
          const ry = 4 + p * maxSpanY * 0.92;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = isRainbow
            ? `hsla(${(ring.hueShift * 65 + p * 120) % 360}, 95%, 65%, ${alpha})`
            : rgbaFromHex(baseHex, alpha);
          ctx.lineWidth = Math.max(1, (1 - p) * 2.5);
          ctx.stroke();
        }
      }
      ringsRef.current = nextRings;

      // Central core pulse node
      const coreR = Math.max(3, Math.min(height * 0.24, 5 + pulsePower * (height * 0.16)));
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fillStyle = isRainbow
        ? `hsla(${(phase * 65) % 360}, 95%, 70%, 0.95)`
        : brightenHex(baseHex, 0.45);
      ctx.fill();
      ctx.shadowBlur = 0;
    };

    const drawWave = (samples: number[], phase: number) => {
      ctx.clearRect(0, 0, width, height);
      const midY = height / 2;
      const amp = (height - 6) * 0.48;
      const stepX = width / Math.max(1, samples.length - 1);

      applyGlow(phase, 9);

      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const x = i * stepX;
        const y = midY + samples[i] * amp;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          const prevX = (i - 1) * stepX;
          const prevY = midY + samples[i - 1] * amp;
          ctx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
        }
      }
      ctx.lineTo(width, midY + (samples[samples.length - 1] ?? 0) * amp);

      if (isRainbow) {
        const grad = ctx.createLinearGradient(0, 0, width, 0);
        for (let s = 0; s <= 4; s++) {
          grad.addColorStop(s / 4, `hsla(${(s * 75 + phase * 60) % 360}, 92%, 64%, ${isPlaying ? 0.95 : 0.35})`);
        }
        ctx.strokeStyle = grad;
      } else {
        ctx.strokeStyle = isPlaying ? brightenHex(baseHex, 0.28) : rgbaFromHex(baseHex, 0.32);
      }
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.lineTo(width, midY);
      ctx.lineTo(0, midY);
      ctx.closePath();
      const fillGrad = ctx.createLinearGradient(0, 0, 0, height);
      const fillTop = isRainbow ? `hsla(${(phase * 60) % 360}, 90%, 60%, 0.22)` : rgbaFromHex(baseHex, 0.22);
      fillGrad.addColorStop(0, fillTop);
      fillGrad.addColorStop(0.5, rgbaFromHex(baseHex, 0.03));
      fillGrad.addColorStop(1, fillTop);
      ctx.fillStyle = fillGrad;
      ctx.fill();
    };

    const drawRadial = (rawBars: number[], phase: number) => {
      ctx.clearRect(0, 0, width, height);
      const vals = smoothValues(rawBars);
      const count = vals.length;
      const cx = width / 2;
      const cy = height >= 68 ? height / 2 : height - 4;
      applyGlow(phase, 8);

      if (height >= 68) {
        // Full 360-degree sunburst on taller stages
        const innerR = Math.max(12, Math.min(width, height) * 0.2);
        const maxLen = Math.max(14, Math.min(width, height) * 0.26);

        ctx.beginPath();
        ctx.arc(cx, cy, innerR - 2, 0, Math.PI * 2);
        ctx.strokeStyle = isRainbow
          ? `hsla(${(phase * 60) % 360}, 92%, 65%, 0.5)`
          : rgbaFromHex(baseHex, 0.45);
        ctx.lineWidth = 1.5;
        ctx.stroke();

        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 - Math.PI / 2 + phase * 0.25;
          const len = Math.max(3, vals[i] * maxLen);
          const x1 = cx + Math.cos(angle) * innerR;
          const y1 = cy + Math.sin(angle) * innerR;
          const x2 = cx + Math.cos(angle) * (innerR + len);
          const y2 = cy + Math.sin(angle) * (innerR + len);

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = getStrokeOrFillColor(i, count, 0.92, phase);
          ctx.lineWidth = Math.max(2, Math.min(4, (Math.PI * 2 * innerR) / (count * 1.8)));
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      } else {
        // Wide horizon arc burst for slim dock strips
        const rx = width * 0.48;
        const ry = height * 0.85;
        for (let i = 0; i < count; i++) {
          const t = i / Math.max(1, count - 1);
          const theta = Math.PI + t * Math.PI; // left -> top -> right
          const bx = cx + Math.cos(theta) * rx;
          const by = cy + Math.sin(theta) * (ry * 0.42);
          const spike = Math.max(3, vals[i] * (height * 0.56));
          const tx = cx + Math.cos(theta) * rx;
          const ty = by + Math.sin(theta) * spike;

          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(tx, ty);
          ctx.strokeStyle = getStrokeOrFillColor(i, count, 0.92, phase);
          ctx.lineWidth = Math.max(2, (width / count) * 0.55);
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }
      ctx.shadowBlur = 0;
    };

    const drawPeaks = (rawBars: number[], phase: number) => {
      ctx.clearRect(0, 0, width, height);
      const vals = smoothValues(rawBars);
      const count = vals.length;
      const stepX = width / Math.max(1, count - 1);

      const drawRidge = (scale: number, offset: number, fillAlpha: number, strokeAlpha: number) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let i = 0; i < count; i++) {
          const v = vals[(i + offset) % count] ?? 0.06;
          const x = i * stepX;
          const y = height - Math.max(2, v * (height - 4) * scale);
          if (i === 0) {
            ctx.lineTo(x, y);
          } else {
            const prevX = (i - 1) * stepX;
            const prevV = vals[(i - 1 + offset) % count] ?? 0.06;
            const prevY = height - Math.max(2, prevV * (height - 4) * scale);
            ctx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
          }
        }
        ctx.lineTo(width, height);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, 0, 0, height);
        const topColor = isRainbow
          ? `hsla(${(phase * 60 + offset * 12) % 360}, 92%, 62%, ${fillAlpha})`
          : rgbaFromHex(baseHex, fillAlpha);
        grad.addColorStop(0, topColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fill();

        // Ridge crest highlight
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const v = vals[(i + offset) % count] ?? 0.06;
          const x = i * stepX;
          const y = height - Math.max(2, v * (height - 4) * scale);
          if (i === 0) ctx.moveTo(x, y);
          else {
            const prevX = (i - 1) * stepX;
            const prevV = vals[(i - 1 + offset) % count] ?? 0.06;
            const prevY = height - Math.max(2, prevV * (height - 4) * scale);
            ctx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
          }
        }
        ctx.strokeStyle = isRainbow
          ? `hsla(${(phase * 60 + offset * 12) % 360}, 95%, 68%, ${strokeAlpha})`
          : rgbaFromHex(baseHex, strokeAlpha);
        ctx.lineWidth = 1.8;
        ctx.stroke();
      };

      applyGlow(phase, 8);
      drawRidge(0.75, 2, 0.24, 0.45);
      drawRidge(1.0, 0, 0.48, 0.95);
      ctx.shadowBlur = 0;
    };

    const drawDots = (rawBars: number[], phase: number) => {
      ctx.clearRect(0, 0, width, height);
      const vals = smoothValues(rawBars);
      const count = vals.length;
      const colW = width / count;
      const dotR = Math.max(1.5, Math.min(3.5, colW * 0.34));
      const rows = Math.max(3, Math.floor((height - 4) / (dotR * 2.8)));

      applyGlow(phase, 7);
      for (let i = 0; i < count; i++) {
        const cx = i * colW + colW / 2;
        const litRows = Math.max(1, Math.round(vals[i] * rows));
        const peakRow = Math.min(rows - 1, Math.round((peaksRef.current[i] ?? 0) * rows));

        for (let r = 0; r < litRows; r++) {
          const cy = height - dotR - 2 - r * (dotR * 2.7);
          const alpha = 0.45 + (r / Math.max(1, rows)) * 0.52;
          ctx.beginPath();
          ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
          ctx.fillStyle = getStrokeOrFillColor(i, count, alpha, phase);
          ctx.fill();
        }

        if (isPlaying && peakRow >= litRows) {
          const py = height - dotR - 2 - peakRow * (dotR * 2.7);
          ctx.beginPath();
          ctx.arc(cx, py, dotR * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = isRainbow
            ? getStrokeOrFillColor(i, count, 1, phase + 0.8)
            : brightenHex(baseHex, 0.55);
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
    };

    const renderFrame = () => {
      syncSize();
      if (isPlaying) {
        phaseRef.current += 0.03;
      }
      const phase = phaseRef.current;

      if (mode === 'wave') {
        const samples = audioEngine.getWaveformSamples(Math.max(48, barCount * 2), sensitivity);
        drawWave(samples, phase);
      } else if (mode === 'pulse') {
        const bars = audioEngine.getFrequencyBars(barCount, sensitivity);
        const bass = audioEngine.getBassEnergy(sensitivity);
        drawPulse(bars, bass, phase);
      } else if (mode === 'radial') {
        const bars = audioEngine.getFrequencyBars(barCount, sensitivity);
        drawRadial(bars, phase);
      } else if (mode === 'peaks') {
        const bars = audioEngine.getFrequencyBars(barCount, sensitivity);
        drawPeaks(bars, phase);
      } else if (mode === 'dots') {
        const bars = audioEngine.getFrequencyBars(barCount, sensitivity);
        drawDots(bars, phase);
      } else {
        const bars = audioEngine.getFrequencyBars(barCount, sensitivity);
        drawBars(bars, mode === 'mirror', phase);
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const ro = new ResizeObserver(() => {
      syncSize();
      if (!isPlaying) {
        renderFrame();
      }
    });
    ro.observe(canvas);

    renderFrame();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [mode, isPlaying, sensitivity, color, barCount, glow]);

  if (mode === 'off') return null;

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
};
