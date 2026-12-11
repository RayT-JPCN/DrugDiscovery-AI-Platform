-- =============================================================================
-- DrugDiscovery AI Platform — BigQuery Analytical Warehouse DDL
-- Dataset: molecular_data
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS `molecular_data`
OPTIONS (
  location = 'asia-northeast1',
  description = 'Structured cheminformatics, protein target, ML prediction, and Scientific Agent trace tables'
);

CREATE TABLE IF NOT EXISTS `molecular_data.molecules` (
  molecule_id STRING NOT NULL,
  name STRING,
  canonical_smiles STRING NOT NULL,
  formula STRING,
  molecular_weight FLOAT64,
  logp FLOAT64,
  tpsa FLOAT64,
  hbd INT64,
  hba INT64,
  rotatable_bonds INT64,
  qed_estimate FLOAT64,
  lipinski_violations INT64,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
);

CREATE TABLE IF NOT EXISTS `molecular_data.proteins` (
  protein_id STRING NOT NULL,
  symbol STRING NOT NULL,
  name STRING,
  uniprot_id STRING,
  pdb_id STRING,
  structure_source STRING,
  structure_uri STRING,
  sequence_length INT64,
  plddt_score FLOAT64,
  binding_pocket_note STRING,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
);

CREATE TABLE IF NOT EXISTS `molecular_data.predictions` (
  prediction_id STRING NOT NULL,
  research_id STRING NOT NULL,
  molecule_id STRING NOT NULL,
  target_id STRING NOT NULL,
  model_name STRING NOT NULL,
  model_version STRING NOT NULL,
  task STRING NOT NULL,
  predicted_value FLOAT64,
  uncertainty FLOAT64,
  applicability_domain STRING,
  evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY DATE(evaluated_at)
CLUSTER BY target_id, task;

CREATE TABLE IF NOT EXISTS `molecular_data.research_documents` (
  document_id STRING NOT NULL,
  source STRING NOT NULL,
  pmid STRING,
  target_id STRING,
  chunk_id STRING,
  publication_year INT64,
  evidence_type STRING,
  title STRING,
  excerpt STRING,
  source_url STRING
);

CREATE TABLE IF NOT EXISTS `molecular_data.agent_executions` (
  execution_id STRING NOT NULL,
  research_id STRING NOT NULL,
  agent_id STRING NOT NULL,
  tool_name STRING NOT NULL,
  execution_mode STRING,
  duration_ms INT64,
  status STRING,
  executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY DATE(executed_at)
CLUSTER BY research_id, agent_id;
