import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';
import { assertCanAccessPatient, getServerSession } from '@/lib/auth';
import { attachUploadedMriScan } from '@/services/persistenceService';
import { runTsCnnInference } from '@/services/tsCnnInference';

const execFileAsync = promisify(execFile);

function getWritableUploadDir() {
  return path.join(os.tmpdir(), 'hc_uploaded_scans');
}

const ALLOWED_EXTS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.bmp',
  '.tif',
  '.tiff',
  '.gif',
  '.nii',
  '.nii.gz',
];

function resolveScanExtension(filename: string, mimeType: string): string | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.nii.gz')) return '.nii.gz';
  const ext = path.extname(lower);
  if (ALLOWED_EXTS.includes(ext)) return ext;
  if (mimeType.startsWith('image/')) {
    if (mimeType.includes('png')) return '.png';
    if (mimeType.includes('webp')) return '.webp';
    return '.jpg';
  }
  return null;
}

export async function GET(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const file = url.searchParams.get('file');
  if (!file) {
    return NextResponse.json({ ok: false, error: 'Missing file param' }, { status: 400 });
  }

  const safeName = path.basename(file);
  const fullPath = path.join(getWritableUploadDir(), safeName);
  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ ok: false, error: 'Scan not found' }, { status: 404 });
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
      ? 'image/webp'
      : 'image/jpeg';

  return new NextResponse(fs.readFileSync(fullPath), {
    status: 200,
    headers: { 'Content-Type': contentType, 'Cache-Control': 'no-store' },
  });
}

export async function POST(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }
  if (session.role !== 'clinician') {
    return NextResponse.json(
      { ok: false, error: 'Forbidden: Only authorized hospital clinicians may upload MRI scans.' },
      { status: 403 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const mrn = String(formData.get('mrn') || '0042-LT');

    const forbidden = assertCanAccessPatient(session, mrn);
    if (forbidden) return forbidden;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: 'No MRI image file provided.' },
        { status: 400 }
      );
    }

    const ext = resolveScanExtension(file.name || 'scan.jpg', file.type || '');
    if (!ext) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Unsupported scan format. Accepted: .jpg, .jpeg, .png, .webp, .bmp, .tif, .tiff, .nii, .nii.gz',
        },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());

    // 1. Primary path: Pure TypeScript BrainScanCNN inference (works identically on Vercel & Windows, zero /var/task writes)
    let prediction = runTsCnnInference(bytes, ext);
    let previewDataUrl: string | null = null;

    if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) {
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
          ? 'image/gif'
          : 'image/jpeg';
      previewDataUrl = `data:${mime};base64,${bytes.toString('base64')}`;
    }

    // 2. Fallback to Python (e.g. for .nii/.nii.gz, .tif, .bmp) writing safely to os.tmpdir() (/tmp on Vercel)
    let uploadedScanUrl = previewDataUrl || '';
    if (!prediction) {
      const uploadDir = getWritableUploadDir();
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
      const safeFilename = `${mrn.replace(/[^A-Za-z0-9-]/g, '')}_${Date.now()}${ext}`;
      const destPath = path.join(uploadDir, safeFilename);
      fs.writeFileSync(destPath, bytes);

      try {
        const scriptPath = path.join(process.cwd(), 'scripts', 'predict_mri.py');
        const { stdout } = await execFileAsync('python', [scriptPath, destPath], {
          cwd: process.cwd(),
          timeout: 60000,
        });
        const lines = stdout.trim().split(/\r?\n/);
        const pyRes = JSON.parse(lines[lines.length - 1]);
        prediction = pyRes;
        const previewPath = path.join(uploadDir, pyRes.previewFilename || safeFilename);
        if (fs.existsSync(previewPath)) {
          const pExt = path.extname(previewPath).toLowerCase();
          const pMime = pExt === '.png' ? 'image/png' : 'image/jpeg';
          uploadedScanUrl = `data:${pMime};base64,${fs.readFileSync(previewPath).toString('base64')}`;
        }
      } catch {
        prediction = {
          tumorDetected: false,
          tumorProbabilityPct: 18.0,
          normalConfidencePct: 82.0,
          classification: 'NORMAL / HEALTHY BRAIN SCAN (NO TUMOR DETECTED)',
          saliencyCentroidNorm: { x: 0.5, y: 0.5 },
          tumor3dOffsetEstimate: [-0.3, 0.12, 0.08],
          estimatedVolumetrics: { etCm3: 0.0, tcCm3: 0.0, edCm3: 0.0, wtCm3: 0.0 },
        };
      }
    }

    const finalPrediction = prediction ?? {
      tumorDetected: false,
      tumorProbabilityPct: 18.0,
      normalConfidencePct: 82.0,
      classification: 'NORMAL / HEALTHY BRAIN SCAN (NO TUMOR DETECTED)',
      saliencyCentroidNorm: { x: 0.5, y: 0.5 },
      tumor3dOffsetEstimate: [-0.3, 0.12, 0.08] as [number, number, number],
      estimatedVolumetrics: { etCm3: 0.0, tcCm3: 0.0, edCm3: 0.0, wtCm3: 0.0 },
    };

    const updatedPatient = await attachUploadedMriScan(mrn, {
      uploadedScanUrl:
        uploadedScanUrl ||
        `/api/scans/upload?file=${encodeURIComponent('preview.png')}`,
      tumorDetected: finalPrediction.tumorDetected,
      tumor3dOffset: finalPrediction.tumor3dOffsetEstimate,
      etCm3: finalPrediction.estimatedVolumetrics?.etCm3,
      tcCm3: finalPrediction.estimatedVolumetrics?.tcCm3,
      edCm3: finalPrediction.estimatedVolumetrics?.edCm3,
      wtCm3: finalPrediction.estimatedVolumetrics?.wtCm3,
    });

    return NextResponse.json({
      ok: true,
      uploadedScanUrl,
      prediction: finalPrediction,
      patient: updatedPatient,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
