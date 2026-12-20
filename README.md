# Healthcare Claims Fraud, Waste & Abuse (FWA) Triage System

A full-stack machine learning triage platform built for Special Investigations Units (SIU) to prioritize healthcare provider audits by **Expected Financial Recovery** (`Fraud Probability × Total Billed`) and explain every flag with **SHAP quantitative evidence**.

- **Live Dashboard (Vercel):** https://healthcare-fwa-triage.vercel.app
- **Live API & Swagger Docs (Render):** https://healthcare-fwa-triage.onrender.com/docs  
  

---

## Architecture

```mermaid
flowchart LR
    Raw["4 Medicare CSVs (558k+ Claims, 138k Beneficiaries)"] --> FE["Relational Feature Pipeline (24 Provider Features)"]
    FE --> Split["Stratified 80/20 Split (5,410 Providers, 9.35% Fraud)"]
    Split --> XGB["Tuned XGBoost + Sigmoid Calibration"]
    Split --> ISO["RobustScaler + Isolation Forest"]
    XGB --> Queue["Out-of-Fold Triage Queue (Ranked by Expected Recovery)"]
    ISO --> Queue
    XGB --> SHAP["SHAP TreeExplainer"]
    Queue --> API["FastAPI REST API (Docker on Render)"]
    SHAP --> API
    API --> UI["React + Tailwind + Recharts Dashboard (Vercel)"]
```

---

## Key Features

- **Relational Provider-Level Aggregation:** Collapses `40,474` inpatient admissions, `517,737` outpatient claims, and `138,556` beneficiary records into `5,410` provider profiles across 24 leakage-free behavioral, coding, physician, and patient-complexity features.
- **Dual-Layer Detection Engine:**
  - **Supervised (Calibrated XGBoost):** Predicts calibrated fraud probabilities (`0–100%`) using `CalibratedClassifierCV` (Platt scaling) so `Expected Financial Recovery` dollar estimates stay financially accurate.
  - **Unsupervised (Isolation Forest):** Trained with `RobustScaler` to flag novel structural outliers (`anomaly_flag = 1`) that don't match historical fraud labels.
- **SHAP Audit Explainer (`TreeExplainer`):** Computes per-provider log-odds attributions and generates top quantitative red flags against dataset peer medians (e.g., `PRV52019`: `Total Reimbursed is 302.75x peer median`).
- **SIU Investigator Dashboard:**
  - **KPI Strip & Priority Queue:** Tracks `383` Critical/High flagged providers representing `$224.5M` in expected exposure, with instant search, risk-tier pills, anomaly filtering, and column sorting.
  - **Provider Drill-Down Drawer:** Diverging SHAP bar chart + Peer Median multiplier chart.
  - **Live Audit Simulator:** Debounced "What-If" sliders wired to `POST /predict` to test how billing changes shift risk and SHAP drivers in real time.

---

## Model Evaluation (Held-Out Stratified 20% Test + 5-Fold CV)

| Model | 5-Fold CV PR-AUC | Test PR-AUC | Test ROC-AUC | Precision @ 0.50 | Recall @ 0.50 | Brier Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Logistic Regression Baseline (`StandardScaler`, `balanced`) | 0.6739 | 0.7593 | 0.9608 | 40.4% | 90.1% | — |
| **Tuned + Calibrated XGBoost** (`max_depth=4`, `sigmoid` cal.) | **0.6915** | 0.7445 | **0.9640** | **78.4%** | 57.4% | **0.0423** *(down from 0.0628)* |

* **Isolation Forest:** Flagged `69 / 1,082` (`6.38%`) held-out test providers as unsupervised billing anomalies (`contamination=0.05`).
* **Precision Gain for SIU:** Calibrated XGBoost nearly **doubled Precision@0.50** (`40.4% → 78.4%`), cutting false-positive audit noise for investigators.

---

## Engineering Decision Log

1. **Provider-Level Relational Aggregation vs. Claim-Level Scoring:**
   Fraud schemes (upcoding, patient churning, duplicate split billing) emerge across a provider's aggregate billing distribution rather than on an isolated `$300` claim, and ground-truth labels exist only at the `Provider` level.
2. **PR-AUC & Brier Score vs. Accuracy:**
   Only `9.35%` (`506 / 5,410`) of providers are labeled fraudulent—predicting "Not Fraud" yields `90.65%` accuracy while catching zero fraud. `PR-AUC` evaluates ranking strictly on the minority fraud class, while `Brier Score` verifies probability calibration for dollar-weighted triage.
3. **Size-Normalized Ratios (Solving the Hospital Size Trap):**
   Raw sums punish large legitimate hospitals while hiding small clinics. Features like `claims_per_bene`, `reimbursed_per_bene`, `claims_per_attending_physician`, and `inpatient_ratio` put clinics and regional hospitals on comparable behavioral footing.
4. **Separate Raw `XGBClassifier` + `CalibratedClassifierCV`:**
   `scale_pos_weight=9.69` improves minority-class tree splits in CV but pushes raw probabilities upward. Keeping `xgb_calibrated` for `Expected Recovery = Prob × Total Billed` while exposing `xgb_raw_model` to `shap.TreeExplainer` gives both accurate dollar estimates and exact millisecond SHAP values.
5. **Out-of-Fold Triage Scoring (`cross_val_predict`):**
   Training-split providers in `triage_queue.csv` are scored via 5-fold out-of-fold predictions rather than in-sample predictions so training rows don't crowd the top of the queue.

---

## API Endpoints (`backend/`)

- `GET /health` — Service health check
- `GET /providers` — Paginated, filterable triage queue ranked by `expected_recovery`
- `GET /providers/{provider_id}` — Provider metrics, peer medians, live SHAP values & top red flags
- `POST /predict` — Live calibrated risk + SHAP simulation from custom/partial overrides (`base_provider_id` supported)
- `GET /metrics` — Baseline vs. XGBoost evaluation metrics and dataset medians

---

## Run Locally

### Option 1: Docker Compose (Recommended)
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend Swagger UI: `http://localhost:8000/docs`

### Option 2: Manual Dev Setup
```bash
# Backend
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000

# Frontend
cd frontend
npm install
npm run dev
```