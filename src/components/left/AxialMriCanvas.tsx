'use client';

import React, { useEffect, useRef } from 'react';
import { MriSequence } from '@/types/clinical';

interface AxialMriCanvasProps {
  sequence: MriSequence;
  sliceIndex: number;
  tumorOffset: [number, number, number];
  etCm3: number;
  edCm3: number;
  mode?: 'segmentation' | 'original' | 'heatmap' | 'gradcam';
  heatmapOpacity?: number;
  gradCamMode?: 'resnet18-2d' | 'segresnet-3d';
  label?: string;
  contourType?: 't1ce-core' | 'flair-edema' | 'none';
  uploadedImageUrl?: string;
  className?: string;
}

/** Smooth 2D value noise for realistic cortical gyri, sulci, and white matter tracts */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number): number {
  return (
    0.55 * noise2(x, y) +
    0.3 * noise2(x * 2.1 + 4.3, y * 2.1 + 1.7) +
    0.15 * noise2(x * 4.4 + 9.1, y * 4.4 + 3.2)
  );
}

/**
 * High-resolution pixel-level axial human brain MRI renderer (ImageData synthesis)
 * with authentic skull vault, cortical gyri/sulci, white/gray matter contrast,
 * corpus callosum, lateral ventricles, Sylvian fissures, and real uploaded MRI support.
 */
