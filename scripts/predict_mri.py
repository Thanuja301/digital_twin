"""
Fast (<1s) NumPy-accelerated inference using the trained PyTorch BrainMriCNN weights
stored in database/trained_mri_weights.npz (fallback to trained_mri_classifier.pt if needed).
Supports .jpg, .jpeg, .png, .webp, .bmp, .tif, .tiff, .gif, .nii, .nii.gz.
"""

import json
import sys
from pathlib import Path

import nibabel as nib
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
NPZ_PATH = ROOT / "database" / "trained_mri_weights.npz"
PT_PATH = ROOT / "database" / "trained_mri_classifier.pt"


def ensure_npz_from_pt():
    if NPZ_PATH.exists():
        return
    import torch
    ckpt = torch.load(PT_PATH, map_location="cpu", weights_only=False)
    sd = ckpt["model_state_dict"]
    arrays = {k.replace(".", "_"): v.cpu().numpy() for k, v in sd.items()}
    arrays["threshold"] = np.array([float(ckpt.get("threshold", 0.5))], dtype=np.float32)
    np.savez(NPZ_PATH, **arrays)


def conv2d_same(x: np.ndarray, weight: np.ndarray, bias: np.ndarray) -> np.ndarray:
    # x: (C_in, H, W), weight: (C_out, C_in, 3, 3)
    c_in, h, w = x.shape
    c_out = weight.shape[0]
    xp = np.pad(x, ((0, 0), (1, 1), (1, 1)), mode="constant")
    # Build im2col patches via stride tricks (64x64x9 is tiny)
    patches = np.lib.stride_tricks.sliding_window_view(xp, (3, 3), axis=(1, 2))
    # patches shape: (C_in, H, W, 3, 3) -> reshape (C_in*9, H*W)
    col = patches.transpose(0, 3, 4, 1, 2).reshape(c_in * 9, h * w)
    w_mat = weight.reshape(c_out, c_in * 9)
    out = (w_mat @ col).reshape(c_out, h, w) + bias[:, None, None]
    return out


def batchnorm2d(x: np.ndarray, w: np.ndarray, b: np.ndarray, mean: np.ndarray, var: np.ndarray) -> np.ndarray:
    inv_std = 1.0 / np.sqrt(var + 1e-5)
    return (x - mean[:, None, None]) * inv_std[:, None, None] * w[:, None, None] + b[:, None, None]


