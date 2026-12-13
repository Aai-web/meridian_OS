# Meridian OS

Institutional education and career telemetry platform unifying 8-semester CGPA outcome forecasting, conformal prediction bounds, cohort anomaly detection, hybrid ATS resume auditing with cosine career vector matching, dependency-aware study plans, mock interviews, and admission eligibility planning.

---

## Architecture

```mermaid
flowchart TD
    subgraph UI["Frontend — Next.js App Router (Tailwind + Recharts)"]
        L["Landing & Mini-Simulator (/)"]
        D["Overview Digital Twin & PDF Export (/dashboard)"]
        P["Score Predictor, Optimizer & 7-Model Benchmarks (/performance)"]
        S["Cohort & Risk Alerts (/students)"]
        R["Resume ATS & Bullet Diff (/resume)"]
        M["4-Week Study Plan (/roadmap)"]
        I["Mock Interview Lab (/interview)"]
        A["Admission Planner (/admissions)"]
        C["Profile & Custom Rules (/settings)"]
    end

    subgraph API["Backend — Python FastAPI (/backend)"]
        EP0["GET /health & /docs OpenAPI"]
        EP1["/api/predict, /api/optimize & /api/model-metrics"]
        EP2["/api/students"]
        EP3["/api/resume/analyze & /api/roadmap/*"]
        EP4["/api/interview/* & /api/admissions/*"]
        EP5["/api/auth/* & /api/user/*"]
    end

    subgraph ML["ML & NLP Layer (/ml)"]
        SE["4-Model Stacking (XGB + LGBM + CatBoost + MLP -> RidgeCV)"]
        CP["95% Conformal Interval Calibration (q95 = 1.8088)"]
        IF["IsolationForest Drift Detector"]
        NLP["pdfplumber + TF-IDF Cosine Career Vectors + Gemini"]
    end

    subgraph DB["Persistence — PostgreSQL / SQLAlchemy"]
        PG["Users, Profiles, Rules, Students, Predictions, Roadmaps"]
    end

    UI --> API
    EP0 --> SE
    EP1 --> SE
    EP1 --> CP
    EP2 --> IF
    EP3 --> NLP
    EP4 --> NLP
    API --> DB
```

---

## ML Benchmarks (`ml/train_model.py`)

Trained on 6,000 student records (`ml/student_dataset.csv`) using a 0–10 CGPA scale and 10 features (7 core + `study_efficiency`, `academic_momentum`, `consistency_index`) across an 80/20 holdout split and 5-Fold Cross-Validation:

| Model | Test R² | Adj R² | 5-Fold CV R² | MAE | RMSE | MAPE |
|---|---:|---:|---:|---:|---:|---:|
| Ridge Linear Baseline | 0.9912 | 0.9911 | 0.9908 | 0.8126 | 1.0139 | 1.09% |
| Random Forest Regressor | 0.9910 | 0.9909 | 0.9901 | 0.8018 | 1.0255 | 1.09% |
| LightGBM Regressor | 0.9924 | 0.9923 | 0.9910 | 0.7509 | 0.9455 | 1.01% |
| CatBoost Regressor | 0.9931 | 0.9930 | 0.9922 | 0.7207 | 0.9000 | 0.96% |
| XGBoost Regressor | 0.9924 | 0.9923 | 0.9915 | 0.7461 | 0.9447 | 1.00% |
| Neural Net (`MLPRegressor`) | 0.9932 | 0.9932 | 0.9913 | 0.7134 | 0.8909 | 0.95% |
| **Stacking Ensemble (`XGB + LGBM + CatBoost + MLP -> RidgeCV`)** | **0.9936** | **0.9935** | **0.9928** | **0.6951** | **0.8682** | **0.93%** |

- Out-of-fold 95% conformal quantile: `conformal_q95 = 1.8088` (`lower_95` / `upper_95`).

---

## Repository Structure

```text
meridian-os/
├── frontend/                   # Next.js 15 App Router, TypeScript, Tailwind CSS, Recharts
│   ├── src/app/                # /, /login, /register, /settings, /dashboard, /performance, /students, /resume, /roadmap, /interview, /admissions
│   ├── src/components/         # WorkspaceShell, TelemetryTopbar, CommandPalette (Ctrl+K), Module Views
│   └── .env.example
├── backend/                    # FastAPI + SQLAlchemy ORM (PostgreSQL with local SQLite fallback)
│   ├── app/db/                 # models.py, database.py, seed.py
│   ├── app/services/           # ml_engine.py, auth_service.py, resume_analyzer.py, roadmap_generator.py, interview_engine.py, admissions_engine.py
│   ├── tests/
│   │   ├── test_api.py         # End-to-end integration tests
│   │   └── test_endpoints.py   # Endpoint, conformal bound & cosine vector pytest suite
│   ├── requirements.txt
│   └── .env.example
├── ml/                         # Training pipeline & serialized artifacts
│   ├── features.py             # AcademicFeatureEngineer transformer
│   ├── train_model.py          # 7-model benchmark + conformal calibration + IsolationForest
│   ├── student_dataset.csv     # 6,000-row structured academic dataset
│   ├── student_model.pkl       # Trained 4-model Stacking Regressor
│   ├── anomaly_model.pkl       # Trained IsolationForest detector
│   └── model_metrics.json      # Exported R², Adj R², MAE, RMSE, MAPE, residual quantiles
├── .env.example
├── package.json
└── .gitignore
```

---

## Local Setup

### 1. Environment Variables

```powershell
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env.local
```

- `DATABASE_URL`: PostgreSQL URL (`postgresql+psycopg2://...`). Defaults to local SQLite (`backend/meridian_os.db`) when unset.
- `GEMINI_API_KEY`: Optional Google Gemini API key (`gemini-4-hydrogen` via `google-genai`). Deterministic fallbacks handle resume rewrites, roadmaps, interviews, and admissions when unset.

### 2. Retrain ML Artifacts (Optional)

```powershell
python ml/train_model.py
```

### 3. Start Backend (`http://127.0.0.1:8000`)

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open Swagger API Docs at `http://127.0.0.1:8000/docs` and system telemetry at `http://127.0.0.1:8000/health`.

### 4. Start Frontend (`http://localhost:3000`)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` (or `/login` for the 1-click Demo Judge session). Press `Ctrl+K` anywhere to open the Command Palette, or click `?` in the topbar for the Quick Guide.

---

## Tests & Build Verification

```powershell
# Backend pytest suite (test_api.py + test_endpoints.py)
cd backend
pytest -v

# Frontend typecheck, lint & production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```