export function AxialMriCanvas({
  sequence,
  sliceIndex,
  tumorOffset,
  etCm3,
  edCm3,
  mode = 'segmentation',
  heatmapOpacity = 0.72,
  gradCamMode = 'resnet18-2d',
  label,
  contourType = 't1ce-core',
  uploadedImageUrl,
  className = '',
}: AxialMriCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    const sliceNorm = (sliceIndex - 78) / 78; // -1..1
    const cranialScale = Math.max(0.56, 1 - Math.abs(sliceNorm) * 0.34);
    const rx = w * 0.33 * cranialScale;
    const ry = h * 0.41 * cranialScale;

    const tx = cx + tumorOffset[0] * rx * 0.72;
    const ty = cy - tumorOffset[2] * ry * 0.68;
    const coreR = Math.max(7.5, Math.sqrt(Math.max(1, etCm3)) * 2.9) * cranialScale;
    const edemaR = Math.max(coreR + 5, Math.sqrt(Math.max(2, edCm3 + etCm3)) * 3.1) * cranialScale;

    const drawOverlays = () => {
      // Segmentation Contours
      if (mode === 'segmentation' && contourType !== 'none' && etCm3 + edCm3 > 0.5) {
        if (contourType === 'flair-edema') {
          ctx.strokeStyle = '#FFD60A';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([4, 2]);
          ctx.beginPath();
          ctx.ellipse(tx, ty, edemaR * 1.15, edemaR * 0.92, 0.3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (etCm3 > 0.4) {
            ctx.strokeStyle = '#FF2A6D';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(tx, ty, coreR * 0.85, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (etCm3 > 0.4) {
          ctx.strokeStyle = '#FF7B00';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.arc(tx, ty, coreR * 1.05, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#FF2A6D';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.arc(tx, ty, coreR * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Grad-CAM / Neural Attention Heatmap Overlay
      if (mode === 'heatmap' || mode === 'gradcam') {
        const alpha = mode === 'heatmap' ? 0.95 : heatmapOpacity;
        const spread = gradCamMode === 'segresnet-3d' ? edemaR * 1.32 : edemaR * 1.55;
        const grad = ctx.createRadialGradient(tx, ty, 2, tx, ty, spread);
        grad.addColorStop(0, `rgba(255, 24, 72, ${alpha})`);
        grad.addColorStop(0.32, `rgba(255, 128, 0, ${alpha * 0.88})`);
        grad.addColorStop(0.58, `rgba(255, 224, 24, ${alpha * 0.7})`);
        grad.addColorStop(0.8, `rgba(0, 229, 255, ${alpha * 0.42})`);
        grad.addColorStop(1, 'rgba(0, 60, 255, 0)');

        ctx.save();
        ctx.globalCompositeOperation = mode === 'heatmap' ? 'source-over' : 'screen';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(tx, ty, spread * 1.08, spread * 0.94, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (label) {
        ctx.fillStyle = 'rgba(3, 7, 18, 0.8)';
        ctx.fillRect(4, 4, Math.min(w - 8, label.length * 6.5 + 14), 16);
        ctx.font = 'bold 9.5px monospace';
        ctx.fillStyle = '#00E5FF';
        ctx.fillText(label, 9, 15);
      }
    };

    // If user uploaded/selected a real MRI image, render the authentic MRI photograph directly
    if (uploadedImageUrl && mode !== 'heatmap') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.fillStyle = '#020611';
        ctx.fillRect(0, 0, w, h);
        const scale = Math.min(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        drawOverlays();
      };
      img.src = uploadedImageUrl;
      return;
    }

    // Pure heatmap mode
    if (mode === 'heatmap') {
      ctx.fillStyle = '#020611';
      ctx.fillRect(0, 0, w, h);
      drawOverlays();
      return;
    }

    // Pixel-level neuro-anatomical axial Brain MRI synthesis
    const imgData = ctx.createImageData(w, h);
    const data = imgData.data;

    const isT2 = sequence === 'T2';
    const isFlair = sequence === 'FLAIR';
    const isT1ce = sequence === 'T1ce';

    const ventStrength = Math.max(0, 1 - Math.abs(sliceNorm) * 1.45);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;

        // Normalized brain coordinates (-1..1) with anatomical frontal tapering & occipital fullness
        const ny = (y - cy) / ry;
        const frontalTaper = ny < 0 ? 1 - Math.abs(ny) * 0.14 : 1 + ny * 0.04;
        const nx = (x - cx) / (rx * frontalTaper);

        // Subtle cortical gyral perimeter waviness
        const angle = Math.atan2(ny, nx);
        const rimWave =
          0.028 * Math.sin(angle * 16 + sliceNorm * 4) +
          0.016 * Math.cos(angle * 29 - sliceNorm * 2);
        const r = Math.hypot(nx, ny) + rimWave;

        let intensity = 2;

        if (r > 1.15) {
          // Background air
          intensity = 2;
        } else if (r > 1.07) {
          // Outer scalp / subcutaneous fat (bright on T1/T1ce, moderate on T2)
          intensity = isT2 || isFlair ? 64 : 138;
        } else if (r > 1.01) {
          // Cortical bone / skull diploë (dark signal void)
          intensity = 14;
        } else if (r <= 1.01) {
          // Inside cranial vault
          const f = fbm(nx * 5.2 + 12 + sliceNorm * 1.5, ny * 5.2 + 7);
          const sulciPattern = Math.sin((nx * 14 + f * 4.5)) * Math.cos((ny * 14 - f * 4.0));
          const corticalBand = r > 0.81;

          // Interhemispheric falx cerebri fissure
          const falxDist = Math.abs(nx);
          const inFalx = falxDist < 0.022 && (Math.abs(ny) > 0.34 || r > 0.72);

          // Sylvian fissures (left/right temporal-frontal clefts)
          const sylvianDist = Math.hypot((Math.abs(nx) - 0.56) * 1.2, (ny - 0.06) * 3.1);
          const inSylvian = sylvianDist < 0.18 && f > 0.44;

          // Butterfly lateral ventricles (frontal + occipital horns)
          const ventLeft = Math.hypot((nx + 0.17) * 2.9, (ny + 0.02) * 1.25);
          const ventRight = Math.hypot((nx - 0.17) * 2.9, (ny + 0.02) * 1.25);
          const ventOccL = Math.hypot((nx + 0.21) * 2.6, (ny - 0.28) * 1.6);
          const ventOccR = Math.hypot((nx - 0.21) * 2.6, (ny - 0.28) * 1.6);
          const inVentricle =
            ventStrength > 0.2 &&
            (ventLeft < 0.22 || ventRight < 0.22 || ventOccL < 0.18 || ventOccR < 0.18);

          // Deep gray matter nuclei (thalami & putamen)
          const inThalamus =
            ventStrength > 0.25 &&
            (Math.hypot((nx + 0.14) * 2.4, (ny - 0.05) * 1.9) < 0.22 ||
              Math.hypot((nx - 0.14) * 2.4, (ny - 0.05) * 1.9) < 0.22);

          // Base tissue intensity by MRI physics
          const csfVal = isT2 ? 228 : isFlair ? 12 : 18;
          const gmVal = isT2 ? 142 : isFlair ? 132 : 112;
          const wmVal = isT2 ? 96 : isFlair ? 105 : 162;

          if (inVentricle || inFalx || inSylvian) {
            intensity = csfVal;
          } else if (corticalBand) {
            // Cortical ribbon + invaginating sulci
            const sulcalGroove = sulciPattern > 0.42 && r > 0.87;
            intensity = sulcalGroove ? csfVal * 0.85 : gmVal + (f - 0.5) * 24;
          } else if (inThalamus) {
            intensity = gmVal + 6;
          } else {
            // White matter arborizations with subtle sulcal digits
            const wmDetail = f * 26 + sulciPattern * 8;
            intensity = wmVal + wmDetail;
          }

          // Realistic tumor lesion & perilesional vasogenic edema
          const dx = x - tx;
          const dy = y - ty;
          const dist = Math.hypot(dx, dy);
          const irregular = (fbm(x * 0.09, y * 0.09) - 0.5) * 7.5;
          const effDist = dist + irregular;

          if (etCm3 + edCm3 > 0.5) {
            if (effDist < edemaR) {
              const edBlend = Math.max(0, 1 - effDist / edemaR);
              if (isFlair || isT2) {
                intensity = intensity * (1 - edBlend * 0.72) + 218 * (edBlend * 0.72);
              } else {
                intensity = intensity * (1 - edBlend * 0.35) + 78 * (edBlend * 0.35);
              }
            }
            if (etCm3 > 0.4 && effDist < coreR) {
              const coreNorm = effDist / coreR;
              if (isT1ce) {
                // Hyperintense ring enhancement + darker necrotic core
                const ring = Math.exp(-Math.pow((coreNorm - 0.72) / 0.22, 2));
                intensity = coreNorm < 0.46 ? 44 + f * 20 : intensity * (1 - ring) + 246 * ring;
              } else if (isT2 || isFlair) {
                intensity = 175 + f * 40;
              } else {
                intensity = 68 + f * 22;
              }
            }
          }
        }

        // Subtle MRI Rician noise grain
        const grain = (hash2(x * 0.7 + sliceIndex, y * 0.7) - 0.5) * 9;
        const v = Math.max(0, Math.min(255, Math.round(intensity + grain)));

        // Cool cybernetic radiology tint (very slight slate-blue clinical look)
        data[idx] = Math.max(0, v - 4);
        data[idx + 1] = v;
        data[idx + 2] = Math.min(255, v + 7);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    drawOverlays();
  }, [
    sequence,
    sliceIndex,
    tumorOffset,
    etCm3,
    edCm3,
    mode,
    heatmapOpacity,
    gradCamMode,
    label,
    contourType,
    uploadedImageUrl,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={220}
      height={190}
      className={`w-full rounded-sm border border-cyan-500/30 bg-[#020611] ${className}`}
    />
  );
}