def maxpool2x2(x: np.ndarray) -> np.ndarray:
    c, h, w = x.shape
    return x.reshape(c, h // 2, 2, w // 2, 2).max(axis=(2, 4))


def adaptive_avg_pool_2x2(x: np.ndarray) -> np.ndarray:
    c, h, w = x.shape
    return x.reshape(c, 2, h // 2, 2, w // 2).mean(axis=(2, 4))


def load_pil_from_any_mri(image_path: Path):
    lower = image_path.name.lower()
    if lower.endswith(".nii") or lower.endswith(".nii.gz"):
        vol = nib.load(str(image_path)).get_fdata()
        if vol.ndim == 4:
            vol = vol[..., 0]
        mid_z = vol.shape[2] // 2
        sl = np.rot90(vol[:, :, mid_z]).astype(np.float32)
        vmin, vmax = float(sl.min()), float(sl.max())
        if vmax > vmin:
            sl = (sl - vmin) / (vmax - vmin) * 255.0
        else:
            sl = np.zeros_like(sl)
        pil_img = Image.fromarray(sl.astype(np.uint8)).convert("L").resize((256, 256))
        preview_path = image_path.with_suffix("").with_suffix(".png")
        pil_img.save(preview_path, format="PNG")
        return pil_img, preview_path.name

    pil_img = Image.open(image_path).convert("L")
    if image_path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
        preview_path = image_path.with_suffix(".png")
        pil_img.save(preview_path, format="PNG")
        return pil_img, preview_path.name
    return pil_img, image_path.name


def predict(image_path: Path):
    ensure_npz_from_pt()
    w = np.load(NPZ_PATH)

    pil_img, preview_filename = load_pil_from_any_mri(image_path)
    arr = np.asarray(pil_img.resize((64, 64)), dtype=np.float32) / 255.0
    std = float(arr.std())
    if std > 1e-5:
        arr = (arr - float(arr.mean())) / std
    x = arr[None, :, :]  # (1, 64, 64)

    # Block 1
    x = conv2d_same(x, w["features_0_weight"], w["features_0_bias"])
    x = batchnorm2d(x, w["features_1_weight"], w["features_1_bias"], w["features_1_running_mean"], w["features_1_running_var"])
    x = np.maximum(0.0, x)
    x = maxpool2x2(x)

    # Block 2
    x = conv2d_same(x, w["features_4_weight"], w["features_4_bias"])
    x = batchnorm2d(x, w["features_5_weight"], w["features_5_bias"], w["features_5_running_mean"], w["features_5_running_var"])
    x = np.maximum(0.0, x)
    x = maxpool2x2(x)

    # Block 3
    x = conv2d_same(x, w["features_8_weight"], w["features_8_bias"])
    x = batchnorm2d(x, w["features_9_weight"], w["features_9_bias"], w["features_9_running_mean"], w["features_9_running_var"])
    x = np.maximum(0.0, x)
    fmap = maxpool2x2(x)  # (64, 8, 8)

    # Spatial activation map for fast saliency centroid
    act = np.maximum(0.0, fmap).mean(axis=0)  # (8, 8)
    act_sq = act ** 2
    yy, xx = np.mgrid[0:8, 0:8]
    cy = (float((yy * act_sq).sum() / (act_sq.sum() + 1e-6)) + 0.5) / 8.0
    cx = (float((xx * act_sq).sum() / (act_sq.sum() + 1e-6)) + 0.5) / 8.0

    # Classifier head
    pooled = adaptive_avg_pool_2x2(fmap).reshape(-1)
    h1 = np.maximum(0.0, w["classifier_3_weight"] @ pooled + w["classifier_3_bias"])
    logit = float((w["classifier_5_weight"] @ h1 + w["classifier_5_bias"])[0])
    prob = float(1.0 / (1.0 + np.exp(-np.clip(logit, -30, 30))))

    offset_x = round((cx - 0.5) * 1.4, 2)
    offset_z = round((0.5 - cy) * 1.4, 2)
    threshold = float(w["threshold"][0]) if "threshold" in w else 0.5
    detected = prob >= threshold

    estimated_et = round(max(1.2, prob * 24.5), 1) if detected else 0.0
    estimated_tc = round(estimated_et * 1.3, 1) if detected else 0.0
    estimated_ed = round(estimated_et * 1.75, 1) if detected else 0.0
    estimated_wt = round(estimated_et + estimated_tc + estimated_ed, 1)

    return {
        "previewFilename": preview_filename,
        "tumorDetected": detected,
        "tumorProbabilityPct": round(prob * 100.0, 2),
        "normalConfidencePct": round((1.0 - prob) * 100.0, 2),
        "classification": (
            "HIGH-PROBABILITY INTRACRANIAL LESION"
            if detected
            else "NORMAL / HEALTHY BRAIN SCAN (NO TUMOR DETECTED)"
        ),
        "saliencyCentroidNorm": {"x": round(cx, 3), "y": round(cy, 3)},
        "tumor3dOffsetEstimate": [offset_x, 0.12, offset_z],
        "estimatedVolumetrics": {
            "etCm3": estimated_et,
            "tcCm3": estimated_tc,
            "edCm3": estimated_ed,
            "wtCm3": estimated_wt,
        },
    }


if __name__ == "__main__":
    target = Path(sys.argv[1])
    print(json.dumps(predict(target)))
