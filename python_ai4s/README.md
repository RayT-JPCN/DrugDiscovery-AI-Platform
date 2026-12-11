# Python AI4S Microservices (RDKit + DeepChem + Google ADK)

Companion Python implementation aligned with the DrugDiscovery AI Platform architecture.

## Modules

1. **`molecule_api/main.py`** — FastAPI + RDKit deterministic cheminformatics service (`/analyze`, `/similarity`) computing canonical SMILES, exact MW, Crippen cLogP, TPSA, HBD/HBA, QED, Lipinski Rule of 5, and 2048-bit Morgan fingerprints (ECFP4).
2. **`ml_pipeline/train_esol_tox21.py`** — DeepChem MoleculeNet ESOL & Tox21 training script using **Bemis-Murcko Scaffold Splitting** (preventing chemical-series leakage), Random Forest baseline, RMSE / ROC-AUC evaluation, and Tanimoto Applicability Domain scoring.
3. **`adk_agents/drug_discovery_agent.py`** — Google ADK multi-agent pipeline (`Supervisor` → `TargetAgent`, `MoleculeAgent`, `ResearchAgent`, `EvaluationAgent`, `ReportAgent`) backed by Gemini.
4. **`tests/test_molecule_api.py`** — Pytest test suite covering valid molecules, Lipinski violations, and invalid SMILES rejection.

## Setup & Usage

```bash
cd python_ai4s
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 1. Start RDKit FastAPI microservice
uvicorn molecule_api.main:app --host 0.0.0.0 --port 8001 --reload

# 2. Run pytest verification
pytest tests/ -v

# 3. Train ESOL / Tox21 scaffold-split models
python ml_pipeline/train_esol_tox21.py --dataset esol

# 4. Run Google ADK multi-agent orchestrator (requires GEMINI_API_KEY)
export GEMINI_API_KEY="your-key"
python adk_agents/drug_discovery_agent.py
```
