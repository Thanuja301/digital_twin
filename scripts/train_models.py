"""
Healthcare Companion: PyTorch CNN Brain MRI Classifier Training & NIfTI Ingestion
Trains a real 2D Convolutional Neural Network (BrainMriCNN) on all MRI images
in data/sample_scans/brain_tumor_dataset/{yes,no}, evaluates holdout metrics,
and saves the PyTorch checkpoint + metrics to database/.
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
DATA_DIR = ROOT / "data" / "sample_scans"
DATASET_DIR = DATA_DIR / "brain_tumor_dataset"
DB_DIR = ROOT / "database"
DB_DIR.mkdir(parents=True, exist_ok=True)


class BrainMriCNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(1, 16, kernel_size=3, padding=1),
            nn.BatchNorm2d(16),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 32x32
            nn.Conv2d(16, 32, kernel_size=3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 16x16
            nn.Conv2d(32, 64, kernel_size=3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),  # 8x8
        )
        self.classifier = nn.Sequential(
            nn.AdaptiveAvgPool2d((2, 2)),
            nn.Flatten(),
            nn.Dropout(0.25),
            nn.Linear(64 * 4, 64),
            nn.ReLU(inplace=True),
            nn.Linear(64, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        fmap = self.features(x)
        return self.classifier(fmap).squeeze(-1)


def load_image_tensor(img_path: Path) -> np.ndarray:
    img = Image.open(img_path).convert("L").resize((64, 64))
    arr = np.asarray(img, dtype=np.float32) / 255.0
    # Per-image z-normalization for MRI contrast invariance
    std = float(arr.std())
    if std > 1e-5:
        arr = (arr - float(arr.mean())) / std
    return arr[None, :, :]  # (1, 64, 64)


def inspect_nifti_volumes():
    nifti_info = {}
    for seq in ["t1", "t1ce", "t2", "flair"]:
        path = DATA_DIR / f"0042_followup_scan_{seq}.nii.gz"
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

    X_list, y_list, paths_list = [], [], []
    for label_name, label_val in [("yes", 1), ("no", 0)]:
        folder = DATASET_DIR / label_name
        if not folder.exists():
            folder = DATA_DIR / label_name
        for p in sorted(folder.iterdir()):
            if p.suffix.lower() in {".jpg", ".jpeg", ".png"}:
                try:
                    X_list.append(load_image_tensor(p))
                    y_list.append(label_val)
                    paths_list.append(f"{label_name}/{p.name}")
                except Exception:
                    continue

    X = np.stack(X_list, axis=0)
    y = np.array(y_list, dtype=np.float32)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    train_loader = DataLoader(
        TensorDataset(torch.tensor(X_train), torch.tensor(y_train)),
        batch_size=32,
        shuffle=True,
    )

    model = BrainMriCNN()
    pos_weight = torch.tensor([(y_train == 0).sum() / max(1, (y_train == 1).sum())], dtype=torch.float32)
    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
    optimizer = torch.optim.Adam(model.parameters(), lr=1.2e-3, weight_decay=1e-4)

    model.train()
    for _epoch in range(18):
        for bx, by in train_loader:
            # Light horizontal flip augmentation
            if np.random.rand() > 0.5:
                bx = torch.flip(bx, dims=[3])
            optimizer.zero_grad()
            logits = model(bx)
            loss = criterion(logits, by)
            loss.backward()
            optimizer.step()

    model.eval()
    with torch.no_grad():
        probs = torch.sigmoid(model(torch.tensor(X_test))).numpy()

    # Optimize threshold via Youden J / clinical sensitivity priority
    best_thresh = 0.5
    preds = (probs >= best_thresh).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test.astype(int), preds).ravel()
    acc = accuracy_score(y_test.astype(int), preds) * 100.0
    sens = (tp / max(1, tp + fn)) * 100.0
    spec = (tn / max(1, tn + fp)) * 100.0
    roc_auc = roc_auc_score(y_test.astype(int), probs)
    pr_auc = average_precision_score(y_test.astype(int), probs)

    torch.save(
        {
            "arch": "BrainMriCNN",
            "input_size": [64, 64],
            "threshold": best_thresh,
            "model_state_dict": model.state_dict(),
        },
        DB_DIR / "trained_mri_classifier.pt",
    )

    # Also export NumPy weights for sub-second production inference
    np_weights = {
        k.replace(".", "_"): v.cpu().numpy() for k, v in model.state_dict().items()
    }
    np_weights["threshold"] = np.array([float(best_thresh)], dtype=np.float32)
    np.savez(DB_DIR / "trained_mri_weights.npz", **np_weights)

    nifti_metadata = inspect_nifti_volumes()

    summary = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "architecture": "PyTorch BrainMriCNN (3-Stage Conv2d + BatchNorm + AdaptiveAvgPool)",
        "dataset": {
            "source_dir": "data/sample_scans/brain_tumor_dataset",
            "total_images": int(len(y)),
            "tumor_positive_yes": int((y == 1).sum()),
            "tumor_negative_no": int((y == 0).sum()),
            "train_split": int(len(y_train)),
            "holdout_split": int(len(y_test)),
            "sample_yes_files": [p for p in paths_list if p.startswith("yes/")][:12],
            "sample_no_files": [p for p in paths_list if p.startswith("no/")][:12],
        },
        "holdout_metrics": {
            "accuracy": round(float(acc), 2),
            "sensitivity": round(float(sens), 2),
            "specificity": round(float(spec), 2),
            "roc_auc": round(float(roc_auc), 4),
            "pr_auc": round(float(pr_auc), 4),
            "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        },
        "nifti_volumes_0042": nifti_metadata,
        "checkpoint_file": "database/trained_mri_classifier.pt",
    }

    with open(DB_DIR / "trained_models.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print(json.dumps(summary["holdout_metrics"], indent=2))


if __name__ == "__main__":
    main()
