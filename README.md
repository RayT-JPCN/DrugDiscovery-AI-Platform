# DrugDiscovery AI Platform — 旺财工作室 / 旺財スタジオ / Wangcai Studio

A full-stack **AI for Science (AI4S)** computational drug discovery workspace uniting deterministic cheminformatics, ESOL/Tox21/ADMET ML prediction, Three.js 3D molecular docking visualization, grounded Gemini Scientific Agent reporting & multi-turn chat, Cloud Firestore research history comparison, and production GCP + Python (Google ADK + RDKit + DeepChem) deployment assets.

---

## Key Capabilities

- **Multi-Agent Scientific Research Workspace**: Select validated targets (`EGFR T790M/C797S`, `BRAF V600E`, `KRAS G12C`, `SARS-CoV-2 Mpro`), import single or batch CSV/TSV/SMILES libraries (up to 20 candidates per run), and inspect deterministic multi-agent DAG traces.
- **Molecular Explorer**: Interactive 2D chemical structure SVG renderer, RDKit-compatible physicochemical descriptors (MW, LogP, TPSA, HBD/HBA, rotatable bonds, QED, Lipinski Rule of 5), and Morgan fingerprint similarity.
- **ML Prediction Dashboard**: Aqueous solubility (ESOL LogS + uncertainty + Applicability Domain), Tox21 12-pathway toxicity screening + covalent/reactive structural alerts, and BOILED-Egg ADMET profiling.
- **3D Molecular Docking Studio (Three.js WebGL)**: Interactive 3D protein binding pocket helices, translucent cavity mesh, 3D CPK ball-and-stick ligand conformer, dashed H-bond / covalent / hydrophobic / π-stacking contact vectors, pose selector (Pose 1–3 with ΔG & RMSD), and pocket-explode slider.
- **Grounded Gemini Scientific Agent & RAG**: Server-side `@google/genai` synthesis (`/api/agent/report`) + multi-turn Scientific Agent Chat (`/api/agent/chat`) strictly grounded in computed descriptors, docking ΔG, and PubMed/ChEMBL/UniProt RAG chunks, with Markdown export.
- **Research History Persistence & A vs B Comparison**: Cloud Firestore persistence with owner-scoped security rules (`firestore.rules`) + Google Sign-In sync (and seamless local archive fallback), supporting 1-click run restore and side-by-side batch metric deltas.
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
