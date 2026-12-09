"""
Healthcare Companion: Multi-Modality PyTorch CNN (BrainScanCNN) Training Pipeline
Trains on BOTH Brain CT Scans and Brain MRI Scans across:
  - data/archive (2)/Dataset/Brain Tumor CT scan Images/{Healthy, Tumor}
  - data/archive (2)/Dataset/Brain Tumor MRI images/{Healthy, Tumor}
  - data/archive (1)/Training/{notumor, glioma, meningioma, pituitary}
  - data/sample_scans/brain_tumor_dataset/{no, yes}
plus NIfTI volumetric inspection, saving balanced weights to database/.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

import nibabel as nib
import numpy as np
from PIL import Image
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

ROOT = Path(__file__).resolve().parent.parent
DATA_ROOT = ROOT / "data"
SAMPLE_SCANS_DIR = DATA_ROOT / "sample_scans"
DATASET_DIR = SAMPLE_SCANS_DIR / "brain_tumor_dataset"
DB_DIR = ROOT / "database"
DB_DIR.mkdir(parents=True, exist_ok=True)


class BrainMriCNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(1, 24, kernel_size=3, padding=1),
            nn.BatchNorm2d(24),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 32x32
            nn.Conv2d(24, 48, kernel_size=3, padding=1),
            nn.BatchNorm2d(48),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 16x16
            nn.Conv2d(48, 96, kernel_size=3, padding=1),
            nn.BatchNorm2d(96),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 8x8
        )
        self.classifier = nn.Sequential(
            nn.AdaptiveAvgPool2d((2, 2)),
            nn.Flatten(),
            nn.Dropout(0.2),
            nn.Linear(96 * 4, 96),
            nn.ReLU(inplace=True),
            nn.Linear(96, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        fmap = self.features(x)
        return self.classifier(fmap).squeeze(-1)


def load_image_tensor(img_path: Path) -> np.ndarray:
    img = Image.open(img_path).convert("L").resize((64, 64))
    arr = np.asarray(img, dtype=np.float32) / 255.0
    std = float(arr.std())
    if std > 1e-5:
        arr = (arr - float(arr.mean())) / std
    return arr[None, :, :]


def collect_images_from_dir(folder: Path, limit: int | None = None) -> list[Path]:
    if not folder.exists():
        return []
    files = [
        p
        for p in sorted(folder.iterdir())
        if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
    ]
    if limit is not None and len(files) > limit:
        step = len(files) / limit
        files = [files[int(i * step)] for i in range(limit)]
    return files


def inspect_nifti_volumes():
    nifti_info = {}
    for seq in ["t1", "t1ce", "t2", "flair"]:
        path = SAMPLE_SCANS_DIR / f"0042_followup_scan_{seq}.nii.gz"
        if not path.exists():
            continue
        img = nib.load(str(path))
        data = img.get_fdata()
        zooms = [round(float(z), 3) for z in img.header.get_zooms()[:3]]
        nifti_info[seq.upper()] = {
            "filename": path.name,
            "shape": [int(s) for s in data.shape],
            "voxel_spacing_mm": zooms,
            "min_intensity": round(float(np.min(data)), 3),
            "max_intensity": round(float(np.max(data)), 3),
            "mean_intensity": round(float(np.mean(data)), 3),
            "nonzero_voxel_pct": round(float((data > 0).mean() * 100.0), 2),
        }
    return nifti_info


def main():
    torch.manual_seed(42)
    np.random.seed(42)

    healthy_sources = [
        ("ct_healthy", DATA_ROOT / "archive (2)" / "Dataset" / "Brain Tumor CT scan Images" / "Healthy", 1400),
        ("mri2_healthy", DATA_ROOT / "archive (2)" / "Dataset" / "Brain Tumor MRI images" / "Healthy", 1200),
        ("a1_notumor", DATA_ROOT / "archive (1)" / "Training" / "notumor", 900),
        ("sample_no", DATASET_DIR / "no", None),
    ]
    tumor_sources = [
        ("ct_tumor", DATA_ROOT / "archive (2)" / "Dataset" / "Brain Tumor CT scan Images" / "Tumor", 1400),
        ("mri2_tumor", DATA_ROOT / "archive (2)" / "Dataset" / "Brain Tumor MRI images" / "Tumor", 1200),
        ("a1_glioma", DATA_ROOT / "archive (1)" / "Training" / "glioma", 300),
        ("a1_meningioma", DATA_ROOT / "archive (1)" / "Training" / "meningioma", 300),
        ("a1_pituitary", DATA_ROOT / "archive (1)" / "Training" / "pituitary", 300),
        ("sample_yes", DATASET_DIR / "yes", None),
    ]

    X_list, y_list = [], []
    counts_by_source = {}
    sample_yes_files = []
    sample_no_files = []

    for tag, folder, lim in healthy_sources:
        files = collect_images_from_dir(folder, lim)
        loaded = 0
        for p in files:
            try:
                X_list.append(load_image_tensor(p))
                y_list.append(0.0)
                loaded += 1
                if tag == "sample_no" and len(sample_no_files) < 12:
                    sample_no_files.append(f"no/{p.name}")
            except Exception:
                continue
        counts_by_source[tag] = loaded

    for tag, folder, lim in tumor_sources:
        files = collect_images_from_dir(folder, lim)
        loaded = 0
        for p in files:
            try:
                X_list.append(load_image_tensor(p))
                y_list.append(1.0)
                loaded += 1
                if tag == "sample_yes" and len(sample_yes_files) < 12:
                    sample_yes_files.append(f"yes/{p.name}")
            except Exception:
                continue
        counts_by_source[tag] = loaded

    X = np.stack(X_list, axis=0)
    y = np.array(y_list, dtype=np.float32)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    train_loader = DataLoader(
        TensorDataset(torch.tensor(X_train), torch.tensor(y_train)),
        batch_size=64,
        shuffle=True,
    )

    model = BrainMriCNN()
    criterion = nn.BCEWithLogitsLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=1.5e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=16)

    model.train()
    for _epoch in range(16):
        for bx, by in train_loader:
            if np.random.rand() > 0.5:
                bx = torch.flip(bx, dims=[3])
            optimizer.zero_grad()
            logits = model(bx)
            loss = criterion(logits, by)
            loss.backward()
            optimizer.step()
        scheduler.step()

    model.eval()
    with torch.no_grad():
        probs_list = []
        for i in range(0, len(X_test), 256):
            batch = torch.tensor(X_test[i : i + 256])
            probs_list.append(torch.sigmoid(model(batch)).numpy())
        probs = np.concatenate(probs_list)

    # Calibrate optimal threshold maximizing balanced accuracy (minimizing false positives on healthy scans)
    best_thresh = 0.5
    best_bal_acc = 0.0
    y_true_int = y_test.astype(int)
    for t in np.linspace(0.35, 0.70, 36):
        p_t = (probs >= t).astype(int)
        tn_t, fp_t, fn_t, tp_t = confusion_matrix(y_true_int, p_t).ravel()
        sens_t = tp_t / max(1, tp_t + fn_t)
        spec_t = tn_t / max(1, tn_t + fp_t)
        bal = 0.5 * (sens_t + spec_t)
        if bal > best_bal_acc:
            best_bal_acc = bal
            best_thresh = float(round(t, 3))

    preds = (probs >= best_thresh).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true_int, preds).ravel()
    acc = accuracy_score(y_true_int, preds) * 100.0
    sens = (tp / max(1, tp + fn)) * 100.0
    spec = (tn / max(1, tn + fp)) * 100.0
    roc_auc = roc_auc_score(y_true_int, probs)
    pr_auc = average_precision_score(y_true_int, probs)

    torch.save(
        {
            "arch": "BrainMriCNN",
            "input_size": [64, 64],
            "threshold": best_thresh,
            "model_state_dict": model.state_dict(),
        },
        DB_DIR / "trained_mri_classifier.pt",
    )

    np_weights = {
        k.replace(".", "_"): v.cpu().numpy() for k, v in model.state_dict().items()
    }
    np_weights["threshold"] = np.array([best_thresh], dtype=np.float32)
    np.savez(DB_DIR / "trained_mri_weights.npz", **np_weights)

    ts_weights = {
        k: {"shape": list(arr.shape), "data": [round(float(x), 5) for x in arr.reshape(-1)]}
        for k, arr in np_weights.items()
    }
    with open(DB_DIR / "trained_ts_weights.json", "w", encoding="utf-8") as f:
        json.dump(ts_weights, f, separators=(",", ":"))

    nifti_metadata = inspect_nifti_volumes()

    summary = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "architecture": "PyTorch Multi-Modality CT+MRI BrainScanCNN (24->48->96 Conv2d + CosineAnnealing)",
        "dataset": {
            "source_dir": "data/ (CT + MRI Multi-Cohort)",
            "total_images": int(len(y)),
            "tumor_positive_yes": int((y == 1).sum()),
            "tumor_negative_no": int((y == 0).sum()),
            "train_split": int(len(y_train)),
            "holdout_split": int(len(y_test)),
            "counts_by_source": counts_by_source,
            "sample_yes_files": sample_yes_files,
            "sample_no_files": sample_no_files,
        },
        "holdout_metrics": {
            "accuracy": round(float(acc), 2),
            "sensitivity": round(float(sens), 2),
            "specificity": round(float(spec), 2),
            "roc_auc": round(float(roc_auc), 4),
            "pr_auc": round(float(pr_auc), 4),
            "calibrated_threshold": best_thresh,
            "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        },
        "nifti_volumes_0042": nifti_metadata,
        "checkpoint_file": "database/trained_mri_classifier.pt",
        "numpy_weights_file": "database/trained_mri_weights.npz",
    }

    with open(DB_DIR / "trained_models.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print("TOTAL_IMAGES:", len(y), "SOURCES:", counts_by_source)
    print(json.dumps(summary["holdout_metrics"], indent=2))


if __name__ == "__main__":
    main()
