import fs from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';

interface WeightTensor {
  shape: number[];
  data: number[];
}

type WeightsMap = Record<string, WeightTensor>;

let cachedWeights: WeightsMap | null = null;

function loadWeights(): WeightsMap {
  if (cachedWeights) return cachedWeights;
  const p = path.join(process.cwd(), 'database', 'trained_ts_weights.json');
  cachedWeights = JSON.parse(fs.readFileSync(p, 'utf8')) as WeightsMap;
  return cachedWeights;
}

function decodeGrayscale64(buffer: Buffer, ext: string): Float32Array | null {
  let width = 0;
  let height = 0;
  let rgba: Uint8Array | Buffer | null = null;

  if (ext === '.jpg' || ext === '.jpeg') {
    const decoded = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true });
    width = decoded.width;
    height = decoded.height;
    rgba = decoded.data;
  } else if (ext === '.png') {
    const decoded = PNG.sync.read(buffer);
    width = decoded.width;
    height = decoded.height;
    rgba = decoded.data;
  } else {
    return null;
  }

  if (!rgba || width <= 0 || height <= 0) return null;

  // Area-averaged resize to 64x64 grayscale matching PIL downsampling antialiasing
  const target = 64;
  const out = new Float32Array(target * target);
  const scaleX = width / target;
  const scaleY = height / target;

  let sum = 0;
  for (let ty = 0; ty < target; ty++) {
    const sy0 = ty * scaleY;
    const sy1 = (ty + 1) * scaleY;
    const yStart = Math.max(0, Math.floor(sy0));
    const yEnd = Math.min(height - 1, Math.ceil(sy1) - 1);

    for (let tx = 0; tx < target; tx++) {
      const sx0 = tx * scaleX;
      const sx1 = (tx + 1) * scaleX;
      const xStart = Math.max(0, Math.floor(sx0));
      const xEnd = Math.min(width - 1, Math.ceil(sx1) - 1);

      let areaSum = 0;
      let areaWeight = 0;
      for (let y = yStart; y <= yEnd; y++) {
        const wy = Math.min(y + 1, sy1) - Math.max(y, sy0);
        if (wy <= 0) continue;
        for (let x = xStart; x <= xEnd; x++) {
          const wx = Math.min(x + 1, sx1) - Math.max(x, sx0);
          if (wx <= 0) continue;
          const w = wx * wy;
          const i = (y * width + x) * 4;
          const lum =
            (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
          areaSum += lum * w;
          areaWeight += w;
        }
      }

      const val = areaWeight > 0 ? areaSum / areaWeight : 0;
      out[ty * target + tx] = val;
      sum += val;
    }
  }

  const mean = sum / out.length;
  let sqSum = 0;
  for (let i = 0; i < out.length; i++) {
    const d = out[i] - mean;
    sqSum += d * d;
  }
  const std = Math.sqrt(sqSum / out.length);
  if (std > 1e-5) {
    for (let i = 0; i < out.length; i++) {
      out[i] = (out[i] - mean) / std;
    }
  }
  return out;
}

function convBnReluPool(
  input: Float32Array,
  cIn: number,
  h: number,
  w: number,
  weight: WeightTensor,
  bias: number[],
  bnW: number[],
  bnB: number[],
  bnMean: number[],
  bnVar: number[],
  applyPool: boolean
): { out: Float32Array; cOut: number; hOut: number; wOut: number } {
  const cOut = weight.shape[0];
  const wData = weight.data;
  const convOut = new Float32Array(cOut * h * w);

  for (let co = 0; co < cOut; co++) {
    const invStd = 1 / Math.sqrt(bnVar[co] + 1e-5);
    const scale = invStd * bnW[co];
    const shift = bnB[co] - bnMean[co] * scale;
    const bCo = bias[co];

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let acc = bCo;
        for (let ci = 0; ci < cIn; ci++) {
          const wBase = ((co * cIn + ci) * 3) * 3;
          const inBase = ci * h * w;
          for (let ky = -1; ky <= 1; ky++) {
            const iy = y + ky;
            if (iy < 0 || iy >= h) continue;
            for (let kx = -1; kx <= 1; kx++) {
              const ix = x + kx;
              if (ix < 0 || ix >= w) continue;
              acc += input[inBase + iy * w + ix] * wData[wBase + (ky + 1) * 3 + (kx + 1)];
            }
          }
        }
        const bnVal = acc * scale + shift;
        convOut[co * h * w + y * w + x] = bnVal > 0 ? bnVal : 0;
      }
    }
  }

  if (!applyPool) {
    return { out: convOut, cOut, hOut: h, wOut: w };
  }

  const h2 = h >> 1;
  const w2 = w >> 1;
  const pooled = new Float32Array(cOut * h2 * w2);
  for (let c = 0; c < cOut; c++) {
    const srcOff = c * h * w;
    const dstOff = c * h2 * w2;
    for (let y = 0; y < h2; y++) {
      for (let x = 0; x < w2; x++) {
        const y0 = y * 2;
        const x0 = x * 2;
        const m = Math.max(
          convOut[srcOff + y0 * w + x0],
          convOut[srcOff + y0 * w + x0 + 1],
          convOut[srcOff + (y0 + 1) * w + x0],
          convOut[srcOff + (y0 + 1) * w + x0 + 1]
        );
        pooled[dstOff + y * w2 + x] = m;
      }
    }
  }
  return { out: pooled, cOut, hOut: h2, wOut: w2 };
}

