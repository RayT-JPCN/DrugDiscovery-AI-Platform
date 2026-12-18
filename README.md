# DrugDiscovery AI Platform (`v1.24.0`) — 旺财工作室 / 旺財スタジオ / Wangcai Studio

A full-stack **AI for Science (AI4S)** computational drug discovery workspace uniting **Target-Mechanism (MoA) Translational Scoring & GCK Glucose-Dependence Allosteric Kinetics Lab (`S0.5 / Hill nH / 3–5 mM Hypoglycemia Gate / 100% Clinical Outcome Concordance`)**, **Virtual Patient Cohort Clinical Efficacy Simulator (RECIST 1.1 / ΔHbA1c / Antiviral Waterfall + KM Survival vs SoC)**, **Global Market Access, Net Pricing & 10-Year Peak Sales / LoE Patent-Cliff Model (`US / EU5 / China NRDL`)**, **3D Conformational Strain Energy, IMHB & Chameleonic Permeability Lab (`Water ε=78 vs Membrane ε=4.8`)**, **Live Dashboard Card Quick-Filter & Full Trilingual Scientific Guidance**, **Next-Gen Modality Lab (bRo5 PROTAC Degrader & ADC Linker-Payload)**, **Multi-Dose Steady-State PK & Missed-Dose Simulator (`QD/BID/QW · PO/IV/SC`)**, **Global Competitive Landscape & FDA / NMPA / EMA Accelerated Pathway Matcher**, **Batch SAR Activity Cliff (SALI) Analyzer & Portable Session JSON Snapshots**, **Clinical Pharmacology Food Effect & Renal/Hepatic Impairment Dosing Lab**, **ICH S10 Phototoxicity (UV-Vis / 3T3 NRU) & ICH S5 Reproductive/EFD Safety Lab**, **Companion Diagnostics (CDx) & 5-Stage Patient Screening Funnel**, **Printable Executive PDF Dossier & Cross-Project Portfolio Bubble Matrix (TPP vs Risk vs eNPV)**, **Multi-Organ PBPK Tissue Partitioning ($K_p / K_{p,uu}$) & Pfizer CNS-MPO Lab**, **ICH M7 Mutagenic Impurity & Nitrosamine (NDSRI / CPCA) Compliance Lab**, **Reactive Metabolite (GSH Trapping) & Idiosyncratic DILI (DILI-Sim / BSEP) Risk Matrix**, **Persistent Role-Focused Workspace Filtering (`MedChem / DMPK / CMC / Clinical`)**, **Clinical DDI & Transporter Risk Simulator (5 CYPs + P-gp/BCRP/OATP1B1 + 6-Drug AUC Matrix)**, **CMC Salt/Co-Crystal Screening, FaSSIF Food Effect & ICH Q1A Forced Degradation Lab**, **Phase II PoC Sample Size, Biomarker Stratification & PoS / eNPV Valuation Calculator (auto-synced to Pre-IND)**, **Sticky Searchable Section TOC Navigator & Visual Click-to-Attach MedChem Fragment Builder (Undo/Redo)**, **Covalent Warhead Kinetics ($k_{\text{inact}}/K_I$) & Reversible-Covalent Lab**, **On-Target Safety, 8-Organ Expression Atlas & Human Genetic Evidence**, **100 ns Molecular Dynamics (MD) Stability & Interactive 3D Trajectory Playback**, **6-Slide Executive Go/No-Go Briefing Deck Modal (Markdown & Print/PDF)**, **Stereochemistry Audit, Chiral Switch & Atropisomer Lab**, **IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner**, **Interactive 2D Atom Click-Editor + 3D Dual-Ligand Overlay & Pharmacophore Feature Spheres**, **Batch Virtual HTS (vHTS) 5-Stage Screening Funnel & 2D Chemical Space Scaffold Cluster Map (120 curated / ≤300 custom SMILES)**, **Live PubChem FTO Patent Collision Scanner & 1-Click De-Collision Scaffold Hops**, **Phase I Dose Escalation (BOIN / 3+3) & PopPK Monte Carlo Simulator (`MABEL → RP2D` + CDx Plan)**, **Process Chemistry Scale-Up Route, PMI Green Metrics, 10kg GMP CoG (`$/kg`) & CRO Synthesis RFQ Generator (`.md`/`.json`)**, **Global Cross-View Pin-to-Compare Drawer + Discovery Stage Presets**, **Interactive SAR R-Group Live Workbench**, **Clinical Resistance Mutation & Paralog Isoform Selectivity Lab**, **BCS Biopharmaceutics (FaSSIF/FeSSIF) & CMC Salt/ASD Formulation Advisor**, **Cloud Program Pipeline Workspace (`Hit → Lead → PCC → Pre-IND` + Go/Hold/Kill Decision Board synced to Firestore)**, **End-to-End AI Discovery Autopilot + Defect-Driven Multi-Round Lead Evolution (`R0 → R3`)**, **Live ClinicalTrials.gov v2 Pipeline Intelligence & Pre-IND / Markush Patent Dossier Export**, **Combination Therapy Synergy & DDI/QTc Clash Checker + Batch Wet-Lab CSV Parity Benchmark (`R²` / `RMSE` / `Spearman ρ`)**, **Virtual Off-Target SafetyScreen-8 & Retrosynthetic Route/Cost Feasibility**, live **PubChem / UniProt / ChEMBL / PubMed / Open Targets / ClinicalTrials.gov** database lookup, deterministic cheminformatics, **2D Atom-Level PAINS/CYP/hERG Risk Highlighting**, **Physiological pH 7.4 Ionization (`pKa` / `LogD7.4`) & Cross-Species Allometric PK**, ESOL/Tox21/ADMET ML prediction, **FIH Human Dose & Therapeutic Index (TI) Translation**, **Preclinical Cardiac Safety (hERG), CYP DDI & P-gp/Kp,uu Efflux**, **Target Product Profile (TPP) Go/No-Go Compliance Matrix**, **Indication-Driven MPO Scoring**, **Matched Molecular Pairs (MMP) & Activity Cliff (SALI) Analysis**, **Preclinical Oral PK/PD & 24h Target Occupancy Simulation**, **Global DMTA Wet-Lab Online Bayesian Calibration (Cloud Firestore synced)**, Three.js 3D molecular docking + **2D PoseView Diagram (`.svg`)** + **FEP & Pocket WaterMap** + **AlphaFold 3-style ipTM** + **Target Pocket Mutational Resistance** + AlphaFold DB v4 pLDDT/PAE + **`.pdb` / `.sdf` / 26-Column `.csv` Export**, **Gemini Deep Thinking + Adversarial Red-Team Critic**, **Global `Cmd/Ctrl+K` Command Palette**, **Dedicated Login Portal, Visitor IP Audit Analytics, Per-IP Rate Limiting & Cloud Firestore RBAC**, and production GCP + Python (Google ADK + RDKit + DeepChem) deployment assets.

