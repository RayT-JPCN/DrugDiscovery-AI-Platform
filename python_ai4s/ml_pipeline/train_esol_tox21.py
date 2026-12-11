"""
DeepChem MoleculeNet Scaffold-Split Training Pipeline (ESOL & Tox21).

Enforces Bemis-Murcko scaffold splitting to prevent chemical series leakage,
computes ensemble prediction uncertainty, and evaluates Applicability Domain
using nearest-neighbor Morgan Tanimoto similarity.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Dict, Any

import deepchem as dc
import numpy as np
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import mean_squared_error, roc_auc_score


def compute_ad_coverage(train_x: np.ndarray, test_x: np.ndarray, threshold: float = 0.45) -> Dict[str, float]:
    """Compute binary Tanimoto nearest-neighbor applicability domain coverage."""
    train_bin = (train_x > 0).astype(np.float32)
    test_bin = (test_x > 0).astype(np.float32)
    train_norm = train_bin.sum(axis=1)
    test_norm = test_bin.sum(axis=1)

    max_sims = []
    for i in range(len(test_bin)):
        inter = train_bin @ test_bin[i]
        union = train_norm + test_norm[i] - inter
        sims = np.divide(inter, np.maximum(union, 1e-8))
        max_sims.append(float(np.max(sims)))

    arr = np.array(max_sims)
    return {
        "mean_max_tanimoto": round(float(arr.mean()), 4),
        "in_domain_fraction": round(float((arr >= threshold).mean()), 4),
    }


def train_esol(output_dir: Path) -> Dict[str, Any]:
    tasks, datasets, _ = dc.molnet.load_delaney(
        featurizer="ECFP",
        splitter="scaffold",
    )
    train_ds, valid_ds, test_ds = datasets

    model = RandomForestRegressor(
        n_estimators=200,
        max_features="sqrt",
        random_state=42,
        n_jobs=-1,
    )
    model.fit(train_ds.X, train_ds.y.ravel())

    # Ensemble tree variance yields epistemic uncertainty per candidate
    tree_preds = np.stack([est.predict(test_ds.X) for est in model.estimators_], axis=0)
    mean_pred = tree_preds.mean(axis=0)
    std_pred = tree_preds.std(axis=0)

    rmse = float(np.sqrt(mean_squared_error(test_ds.y.ravel(), mean_pred)))
    ad_stats = compute_ad_coverage(train_ds.X, test_ds.X)

    metrics = {
        "dataset": "MoleculeNet ESOL (Delaney)",
        "tasks": list(tasks),
        "splitter": "Bemis-Murcko ScaffoldSplitter",
        "model": "RandomForestRegressor(n_estimators=200, ECFP4)",
        "test_rmse_logS": round(rmse, 4),
        "mean_epistemic_std": round(float(std_pred.mean()), 4),
        "applicability_domain": ad_stats,
    }
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "esol_metrics.json").write_text(json.dumps(metrics, indent=2))
    return metrics


def train_tox21(output_dir: Path) -> Dict[str, Any]:
    tasks, datasets, _ = dc.molnet.load_tox21(
        featurizer="ECFP",
        splitter="scaffold",
    )
    train_ds, _, test_ds = datasets

    aucs = {}
    for idx, task_name in enumerate(tasks):
        train_mask = train_ds.w[:, idx] > 0
        test_mask = test_ds.w[:, idx] > 0
        y_train = train_ds.y[train_mask, idx]
        y_test = test_ds.y[test_mask, idx]
        if len(np.unique(y_train)) < 2 or len(np.unique(y_test)) < 2:
            continue

        clf = RandomForestClassifier(
            n_estimators=150,
            class_weight="balanced",
            random_state=42,
            n_jobs=-1,
        )
        clf.fit(train_ds.X[train_mask], y_train)
        prob = clf.predict_proba(test_ds.X[test_mask])[:, 1]
        aucs[task_name] = round(float(roc_auc_score(y_test, prob)), 4)

    metrics = {
        "dataset": "MoleculeNet Tox21 (12 pathways)",
        "splitter": "Bemis-Murcko ScaffoldSplitter",
        "model": "Balanced RandomForestClassifier (ECFP4)",
        "mean_roc_auc": round(float(np.mean(list(aucs.values()))), 4) if aucs else 0.0,
        "per_pathway_auc": aucs,
    }
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "tox21_metrics.json").write_text(json.dumps(metrics, indent=2))
    return metrics


def main():
    parser = argparse.ArgumentParser(description="Train scaffold-split ESOL / Tox21 models.")
    parser.add_argument("--dataset", choices=["esol", "tox21", "all"], default="esol")
    parser.add_argument("--output-dir", type=Path, default=Path("artifacts"))
    args = parser.parse_args()

    if args.dataset in ("esol", "all"):
        print(json.dumps(train_esol(args.output_dir), indent=2))
    if args.dataset in ("tox21", "all"):
        print(json.dumps(train_tox21(args.output_dir), indent=2))


if __name__ == "__main__":
    main()
