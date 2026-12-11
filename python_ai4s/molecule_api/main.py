"""
RDKit + FastAPI Deterministic Cheminformatics Microservice.
Provides validated descriptor calculation, Lipinski Rule-of-5 checks,
and ECFP4 (Morgan radius=2) Tanimoto similarity.
"""

from __future__ import annotations

from typing import List, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from rdkit import Chem, DataStructs
from rdkit.Chem import Descriptors, Lipinski, QED, rdFingerprintGenerator, rdMolDescriptors

app = FastAPI(
    title="DrugDiscovery AI — RDKit Molecular Analysis API",
    version="1.0.0",
)

MORGAN_GEN = rdFingerprintGenerator.GetMorganGenerator(radius=2, fpSize=2048)


class AnalyzeRequest(BaseModel):
    smiles: str = Field(..., min_length=1, max_length=500, description="Input SMILES string")
    name: Optional[str] = Field(default=None, max_length=80)


class AnalyzeResponse(BaseModel):
    name: str
    canonical_smiles: str
    formula: str
    molecular_weight: float
    logp: float
    tpsa: float
    hbd: int
    hba: int
    rotatable_bonds: int
    aromatic_rings: int
    qed: float
    lipinski_violations: int
    lipinski_passed: bool
    morgan_on_bits: int


class SimilarityRequest(BaseModel):
    query_smiles: str = Field(..., min_length=1, max_length=500)
    library_smiles: List[str] = Field(..., min_length=1, max_length=50)


def _parse_mol(smiles: str) -> Chem.Mol:
    mol = Chem.MolFromSmiles(smiles.strip())
    if mol is None:
        raise HTTPException(status_code=400, detail=f"Invalid SMILES syntax: {smiles}")
    return mol


@app.get("/health")
def health():
    return {"ok": True, "engine": "rdkit"}


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_molecule(req: AnalyzeRequest):
    mol = _parse_mol(req.smiles)
    canonical = Chem.MolToSmiles(mol, canonical=True)
    mw = round(Descriptors.MolWt(mol), 2)
    logp = round(Descriptors.MolLogP(mol), 2)
    tpsa = round(rdMolDescriptors.CalcTPSA(mol), 2)
    hbd = int(Lipinski.NumHDonors(mol))
    hba = int(Lipinski.NumHAcceptors(mol))
    rot = int(Lipinski.NumRotatableBonds(mol))
    arom = int(rdMolDescriptors.CalcNumAromaticRings(mol))
    qed_val = round(float(QED.qed(mol)), 3)

    violations = sum([mw > 500.0, logp > 5.0, hbd > 5, hba > 10])
    fp = MORGAN_GEN.GetFingerprint(mol)

    return AnalyzeResponse(
        name=req.name or canonical[:24],
        canonical_smiles=canonical,
        formula=rdMolDescriptors.CalcMolFormula(mol),
        molecular_weight=mw,
        logp=logp,
        tpsa=tpsa,
        hbd=hbd,
        hba=hba,
        rotatable_bonds=rot,
        aromatic_rings=arom,
        qed=qed_val,
        lipinski_violations=violations,
        lipinski_passed=violations <= 1,
        morgan_on_bits=fp.GetNumOnBits(),
    )


@app.post("/similarity")
def tanimoto_similarity(req: SimilarityRequest):
    query_mol = _parse_mol(req.query_smiles)
    query_fp = MORGAN_GEN.GetFingerprint(query_mol)
    scores = []
    for smi in req.library_smiles:
        lib_mol = _parse_mol(smi)
        lib_fp = MORGAN_GEN.GetFingerprint(lib_mol)
        sim = float(DataStructs.TanimotoSimilarity(query_fp, lib_fp))
        scores.append({"smiles": Chem.MolToSmiles(lib_mol, canonical=True), "tanimoto": round(sim, 4)})
    scores.sort(key=lambda item: item["tanimoto"], reverse=True)
    return {"query": Chem.MolToSmiles(query_mol, canonical=True), "results": scores}