> **Version Up Notes**: See [`CHANGELOG.md`](./CHANGELOG.md) or the in-app **Product (`产品档案`)** tab for the complete release timeline (`v1.0.0` → `v1.24.0`).

---

## Key Capabilities

- **End-to-End AI Discovery Autopilot, Multi-Round Lead Evolution (`R0 → R3`), Live ClinicalTrials.gov v2 & Pre-IND / Markush Export**: Enter any disease or pathway to query live **Open Targets Platform GraphQL** + **UniProtKB** + **Gemini AI** (`POST /api/discovery/targets`), run server-verified **De Novo Novel Drug Design + 18-drug FTO novelty** (`POST /api/discovery/denovo`), execute a **1-click 5-stage automated dry-lab battery** + **Defect-Driven 3-Round AI Lead Evolution** (`POST /api/discovery/evolve` with SVG convergence chart & 1-click analog adoption), query live **ClinicalTrials.gov API v2** (`GET /api/external/trials`) competitive pipelines, and export printable **Pre-IND Nomination & Markush IP Claim Summaries** (`.md` / PDF).
- **Next-Gen Modality Lab (PROTAC & ADC), Combination Synergy/DDI & Batch Wet-Lab CSV Parity Benchmark**: Evaluate bRo5 **PROTAC degraders** (CRBN/VHL E3 + 4 Linkers, AbbVie MPS, ternary cooperativity `α`, `DC50`/`Dmax`, bell-shaped Hook-Effect curve) and **ADC Payload-Linkers** (`GGFG-DXd`, `Val-Cit-PABC`, `SMCC` across `DAR 2/4/8`), check **Standard-of-Care combination therapy synergy vs CYP3A4/QTc clash**, and validate dry-lab accuracy against batch wet-lab CSV measurements (`R²`, `RMSE`, `MAE`, `Spearman ρ`, `±0.5 log` parity scatter plot).
- **Dedicated Login Portal, Visitor IP Audit Analytics, JSON Snapshots & Rate-Limited Security Ops**: One-click Google Sign-In + optional Guest Display Label, live server-detected client IP, browser/OS, and timestamp display, automatic `page_visit` / `tab_switch` / `login` / `logout` tracking (`/api/access/*`), cryptographic RS256 Firebase JWT verification, 3-tier privacy scoping (`Admin Global` / `Personal Cloud` / `Current Session`), 12-hour UTC trend visualization, device/timezone breakdowns, customizable burst/multi-IP anomaly alert thresholds, validated JSON audit snapshot export/restore, date-range filtering, Admin-only Registered Researcher Directory (`/users`), formula-safe CSV audit export, per-IP sliding-window API rate limiting, iframe-safe security headers, and hardened Cloud Firestore RBAC rules.
- **Fast Workspace Navigation, `Cmd/Ctrl+K` Command Palette & Live PubChem / UniProt / ChEMBL Lookup**: Route-level `React.lazy` code splitting for heavy secondary views, global `Cmd/Ctrl+K` search across modules/targets/candidates, built-in targets (`GCK`, `PPARG`, `GLP1R`, `EGFR`, `BRAF`, `KRAS`, `Mpro`) or live **UniProtKB**, **PubChem**, and **EBI ChEMBL** (`/api/external/chembl` with 1-click Add-to-Candidates & DMTA calibration), batch CSV/TSV/SMILES import (up to 20 candidates), and multi-agent DAG traces.
- **Molecular Explorer, 2D Atom-Level Risk Highlighting, Interactive Fragment Sketcher, SA/PAINS Retrosynthesis, CYP3A4/2D6 Soft-Spot Blocker & Bioisostere Scaffold Hopping**: Interactive 2D chemical structure SVG renderer with toggleable `PAINS` / `CYP` / `hERG` atom risk halos and 1-click MedChem fragment modifications (`+F`, `+CF₃`, `+OH`, `+OCH₃`, `+NH₂`, `+CN`, `+Pyr`, `+Morph`) with Undo/Reset, live `ΔMW`/`ΔcLogP`/`ΔLogS`, and 1-click **Add to Candidates**, RDKit-compatible physicochemical descriptors, **Synthetic Accessibility (`SA Score 1–10`), `Fsp³`, PAINS/Brenk alerts, retrosynthetic disconnection routes & `.sdf` export**, **CYP3A4/2D6 Metabolic Soft-Spot Blocker**, **Bioisostere & Core Scaffold Hopping Engine**, Morgan fingerprint similarity, deterministic 1-step R-group simulation, and **2-Step Beam-Search Lead Optimization (`Parent → Gen 1 → Gen 2`)**.
- **ML Prediction (5-Group Sub-Tabs), pKa/LogD7.4 & Allometric PK, FIH Human Dose & TI, ChEMBL Calibration, hERG/CYP DDI/P-gp Safety, TPP Go/No-Go Matrix, MPO, MMP/SALI, Oral PK/PD, Conformal XAI & Global DMTA Sync**: Organized into 5 focusable domain sub-tabs (`All` / `Core ADMET` / `Clinical FIH · PK/PD · pKa` / `SAR · Cliffs · Selectivity` / `Wet-Lab · ChEMBL · TPP`) covering ESOL aqueous solubility + uncertainty + Applicability Domain, Tox21 toxicity screening + alerts, BOILED-Egg ADMET profiling, **Physiological pH 7.4 Ionization (`pKa` / `LogD7.4` pH 1–12 curve) & Mouse/Rat/Dog→Human Allometric PK Scaling**, **FIH Human Dose & Therapeutic Index (TI) Translation (Well-Stirred CL_h, fu,p, F%, t½, MABEL & sensitivity levers)**, **Live ChEMBL IC50/Ki Lookup & 1-Click DMTA Calibration / Add Candidate**, **26-Column Formula-Safe Candidate Matrix CSV Export**, **Preclinical Cardiac Safety (hERG IC50/QTc margin), 4-isoform CYP DDI & P-gp/Kp,uu Efflux**, **6-Gate Target Product Profile (TPP) Compliance Matrix with Veto Attribution**, **Indication-Driven MPO Presets & Live Weight Sliders**, **Matched Molecular Pairs (MMP) & SALI Activity Cliff Analysis**, **Multi-Model Calibrated Confidence & 90% Conformal Intervals**, **SHAP Score Attribution & Counterfactual Sensitivity**, **Preclinical Oral PK/PD 24h Exposure & Target Occupancy Simulator (auto-calibrated by wet-lab measurements)**, **Bayesian Active Learning (`EI / UCB`)**, **Global DMTA Wet-Lab Assay Feedback synced to Cloud Firestore `/assayFeedback`**, **Multi-Target Cross-Selectivity Matrix (`ΔΔG`)**, multi-objective **Pareto Front** scatter analysis, and **Morgan Tanimoto** similarity heatmap.
- **3D Molecular Docking Studio, 2D PoseView Diagram, FEP/WaterMap Network, AF3 Complex Inference, Mutational Resistance, AlphaFold v4 & `.pdb`/`.sdf` Export**: Interactive 3D protein binding pocket helices, CPK ligand conformer, pose selector (Pose 1–3 with ΔG, RMSD, and **298 K Boltzmann probabilities**), **PoseView-style 2D Protein-Ligand Interaction Diagram (`.svg` export)**, **FEP Relative Binding Free Energy Perturbation Graph (3-cycle closure checks) & WaterMap Pocket Hydration Analysis**, **AlphaFold 3-style `ipTM` / Ranking Confidence / induced-fit strain**, **Target Pocket Mutational Resistance (`ΔΔG_mut` & `Ki` fold shift)**, **AlphaFold pLDDT confidence color mode**, interactive **16×16 PAE heatmap**, and 1-click **`.pdb` complex & batch `.sdf` V2000** structural downloads.
- **Gemini Deep Thinking (`ThinkingLevel`) + Adversarial Red-Team Critic, FIH/pKa/DMTA/TPP/Safety Grounding, Live PubMed & PDF/JSON Export**: Server-side `@google/genai` synthesis (`/api/agent/report`) and chat (`/api/agent/chat`) grounded with live FIH human dose, TI, `LogD7.4` ionization state, MPO profile, wet-lab calibration RMSE, hERG/DDI/P-gp safety, TPP Go/No-Go vetoes, and FEP/WaterMap telemetry, **Standard / Deep Thinking** mode toggle, 4-stage `reasoningTrace`, **Adversarial Red-Team Critic & Go/No-Go Pro/Con Evidence Matrix**, live **NCBI PubMed** supplement retrieval, academic **Print / Save PDF**, Markdown export, and standardized `.json` **Research Project Bundle** export/import.
- **Research History Persistence & Cross-Target Comparison**: Cloud Firestore persistence with owner-scoped security rules (`firestore.rules`, covering `/researchRuns`, `/chatMessages`, `/assayFeedback`, `/users`, `/accessLogs`, and `/admins`) + Google Sign-In sync (and seamless local archive fallback), supporting 1-click run restore, live-run vs saved-run comparison, rank-shift tracking, cross-target Top-3 diffs, AI report/RAG diffs, and validated JSON bundle import/export.
- **Trilingual UI (`中文` / `日本語` / `English`)**: Instant single-button language switching across all modules and Gemini prompts.

