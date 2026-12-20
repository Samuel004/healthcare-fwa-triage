import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

try:
    from backend.ml_service import FwaModelService
    from backend.schemas import (
        PredictRequest,
        PredictResponse,
        ProviderDetailResponse,
        ProviderListResponse,
    )
except ImportError:
    from ml_service import FwaModelService  # type: ignore[import-not-found]
    from schemas import (  # type: ignore[import-not-found]
        PredictRequest,
        PredictResponse,
        ProviderDetailResponse,
        ProviderListResponse,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load models, TreeExplainer, and triage queue once at server startup
    app.state.service = FwaModelService()
    yield


app = FastAPI(
    title="Healthcare Claims FWA Triage API",
    version="1.0.0",
    lifespan=lifespan,
)

# Allow React dev server + optional production frontend URL from env
default_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
extra_origins = [
    o.strip().rstrip("/") for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=default_origins + extra_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_service(request: Request) -> FwaModelService:
    return request.app.state.service


@app.get("/")
def root():
    return {
        "service": "Healthcare Claims FWA Triage API",
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/providers", response_model=ProviderListResponse)
def list_providers(
    request: Request,
    risk_tier: Optional[str] = Query(default=None, description="Critical, High, Medium, or Low"),
    search: Optional[str] = Query(default=None, description="Filter by Provider ID substring"),
    anomaly_only: bool = Query(default=False, description="Only return Isolation Forest anomalies"),
    limit: int = Query(default=100, ge=1, le=5410),
    offset: int = Query(default=0, ge=0),
):
    service = get_service(request)
    df = service.queue_df

    # Global KPIs for the dashboard header (Critical + High risk providers)
    flagged_mask = df["risk_tier"].isin(["Critical", "High"])
    flagged_count = int(flagged_mask.sum())
    total_exposure = round(float(df.loc[flagged_mask, "expected_recovery"].sum()), 2)

    filtered = df
    if risk_tier:
        filtered = filtered[filtered["risk_tier"].str.lower() == risk_tier.strip().lower()]
    if search:
        filtered = filtered[filtered["Provider"].str.contains(search.strip(), case=False, na=False)]
    if anomaly_only:
        filtered = filtered[filtered["anomaly_flag"] == 1]

    page = filtered.iloc[offset : offset + limit].copy()
    cols = [
        "Provider",
        "fraud_probability",
        "expected_recovery",
        "total_reimbursed",
        "total_claims",
        "unique_beneficiaries",
        "inpatient_ratio",
        "risk_tier",
        "anomaly_flag",
        "anomaly_score",
    ]
    page = page[cols]
    for int_col in ["total_claims", "unique_beneficiaries", "anomaly_flag"]:
        page[int_col] = page[int_col].astype(int)

    return {
        "total": int(len(filtered)),
        "flagged_count": flagged_count,
        "total_exposure": total_exposure,
        "providers": page.to_dict(orient="records"),
    }


@app.get("/providers/{provider_id}", response_model=ProviderDetailResponse)
def get_provider(provider_id: str, request: Request):
    service = get_service(request)
    detail = service.get_provider_detail(provider_id.strip().upper())
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Provider '{provider_id}' not found")
    return detail


@app.post("/predict", response_model=PredictResponse)
def predict_provider(payload: PredictRequest, request: Request):
    service = get_service(request)
    if payload.base_provider_id:
        pid = payload.base_provider_id.strip().upper()
        if pid not in service.provider_records:
            raise HTTPException(status_code=404, detail=f"Base provider '{pid}' not found")
        base_id = pid
    else:
        base_id = None

    overrides = payload.model_dump(exclude={"base_provider_id"}, exclude_none=True)
    return service.predict_profile(overrides=overrides, base_provider_id=base_id)


@app.get("/metrics")
def get_metrics(request: Request):
    service = get_service(request)
    return {
        "metrics": service.metrics,
        "feature_names": service.feature_names,
        "feature_medians": service.feature_medians,
    }