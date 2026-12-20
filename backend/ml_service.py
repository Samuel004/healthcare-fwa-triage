import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
import shap

FEATURE_LABELS: Dict[str, str] = {
    "total_claims": "Total Claims",
    "unique_beneficiaries": "Unique Beneficiaries",
    "unique_attending_physicians": "Unique Attending Physicians",
    "total_reimbursed": "Total Reimbursed ($)",
    "avg_claim_reimbursed": "Avg Claim Reimbursed ($)",
    "max_claim_reimbursed": "Max Single Claim ($)",
    "std_claim_reimbursed": "Claim Amount Volatility (Std $)",
    "inpatient_claim_count": "Inpatient Claim Count",
    "inpatient_ratio": "Inpatient Claim Share",
    "avg_claim_duration": "Avg Claim Duration (Days)",
    "avg_inpatient_los": "Avg Inpatient Stay (Days)",
    "avg_diag_codes_per_claim": "Avg Diagnosis Codes / Claim",
    "avg_proc_codes_per_claim": "Avg Procedure Codes / Claim",
    "pct_claims_with_procedure": "Claims With Procedure (%)",
    "pct_same_attending_operating": "Same Attending & Operating MD (%)",
    "duplicate_claim_rate": "Same-Day Repeat Claim Rate",
    "pct_deceased_bene_claims": "Deceased Beneficiary Claim Share",
    "avg_patient_age": "Avg Patient Age (Years)",
    "avg_chronic_cond_count": "Avg Patient Chronic Conditions",
    "pct_renal_disease": "Renal Disease Patient Share",
    "claims_per_bene": "Claims per Beneficiary",
    "reimbursed_per_bene": "Reimbursed per Beneficiary ($)",
    "claims_per_attending_physician": "Claims per Attending MD",
    "deductible_to_reimbursed_ratio": "Deductible / Reimbursed Ratio",
}


def assign_risk_tier(prob: float) -> str:
    if prob >= 0.70:
        return "Critical"
    if prob >= 0.45:
        return "High"
    if prob >= 0.20:
        return "Medium"
    return "Low"


def resolve_artifacts_dir() -> Path:
    backend_dir = Path(__file__).resolve().parent
    project_root = backend_dir.parent
    candidates = [
        project_root / "ml" / "artifacts",
        backend_dir / "artifacts",
        Path("ml/artifacts"),
        Path("artifacts"),
    ]
    for candidate in candidates:
        if (candidate / "model_metadata.json").exists():
            return candidate
    raise FileNotFoundError("Could not locate ml/artifacts/model_metadata.json")


