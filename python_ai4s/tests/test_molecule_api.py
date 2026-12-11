"""Pytest verification suite for the RDKit FastAPI microservice."""

from fastapi.testclient import TestClient
from molecule_api.main import app

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["ok"] is True


def test_analyze_aspirin():
    resp = client.post(
        "/analyze",
        json={"smiles": "CC(=O)OC1=CC=CC=C1C(=O)O", "name": "Aspirin"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["formula"] == "C9H8O4"
    assert abs(data["molecular_weight"] - 180.16) < 0.2
    assert data["lipinski_passed"] is True
    assert data["lipinski_violations"] == 0


def test_reject_invalid_smiles():
    resp = client.post("/analyze", json={"smiles": "NOT_A_VALID_SMILES((("})
    assert resp.status_code == 400


def test_tanimoto_similarity():
    resp = client.post(
        "/similarity",
        json={
            "query_smiles": "CC(=O)OC1=CC=CC=C1C(=O)O",
            "library_smiles": [
                "CC(=O)OC1=CC=CC=C1C(=O)O",
                "CN1C=NC2=C1C(=O)N(C(=O)N2C)C",
            ],
        },
    )
    assert resp.status_code == 200
    results = resp.json()["results"]
    assert results[0]["tanimoto"] == 1.0
    assert results[1]["tanimoto"] < 0.5
