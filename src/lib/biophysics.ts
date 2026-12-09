import { PdeParameters } from '@/types/clinical';

export interface PdeTrajectoryPoint {
  day: number;
  standardTmzVol: number;
  doseDenseTmzVol: number;
  treatmentHoldVol: number;
  lomustineVol: number;
  standardTmzKps: number;
  doseDenseTmzKps: number;
  treatmentHoldKps: number;
  lomustineKps: number;
}

/**
 * Solves a calibrated 0D/1D radial reduction of the Fisher-Kolmogorov reaction-diffusion PDE:
 *   dc/dt = div(D grad c) + rho * c * (1 - c) - k_kill * c
 * across horizons [0, 30, 60, 120, 150, 180] days for counterfactual regimens.
 */
export function simulateFisherKolmogorov(
  initialVolumeCm3: number,
  initialKps: number,
  mgmtMethylationPct: number,
  params: PdeParameters
): PdeTrajectoryPoint[] {
  const horizons = [0, 30, 60, 120, 150, 180];
  const carryingCapacity = 160; // cm^3 anatomical cranial limit
  const mgmtSensitizer = 0.65 + (mgmtMethylationPct / 100) * 0.7;

  const evolve = (
    days: number,
    killMultiplier: number,
    kpsToxicityPenalty: number
  ): { vol: number; kps: number } => {
    const steps = days;
    let vol = initialVolumeCm3;
    const dt = 1.0; // 1-day Euler integration step
    const invasionTerm = params.diffusivityD * 0.85; // radial boundary expansion rate
    const effKill = params.killRateK * killMultiplier * mgmtSensitizer;

    for (let d = 0; d < steps; d++) {
      const c = Math.min(0.99, Math.max(0.01, vol / carryingCapacity));
      const growth = (params.proliferationRho + invasionTerm) * c * (1 - c);
      const decay = effKill * c;
      const dVol = (growth - decay) * carryingCapacity * dt;
      vol = Math.max(2.0, Math.min(carryingCapacity, vol + dVol));
    }

    const volDelta = vol - initialVolumeCm3;
    const burdenPenalty = volDelta * 0.28;
    const rawKps = initialKps - burdenPenalty - (days / 180) * kpsToxicityPenalty;
    const boundedKps = Math.max(20, Math.min(100, Math.round(rawKps)));

    return {
      vol: Math.round(vol * 10) / 10,
      kps: boundedKps,
    };
  };

  return horizons.map((day) => {
    const std = evolve(day, 1.0, 2);
    const dd = evolve(day, 1.32, 6);
    const hold = evolve(day, 0.08, 0);
    const lom = evolve(day, 1.48, 8);

    return {
      day,
      standardTmzVol: std.vol,
      doseDenseTmzVol: dd.vol,
      treatmentHoldVol: hold.vol,
      lomustineVol: lom.vol,
      standardTmzKps: std.kps,
      doseDenseTmzKps: dd.kps,
      treatmentHoldKps: hold.kps,
      lomustineKps: lom.kps,
    };
  });
}
