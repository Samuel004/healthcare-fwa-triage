from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ShapFeatureItem(BaseModel):
    feature: str
    label: str
    value: float
    peer_median: float
    ratio_to_median: Optional[float] = None
    shap_value: float


class ProviderSummary(BaseModel):
    Provider: str
    fraud_probability: float
    expected_recovery: float
    total_reimbursed: float
    total_claims: int
    unique_beneficiaries: int
    inpatient_ratio: float
    risk_tier: str
    anomaly_flag: int
    anomaly_score: float


class ProviderListResponse(BaseModel):
    total: int
    flagged_count: int
    total_exposure: float
    providers: List[ProviderSummary]


class ProviderDetailResponse(BaseModel):
    Provider: str
    fraud_probability: float
    expected_recovery: float
    risk_tier: str
    anomaly_flag: int
    anomaly_score: float
    base_log_odds: float
    features: Dict[str, float]
    peer_medians: Dict[str, float]
    shap_values: List[ShapFeatureItem]
    top_red_flags: List[str]


class PredictRequest(BaseModel):
    base_provider_id: Optional[str] = Field(
        default=None,
        description="Optional existing Provider ID whose metrics serve as starting defaults.",
    )
    total_claims: Optional[float] = Field(default=None, ge=1)
    unique_beneficiaries: Optional[float] = Field(default=None, ge=1)
    unique_attending_physicians: Optional[float] = Field(default=None, ge=1)
    total_reimbursed: Optional[float] = Field(default=None, ge=0)
    avg_claim_reimbursed: Optional[float] = Field(default=None, ge=0)
    max_claim_reimbursed: Optional[float] = Field(default=None, ge=0)
    std_claim_reimbursed: Optional[float] = Field(default=None, ge=0)
    inpatient_claim_count: Optional[float] = Field(default=None, ge=0)
    inpatient_ratio: Optional[float] = Field(default=None, ge=0, le=1)
    avg_claim_duration: Optional[float] = Field(default=None, ge=0)
    avg_inpatient_los: Optional[float] = Field(default=None, ge=0)
    avg_diag_codes_per_claim: Optional[float] = Field(default=None, ge=0)
    avg_proc_codes_per_claim: Optional[float] = Field(default=None, ge=0)
    pct_claims_with_procedure: Optional[float] = Field(default=None, ge=0, le=1)
    pct_same_attending_operating: Optional[float] = Field(default=None, ge=0, le=1)
    duplicate_claim_rate: Optional[float] = Field(default=None, ge=0, le=1)
    pct_deceased_bene_claims: Optional[float] = Field(default=None, ge=0, le=1)
    avg_patient_age: Optional[float] = Field(default=None, ge=0, le=120)
    avg_chronic_cond_count: Optional[float] = Field(default=None, ge=0, le=11)
    pct_renal_disease: Optional[float] = Field(default=None, ge=0, le=1)
    claims_per_bene: Optional[float] = Field(default=None, ge=0)
    reimbursed_per_bene: Optional[float] = Field(default=None, ge=0)
    claims_per_attending_physician: Optional[float] = Field(default=None, ge=0)
    deductible_to_reimbursed_ratio: Optional[float] = Field(default=None, ge=0)


class PredictResponse(BaseModel):
    fraud_probability: float
    expected_recovery: float
    risk_tier: str
    anomaly_flag: int
    anomaly_score: float
    base_log_odds: float
    features_used: Dict[str, float]
    shap_values: List[ShapFeatureItem]
    top_red_flags: List[str]