class FwaModelService:
    """Loads ML artifacts once at startup and serves triage, SHAP, and predictions."""

    def __init__(self, artifacts_dir: Optional[Path] = None) -> None:
        self.artifacts_dir = artifacts_dir or resolve_artifacts_dir()

        metadata = json.loads((self.artifacts_dir / "model_metadata.json").read_text())
        self.feature_names: List[str] = metadata["feature_names"]
        self.feature_medians: Dict[str, float] = metadata["feature_medians"]
        self.metrics: Dict[str, Any] = metadata["metrics"]

        self.xgb_raw = joblib.load(self.artifacts_dir / "xgb_raw_model.joblib")
        self.xgb_calibrated = joblib.load(self.artifacts_dir / "xgb_calibrated.joblib")
        self.iso_forest = joblib.load(self.artifacts_dir / "iso_forest.joblib")
        self.explainer = shap.TreeExplainer(self.xgb_raw)

        queue_df = pd.read_csv(self.artifacts_dir / "triage_queue.csv")
        self.queue_df = queue_df.sort_values("expected_recovery", ascending=False).reset_index(drop=True)
        self.provider_records: Dict[str, Dict[str, Any]] = {
            str(rec["Provider"]): rec for rec in self.queue_df.to_dict(orient="records")
        }

    def explain_row(self, row_df: pd.DataFrame) -> Tuple[float, List[Dict[str, Any]], List[str]]:
        raw_sv = self.explainer.shap_values(row_df)
        if isinstance(raw_sv, list):
            raw_sv = raw_sv[-1]
        sv_arr = np.asarray(raw_sv)
        if sv_arr.ndim == 3:
            sv_arr = sv_arr[:, :, -1]

        row_shap = sv_arr[0]
        base_log_odds = float(np.asarray(self.explainer.expected_value).ravel()[-1])

        row_values = row_df.iloc[0].to_dict()
        items: List[Dict[str, Any]] = []
        for idx, col in enumerate(self.feature_names):
            val = float(row_values[col])
            med = float(self.feature_medians[col])
            ratio = round(val / med, 2) if med > 0 else None
            items.append(
                {
                    "feature": col,
                    "label": FEATURE_LABELS.get(col, col),
                    "value": round(val, 4),
                    "peer_median": round(med, 4),
                    "ratio_to_median": ratio,
                    "shap_value": round(float(row_shap[idx]), 4),
                }
            )

        items.sort(key=lambda x: abs(x["shap_value"]), reverse=True)

        # Build concise human-readable red flags from top positive SHAP drivers
        positives = sorted(
            [item for item in items if item["shap_value"] > 0],
            key=lambda x: x["shap_value"],
            reverse=True,
        )[:5]

        red_flags: List[str] = []
        for item in positives:
            if item["ratio_to_median"] is not None:
                red_flags.append(
                    f"{item['label']} is {item['ratio_to_median']}x peer median (+{item['shap_value']:.2f} log-odds)"
                )
            else:
                red_flags.append(
                    f"{item['label']} is {item['value']:.4g} vs. {item['peer_median']:.4g} peer median (+{item['shap_value']:.2f} log-odds)"
                )

        return round(base_log_odds, 4), items, red_flags

    def get_provider_detail(self, provider_id: str) -> Optional[Dict[str, Any]]:
        row = self.provider_records.get(provider_id)
        if row is None:
            return None

        row_df = pd.DataFrame([{col: float(row[col]) for col in self.feature_names}])
        base_log_odds, shap_items, red_flags = self.explain_row(row_df)

        return {
            "Provider": str(row["Provider"]),
            "fraud_probability": float(row["fraud_probability"]),
            "expected_recovery": float(row["expected_recovery"]),
            "risk_tier": str(row["risk_tier"]),
            "anomaly_flag": int(row["anomaly_flag"]),
            "anomaly_score": float(row["anomaly_score"]),
            "base_log_odds": base_log_odds,
            "features": {col: float(row[col]) for col in self.feature_names},
            "peer_medians": self.feature_medians,
            "shap_values": shap_items,
            "top_red_flags": red_flags,
        }

    def predict_profile(self, overrides: Dict[str, Any], base_provider_id: Optional[str] = None) -> Dict[str, Any]:
        if base_provider_id and base_provider_id in self.provider_records:
            base_row = self.provider_records[base_provider_id]
            features = {col: float(base_row[col]) for col in self.feature_names}
        else:
            features = {col: float(self.feature_medians[col]) for col in self.feature_names}

        for col in self.feature_names:
            if overrides.get(col) is not None:
                features[col] = float(overrides[col])

        row_df = pd.DataFrame([features])[self.feature_names]
        fraud_prob = float(self.xgb_calibrated.predict_proba(row_df)[0, 1])
        expected_recovery = round(fraud_prob * features["total_reimbursed"], 2)
        anomaly_flag = int(self.iso_forest.predict(row_df)[0] == -1)
        anomaly_score = round(float(-self.iso_forest.decision_function(row_df)[0]), 4)
        base_log_odds, shap_items, red_flags = self.explain_row(row_df)

        return {
            "fraud_probability": round(fraud_prob, 4),
            "expected_recovery": expected_recovery,
            "risk_tier": assign_risk_tier(fraud_prob),
            "anomaly_flag": anomaly_flag,
            "anomaly_score": anomaly_score,
            "base_log_odds": base_log_odds,
            "features_used": features,
            "shap_values": shap_items,
            "top_red_flags": red_flags,
        }