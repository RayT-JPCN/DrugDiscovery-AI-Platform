"""
Google ADK Multi-Agent Drug Discovery Orchestrator.

Defines deterministic scientific tool functions (RDKit descriptor analysis,
UniProt/PDB target metadata lookup, and PubMed/ChEMBL RAG evidence search)
wired into a Google ADK multi-agent Supervisor hierarchy powered by Gemini.
"""

from __future__ import annotations

import os
from typing import Any, Dict, List

from rdkit import Chem
from rdkit.Chem import Descriptors, Lipinski, rdMolDescriptors

try:
    from google.adk.agents import LlmAgent
except ImportError:  # pragma: no cover - allows static inspection before pip install
    LlmAgent = None  # type: ignore


def analyze_smiles_tool(smiles: str) -> Dict[str, Any]:
    """Deterministically compute molecular descriptors and Lipinski compliance via RDKit."""
    mol = Chem.MolFromSmiles(smiles.strip())
    if mol is None:
        return {"valid": False, "error": f"Invalid SMILES: {smiles}"}
    mw = round(Descriptors.MolWt(mol), 2)
    logp = round(Descriptors.MolLogP(mol), 2)
    tpsa = round(rdMolDescriptors.CalcTPSA(mol), 2)
    hbd = int(Lipinski.NumHDonors(mol))
    hba = int(Lipinski.NumHAcceptors(mol))
    violations = sum([mw > 500, logp > 5, hbd > 5, hba > 10])
    return {
        "valid": True,
        "canonical_smiles": Chem.MolToSmiles(mol, canonical=True),
        "formula": rdMolDescriptors.CalcMolFormula(mol),
        "mw": mw,
        "logp": logp,
        "tpsa": tpsa,
        "hbd": hbd,
        "hba": hba,
        "lipinski_violations": violations,
    }


def fetch_target_profile_tool(target_symbol: str) -> Dict[str, Any]:
    """Return curated UniProt/PDB target structural metadata."""
    profiles = {
        "EGFR": {
            "uniprot_id": "P00533",
            "pdb_id": "4ZAU",
            "key_residues": ["Met793 (hinge)", "Thr790 (gatekeeper)", "Cys797 (covalent)"],
        },
        "BRAF": {
            "uniprot_id": "P15056",
            "pdb_id": "3OG7",
            "key_residues": ["Cys532 (hinge)", "Asp594 (DFG)", "Phe583"],
        },
        "KRAS": {
            "uniprot_id": "P01116",
            "pdb_id": "6OIM",
            "key_residues": ["Cys12 (covalent switch-II)", "His95", "Tyr96"],
        },
    }
    return profiles.get(target_symbol.upper(), {"error": f"Unknown target: {target_symbol}"})


def build_drug_discovery_supervisor(model: str = "gemini-4-hydrogen"):
    """Construct the Google ADK Supervisor + Specialist Agents hierarchy."""
    if LlmAgent is None:
        raise RuntimeError("Install google-adk (`pip install -r requirements.txt`) to run ADK agents.")

    target_agent = LlmAgent(
        name="target_agent",
        model=model,
        description="Retrieves UniProt/PDB structural metadata and binding pocket constraints.",
        instruction="Use fetch_target_profile_tool to summarize binding pocket residues accurately.",
        tools=[fetch_target_profile_tool],
    )

    molecule_agent = LlmAgent(
        name="molecule_agent",
        model=model,
        description="Computes deterministic RDKit molecular properties and Lipinski compliance.",
        instruction=(
            "Always call analyze_smiles_tool for each candidate SMILES. "
            "Never invent descriptors or claim wet-lab clinical efficacy."
        ),
        tools=[analyze_smiles_tool],
    )

    supervisor = LlmAgent(
        name="drug_discovery_supervisor",
        model=model,
        description="Orchestrates target analysis, molecular profiling, and grounded scientific synthesis.",
        instruction=(
            "Coordinate target_agent and molecule_agent to evaluate candidate compounds. "
            "Clearly distinguish computational predictions from experimental validation "
            "and recommend prioritized in vitro biochemical assays."
        ),
        sub_agents=[target_agent, molecule_agent],
    )
    return supervisor


if __name__ == "__main__":
    if not os.environ.get("GEMINI_API_KEY"):
        print("Set GEMINI_API_KEY before executing the Google ADK Drug Discovery Supervisor.")
    else:
        agent = build_drug_discovery_supervisor()
        print(f"Initialized ADK Supervisor: {agent.name} with {len(agent.sub_agents)} sub-agents.")