---

## Repository Structure

```text
.
├── server.ts                            # Express + Vite SPA + /api/* scientific & Gemini Agent endpoints
├── src/
│   ├── firebase.ts                      # Firebase Auth & Cloud Firestore SDK initialization
│   ├── scientific/                      # Pure TypeScript cheminformatics, ESOL/Tox21, Docking, Batch CSV, History
│   ├── components/                      # React UI (Workspace, Explorer, Predictions, 3D Docking, Report/Chat, History, Platform)
│   └── i18n/                            # Full zh / ja / en dictionaries & localized scientific datasets
├── firestore.rules                      # Hardened Firestore security rules (owner-scoped + schema-validated)
├── firebase-blueprint.json              # Firestore collection & schema blueprint
├── Dockerfile                           # Production multi-stage container image for Cloud Run
├── deploy/
│   ├── cloudrun-deploy.sh               # Automated GCP Cloud Run + Secret Manager deployment script
│   └── bigquery_schema.sql              # BigQuery molecular_data analytical warehouse DDL
└── python_ai4s/                         # Companion Python AI4S stack (FastAPI + RDKit + DeepChem + Google ADK)
    ├── requirements.txt
    ├── molecule_api/main.py             # RDKit descriptor + Morgan FP FastAPI microservice
    ├── ml_pipeline/train_esol_tox21.py  # DeepChem MoleculeNet scaffold-split training pipeline
    ├── adk_agents/drug_discovery_agent.py # Google ADK multi-agent orchestration workflow
    └── tests/test_molecule_api.py       # Pytest verification suite
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+ (`npm install`)
- A Gemini API key in `.env` (`GEMINI_API_KEY=...`)

### 2. Run Locally
```bash
npm install
cp .env.example .env
# Edit .env and set GEMINI_API_KEY
npm run dev
```
Open `http://localhost:3000`.