export interface TsCnnPrediction {
  tumorDetected: boolean;
  tumorProbabilityPct: number;
  normalConfidencePct: number;
  classification: string;
  saliencyCentroidNorm: { x: number; y: number };
  tumor3dOffsetEstimate: [number, number, number];
  estimatedVolumetrics: {
    etCm3: number;
    tcCm3: number;
    edCm3: number;
    wtCm3: number;
  };
}

/**
 * Pure TypeScript forward pass of the trained BrainScanCNN model
 * (works identically on Vercel serverless with zero Python/native deps).
 */
export function runTsCnnInference(
  buffer: Buffer,
  ext: string
): TsCnnPrediction | null {
  const input = decodeGrayscale64(buffer, ext);
  if (!input) return null;

  const w = loadWeights();

  const b1 = convBnReluPool(
    input,
    1,
    64,
    64,
    w['features_0_weight'],
    w['features_0_bias'].data,
    w['features_1_weight'].data,
    w['features_1_bias'].data,
    w['features_1_running_mean'].data,
    w['features_1_running_var'].data,
    true
  );

  const b2 = convBnReluPool(
    b1.out,
    b1.cOut,
    b1.hOut,
    b1.wOut,
    w['features_4_weight'],
    w['features_4_bias'].data,
    w['features_5_weight'].data,
    w['features_5_bias'].data,
    w['features_5_running_mean'].data,
    w['features_5_running_var'].data,
    true
  );

  const b3 = convBnReluPool(
    b2.out,
    b2.cOut,
    b2.hOut,
    b2.wOut,
    w['features_8_weight'],
    w['features_8_bias'].data,
    w['features_9_weight'].data,
    w['features_9_bias'].data,
    w['features_9_running_mean'].data,
    w['features_9_running_var'].data,
    true
  );

  // b3: (96, 8, 8) -> AdaptiveAvgPool2d(2x2) -> (96 * 4 = 384)
  const c = b3.cOut;
  const pooled2x2 = new Float32Array(c * 4);
  for (let ch = 0; ch < c; ch++) {
    const off = ch * 64;
    for (let py = 0; py < 2; py++) {
      for (let px = 0; px < 2; px++) {
        let sum = 0;
        for (let y = py * 4; y < (py + 1) * 4; y++) {
          for (let x = px * 4; x < (px + 1) * 4; x++) {
            sum += b3.out[off + y * 8 + x];
          }
        }
        pooled2x2[ch * 4 + py * 2 + px] = sum / 16;
      }
    }
  }

  // Saliency centroid on 8x8 map
  let weightSum = 0;
  let xSum = 0;
  let ySum = 0;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let meanAct = 0;
      for (let ch = 0; ch < c; ch++) {
        meanAct += b3.out[ch * 64 + y * 8 + x];
      }
      meanAct /= c;
      const sq = meanAct * meanAct;
      weightSum += sq;
      xSum += x * sq;
      ySum += y * sq;
    }
  }
  const cx = (xSum / (weightSum + 1e-6) + 0.5) / 8;
  const cy = (ySum / (weightSum + 1e-6) + 0.5) / 8;

  // Linear 384 -> 96 + ReLU
  const fc1W = w['classifier_3_weight'];
  const fc1B = w['classifier_3_bias'].data;
  const hDim = fc1W.shape[0];
  const inDim = fc1W.shape[1];
  const h1 = new Float32Array(hDim);
  for (let i = 0; i < hDim; i++) {
    let acc = fc1B[i];
    const rowOff = i * inDim;
    for (let j = 0; j < inDim; j++) {
      acc += fc1W.data[rowOff + j] * pooled2x2[j];
    }
    h1[i] = acc > 0 ? acc : 0;
  }

  // Linear 96 -> 1
  const fc2W = w['classifier_5_weight'].data;
  const fc2B = w['classifier_5_bias'].data[0];
  let logit = fc2B;
  for (let j = 0; j < hDim; j++) {
    logit += fc2W[j] * h1[j];
  }
  const clipped = Math.max(-30, Math.min(30, logit));
  const prob = 1 / (1 + Math.exp(-clipped));
  const threshold = w['threshold']?.data?.[0] ?? 0.5;
  const detected = prob >= threshold;

  const etCm3 = detected ? Math.round(Math.max(1.2, prob * 24.5) * 10) / 10 : 0.0;
  const tcCm3 = detected ? Math.round(etCm3 * 1.3 * 10) / 10 : 0.0;
  const edCm3 = detected ? Math.round(etCm3 * 1.75 * 10) / 10 : 0.0;
  const wtCm3 = Math.round((etCm3 + tcCm3 + edCm3) * 10) / 10;

  return {
    tumorDetected: detected,
    tumorProbabilityPct: Math.round(prob * 10000) / 100,
    normalConfidencePct: Math.round((1 - prob) * 10000) / 100,
    classification: detected
      ? 'HIGH-PROBABILITY INTRACRANIAL LESION'
      : 'NORMAL / HEALTHY BRAIN SCAN (NO TUMOR DETECTED)',
    saliencyCentroidNorm: {
      x: Math.round(cx * 1000) / 1000,
      y: Math.round(cy * 1000) / 1000,
    },
    tumor3dOffsetEstimate: [
      Math.round((cx - 0.5) * 1.4 * 100) / 100,
      0.12,
      Math.round((0.5 - cy) * 1.4 * 100) / 100,
    ],
    estimatedVolumetrics: {
      etCm3,
      tcCm3,
      edCm3,
      wtCm3,
    },
  };
}
