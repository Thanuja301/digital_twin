import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const DATASET_DIR = path.join(ROOT, 'data', 'sample_scans', 'brain_tumor_dataset');
const TRAINED_JSON = path.join(ROOT, 'database', 'trained_models.json');

export async function GET(req: Request) {
  const url = new URL(req.url);
  const imageRel = url.searchParams.get('image');

  if (imageRel) {
    // Strict path-traversal protection inside data/sample_scans/brain_tumor_dataset
    const normalized = path.normalize(imageRel).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(DATASET_DIR, normalized);
    if (!fullPath.startsWith(path.resolve(DATASET_DIR)) || !fs.existsSync(fullPath)) {
      return NextResponse.json({ ok: false, error: 'Image not found' }, { status: 404 });
    }
    const ext = path.extname(fullPath).toLowerCase();
    const contentType =
      ext === '.png' ? 'image/png' : 'image/jpeg';
    const buffer = fs.readFileSync(fullPath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  try {
    if (fs.existsSync(TRAINED_JSON)) {
      const trained = JSON.parse(fs.readFileSync(TRAINED_JSON, 'utf8'));
      return NextResponse.json({ ok: true, source: 'database/trained_models.json', ...trained });
    }
  } catch {
    // Fall through
  }

  return NextResponse.json({
    ok: false,
    error: 'Trained model metadata not yet generated.',
  }, { status: 404 });
}

export async function POST() {
  try {
    const scriptPath = path.join(ROOT, 'scripts', 'train_models.py');
    const { stdout } = await execFileAsync('python', [scriptPath], {
      cwd: ROOT,
      timeout: 60000,
    });
    const trained = JSON.parse(fs.readFileSync(TRAINED_JSON, 'utf8'));
    return NextResponse.json({
      ok: true,
      retrained: true,
      stdout: stdout.trim(),
      ...trained,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Training failed' },
      { status: 500 }
    );
  }
}