### 3. Run Unit Tests & Security Rule Checks
```bash
npx tsx --test src/scientific/smiles.test.ts src/scientific/predictions.test.ts src/scientific/advanced.test.ts src/i18n/translations.test.ts firestore.rules.test.ts
npm run lint
npm run build
```

---

## Deploy to Google Cloud Run (GCP)

1. Store your Gemini API key in Secret Manager:
   ```bash
   printf "%s" "$GEMINI_API_KEY" | gcloud secrets create GEMINI_API_KEY --data-file=-
   ```
2. Run the deployment script:
   ```bash
   chmod +x deploy/cloudrun-deploy.sh
   GCP_PROJECT_ID="your-gcp-project-id" GCP_REGION="asia-northeast1" ./deploy/cloudrun-deploy.sh
   ```
3. Optionally create the BigQuery analytical tables:
   ```bash
   bq query --use_legacy_sql=false < deploy/bigquery_schema.sql
   ```

---

## Companion Python AI4S Microservices

See [`python_ai4s/README.md`](./python_ai4s/README.md) for running the native **RDKit FastAPI service**, **DeepChem ESOL/Tox21 scaffold-split trainer**, and **Google ADK multi-agent pipeline**.

---

## Scientific Boundary Disclaimer

All descriptor calculations, ML predictions, and 3D docking scores in this platform are computational research aids. They do **not** constitute clinical efficacy claims or replace wet-lab biochemical, ADMET, or toxicology validation.
