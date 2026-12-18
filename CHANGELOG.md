# Version Up Notes (CHANGELOG) — DrugDiscovery AI Platform

All notable updates to **旺财工作室 · DrugDiscovery AI Platform** are documented in this file using [Semantic Versioning](https://semver.org/).

---

## [v1.24.0] — 2026-12-16 08:15 PST

### Added & Enhanced
- **Target-Mechanism (MoA) Pharmacology Scoring & GCK Glucose-Dependence Kinetics Engine (`src/scientific/targetMechanismEngine.ts`, `src/scientific/predictions.ts`, `src/scientific/inferenceEngine.ts`)**:
  - Resolves the classic PhysChem-only (`ESOL`/`Lipinski`) ranking blind spot where failed 1st-generation full GKAs (`Piragliatin`) previously outscored approved `Dorzagliatin`.
  - Computes SMILES-driven sigmoidal Hill allosteric kinetics (`S0.5`, Hill cooperativity `nH`, `Vmax`, 4 mM fasting fold-activation vs WT, Glucose-Dependence Index `GDI`, hypoglycemia incidence %, and 52-week durability horizon) plus a low-glucose `3–5 mM` hyper-activation safety veto gate, achieving 100% concordance with real-world GKA clinical outcomes (`#1 Dorzagliatin > #2 TTP399 > #3 Piragliatin > #4 Globalagliatin`) and integrating `target_moa` into SHAP score attribution.
- **Interactive GCK Glucose-Dependence Kinetics & Clinical Alignment Lab (`src/components/TargetMechanismKineticsCard.tsx`, `ResearchWorkspace.tsx`, `PredictionDashboard.tsx`)**:
  - Plots multi-candidate 1–20 mM glucose-velocity sigmoidal curves against Wild-Type GCK with shaded 3–5 mM Hypoglycemia Danger vs 10–15 mM Postprandial Target bands, an interactive 2–18 mM live glucose probe slider, a transparent side-by-side `PhysChem-Only Rank vs MoA-Calibrated Rank vs Clinical Reality` comparison table, and 1-click injection of historical Merck Phase II failure `MK-0941`.

---

## [v1.23.0] — 2026-12-15 17:00 PST

### Added & Enhanced
- **Virtual Patient Cohort Clinical Efficacy Simulator (`src/scientific/v123Engine.ts`, `src/components/ClinicalEfficacyWaterfallCard.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Deterministic N=40 virtual patient cohort model driven by free IC90 coverage, potency, and therapeutic index across Oncology (RECIST 1.1 Tumor Shrinkage Waterfall CR/PR/SD/PD + Kaplan-Meier PFS vs SoC & Hazard Ratio), Metabolic/T2DM (ΔHbA1c Waterfall + 24-week glycemic durability curve vs SoC), and Antiviral (Day-5 Δlog10 viral load Waterfall + clinical recovery curve vs SoC), with Low / Target RP2D / High dose tiers and Biomarker-Enriched toggle quantifying ORR vs Grade ≥3 AE tradeoffs.
- **Global Market Access, Net Pricing & 10-Year Peak Sales / LoE Revenue Model (`src/scientific/v123Engine.ts`, `src/components/CommercialAccessCard.tsx`)**:
  - Interactive regional market presets (`US Commercial`, `EU5 HTA`, `China NRDL 国谈`) with live annual net price, target peak share, and launch year (`2028–2031`) controls calculating Peak Sales ($M), 10-year cumulative net revenue, payer access tier, and a 10-year SVG bar chart contrasting exclusivity ramp against post-LoE patent-cliff generic erosion.
- **3D Conformational Strain Energy, IMHB & Chameleonic Permeability Lab (`src/scientific/v123Engine.ts`, `src/components/ConformationImhbCard.tsx`)**:
  - Switches between Aqueous (`Water ε=78`) and Lipid Membrane (`CHCl3 ε=4.8`) dielectric media to compare exposed TPSA vs IMHB-shielded effective eTPSA (`ΔTPSA`), detect 5-/6-membered intramolecular hydrogen bond ring motifs, score Chameleonicity Index (`0–100`), and break down bioactive conformational torsional strain energy (`kcal/mol`).
- **Dashboard Consolidation, Live Card Quick-Filter & Full Trilingual Dynamic Guidance (`PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`, `RoleFocusBar.tsx`, `ModalityDesignLabCard.tsx`, `SteadyStatePkCard.tsx`, `GlobalRegulatoryCard.tsx`)**:
  - Consolidated legacy duplicate `ModalityLabCard` and `MmpActivityCliffCard` instances, added a real-time keyword quick-filter bar with match counts and empty-state reset inside `RoleFocusBar`, and localized all dynamic PROTAC/ADC, Steady-State PK, and Global Regulatory guidance bullets cleanly across `zh`, `ja`, and `en`.

---

## [v1.22.0] — 2026-12-14 23:10 PST

### Added & Enhanced
- **Next-Gen Modality Lab: bRo5 PROTAC Degrader & ADC Linker-Payload (`src/scientific/v122Engine.ts`, `src/components/ModalityDesignLabCard.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Interactive PROTAC chimera evaluator (`CRBN`/`VHL` E3 ligases, `Rigid Piperazine`/`PEG`/`Alkyl` linkers, 4–16 atom length slider) computing AbbVie MPS bRo5 oral absorption score, 5-axis bRo5 guardrails, ternary cooperativity `α`, hook-effect window, and `DC50`/`Dmax`, paired with an ADC Linker-Payload mode (`DAR 2/4/6/8`, `Val-Cit-PAB`/`Disulfide`/`SMCC`) predicting HIC hydrophobicity aggregation risk, bystander permeability, and plasma stability.
- **Multi-Dose Steady-State PK & Missed-Dose Simulator (`src/scientific/v122Engine.ts`, `src/components/SteadyStatePkCard.tsx`)**:
  - 7–14 day linear superposition PK model across `QD`/`BID`/`QW` regimens and `PO`/`IV`/`SC` routes with toggles for Day-1 `2×` loading dose and Day-4 missed-dose forgiveness, plotting dual baseline/active free concentration curves against `IC90` and `IC50` target thresholds with steady-state peak/trough ratio, accumulation `R`, and `Time > IC90%`.
- **Global Competitive Landscape & FDA / NMPA / EMA Accelerated Pathways (`src/scientific/v122Engine.ts`, `src/components/GlobalRegulatoryCard.tsx`)**:
  - Maps target-specific clinical/approved benchmarks and patent cliff windows, derives First-in-Class / Best-in-Class differentiation pillars, and evaluates eligibility across `FDA Fast Track`, `FDA Breakthrough Therapy (BTD)`, `FDA Orphan Drug`, `NMPA 突破性治疗品种`, and `EMA PRIME` with estimated review months saved.
- **Batch SAR Activity Cliff (SALI) Analyzer, Portfolio Bubble Leader-Line Polish & Portable Session JSON Archive (`src/components/SarActivityCliffCard.tsx`, `src/components/PortfolioMatrixCard.tsx`, `src/components/ResearchWorkspace.tsx`, `src/App.tsx`)**:
  - Computes pairwise Morgan ECFP4 Tanimoto similarity vs property jumps (`Composite MPO`, `ESOL LogS`, `Tox21 Risk %`) with SALI scatter & structural driver tables; upgrades the Portfolio Bubble Matrix with radial fan-out leader lines for dense asset clusters; and adds 1-click Research Session JSON export and validated import/restore in the Workspace header.

---

## [v1.21.0] — 2026-12-14 20:15 PST

### Added & Enhanced
- **Clinical Pharmacology: Food Effect & Renal/Hepatic Impairment Dosing Lab (`src/scientific/v121Engine.ts`, `src/components/FoodEffectSpecialPopCard.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Models 24h Fasted vs High-Fat Fed plasma exposure curves linked to BCS class & FeSSIF/FaSSIF solubility, derives hepatic (`fm`) vs renal (`fe`) clearance splits, computes exposure fold-changes and recommended QD dosing across 6 cohorts (`Normal`, `Child-Pugh A/B/C`, `CKD Stage 3–5`), and drafts FDA/NMPA Section 2 & 8 dosing label text.
- **ICH S10 Phototoxicity & ICH S5 Reproductive/EFD Safety Lab (`src/scientific/v121Engine.ts`, `src/components/IchS10S5SafetyCard.tsx`)**:
  - Scans 290–700 nm UV chromophores, plots simulated UV-Vis absorption spectra (260–500 nm) against the statutory `1,000 L/mol·cm` ICH S10 waiver line, evaluates ocular melanin binding & passive placental transfer ratios, detects teratogenic/oncology EFD alerts, and calculates WOCBP & male partner contraception washout days (`5 × t1/2 + safety buffer`).
- **Companion Diagnostics (CDx) & Patient Stratification Screening Funnel (`src/scientific/v121Engine.ts`, `src/components/CdxScreeningFunnelCard.tsx`, `src/scientific/v114Engine.ts`, `ClinicalTrialsPreIndCard.tsx`)**:
  - Interactive 5-stage clinical enrollment funnel with live assay modality switching (`Tissue NGS` / `Liquid ctDNA` / `RT-PCR / IHC`), target enrolled `N` & site count sliders, screen-failure rate, total diagnostic budget, enrollment duration, and automatic sync of all 3 v1.21.0 summaries into exported Pre-IND Markdown dossiers.
- **Printable Executive PDF Dossier & Cross-Project Portfolio Bubble Matrix (`src/components/PrintableDossierModal.tsx`, `src/components/PortfolioMatrixCard.tsx`, `ResearchHistoryView.tsx`, `src/index.css`)**:
  - Adds a 1-click print-isolated Executive Pre-IND Dossier modal (with 2D structure, full KPIs, PBPK/DDI/Food/DILI/ICH M7/S10/S5/CDx synthesis, `Print / Save as PDF`, and standalone `.html` download) plus an interactive TPP Readiness vs Clinical Risk vs eNPV Portfolio Bubble Matrix in the History & Compare workspace.

---

## [v1.20.0] — 2026-12-14 19:00 PST

### Added & Enhanced
- **Multi-Organ PBPK Tissue Partitioning ($K_p / K_{p,uu}$) & Pfizer CNS-MPO Lab (`src/scientific/v120Engine.ts`, `src/components/PbpkTissueCnsCard.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Computes Rodgers-Rowland total/unbound tissue partitioning across 6 organs (`Brain`, `Liver`, `Solid Tumor / Target`, `Lung`, `Heart`, `Kidney`), 6-component Pfizer CNS-MPO (0–6 scale), $K_{p,uu,\text{brain}}$, human $V_{ss}$, phospholipidosis screening, and an interactive 24h plasma vs organ unbound exposure SVG curve with $\text{IC}_{50}/\text{IC}_{90}$ coverage hours.
- **ICH M7 Mutagenic Impurity & Nitrosamine (NDSRI / CPCA) Compliance Lab (`src/scientific/v120Engine.ts`, `src/components/IchM7NitrosamineCard.tsx`)**:
  - Scans secondary/tertiary cyclic and aliphatic amines, anilines, and alkylating reagents; applies FDA/EMA CPCA Categories 1–5 to derive daily Acceptable Intake (`AI: 26.5–1500 ng/day`), exact API specification limits (`ppm = AI / MDD`), 10% control thresholds, ICH M7 Class 1–5 purge factor tables, and nitrite-scavenger CMC checklists.
- **Reactive Metabolite (GSH/KCN Trapping) & Idiosyncratic DILI (DILI-Sim / BSEP) Risk Matrix (`src/scientific/v120Engine.ts`, `src/components/ReactiveMetaboliteDiliCard.tsx`, `src/scientific/v114Engine.ts`, `ClinicalTrialsPreIndCard.tsx`)**:
  - Flags classic bioactivation alerts (furan/thiophene, Michael acceptors, aniline quinoneimines, acyl-glucuronides, cyclic iminium ions, MDP, nitroaromatics), plots the calibrated 2D FDA Rule-of-Two DILI-Sim quadrant SVG against 6 clinical drug benchmarks, quantifies daily covalent body burden & BSEP $\text{IC}_{50}$, and auto-synchronizes all 3 v1.20.0 summaries into exported Pre-IND Markdown dossiers.
- **Role / Discipline Focus Workspace Switcher (`src/components/RoleFocusBar.tsx`)**:
  - Adds a persistent 5-role discipline switcher (`All` / `MedChem & SAR` / `DMPK & Safety` / `CMC & Patent` / `Clinical & BD`) across Predictions and AI Discovery dashboards, dynamically synchronizing with the Sticky Section TOC Navigator to eliminate long-scroll fatigue.

---

## [v1.19.0] — 2026-12-14 18:15 PST

### Added & Enhanced
- **Clinical DDI (Drug-Drug Interaction) & Transporter Risk Simulator (`src/scientific/v119Engine.ts`, `src/components/ClinicalDdiLabCard.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Models FDA basic-model $R_1$ ratios, reversible $\text{IC}_{50}$, Time-Dependent Inhibition (TDI/MBI) structural alerts, PXR/AhR induction risk, and victim $f_m\%$ across 5 major CYPs (`CYP3A4`, `CYP2D6`, `CYP2C9`, `CYP2C19`, `CYP1A2`), evaluates `P-gp`/`BCRP`/`OATP1B1` transporters, quantifies PPI gastric pH absorption drops, and simulates 6 clinical co-medication AUC fold-change scenarios (`Midazolam`, `Statins`, `S-Warfarin`, `Omeprazole PPI`, `Itraconazole`, `Rifampin`) with FDA trigger verdicts.
- **CMC Salt/Co-Crystal Screening, FaSSIF Food Effect & ICH Q1A Forced Degradation Lab (`src/scientific/v119Engine.ts`, `src/components/SaltFormulationDegradationCard.tsx`)**:
  - Ranks 10 pharmaceutical counter-ions/co-formers by $\Delta pK_a$ compliance, solubility gain, hygroscopicity, and ICH M7 sulfonate-ester / NDSRI nitrosamine alerts; plots pH 1.2–6.8 & biorelevant `FaSSIF`/`FeSSIF` 45-minute dissolution profiles; and maps 5-pathway ICH Q1A/Q1B forced degradation risks with packaging mitigations.
- **Phase II PoC Sample Size, Biomarker Stratification & PoS / eNPV Calculator (`src/scientific/v119Engine.ts`, `src/components/Phase2TrialPosEnpvCard.tsx`, `src/scientific/v114Engine.ts`, `ClinicalTrialsPreIndCard.tsx`)**:
  - Interactive Two-Arm RCT / Single-Arm Simon trial sizer adjusting biomarker prevalence, CDx sensitivity, control vs treatment rates, $\alpha$/Power, dropout, and peak sales to compute exact enrolled/screened $N$, site count, enrollment duration, genetics-calibrated `Phase I → NDA` PoS waterfall, and `Bear / Base / Bull` rNPV/eNPV valuation — automatically synchronized into exported Pre-IND Markdown dossiers.
- **Sticky Section TOC Navigator & Visual MedChem Fragment Builder (`src/components/SectionTocNavigator.tsx`, `src/components/VisualFragmentBuilderCard.tsx`, `MolecularExplorer.tsx`)**:
  - Adds a collapsible 4-group sticky outline with live keyword filtering across long dashboards (`Predictions` and `AI Discovery`) plus a 12-fragment click-to-attach MedChem builder in Molecular Explorer featuring Undo/Redo, live $\Delta\text{MW}/\Delta\text{cLogP}/\Delta\text{LogS}/\Delta\text{TPSA}/\Delta\text{QED}$ deltas, and 1-click Pin Compare.

---

## [v1.18.0] — 2026-12-14 16:05 PST

### Added & Enhanced
- **Covalent Warhead Kinetics ($k_{\text{inact}}/K_I$) & Reversible-Covalent Lab (`src/scientific/v118Engine.ts`, `src/components/CovalentWarheadLabCard.tsx`, `MolecularExplorer.tsx`, `PredictionDashboard.tsx`)**:
  - Quantifies non-covalent affinity ($K_I$), inactivation rate ($k_{\text{inact}}$), second-order covalent efficiency ($k_{\text{inact}}/K_I$ in $\text{M}^{-1}\text{s}^{-1}$), GSH intrinsic half-life ($t_{1/2,\text{GSH}}$), and proteome selectivity across 6 warheads (`acrylamide`, `cyanoacrylamide`, `propiolamide`, `vinylsulfonamide`, `nitrile`, `chloroacetamide`), plots 0–48h Target Occupancy SVG curves accounting for target protein resynthesis turnover, and enables 1-click **Swap Warhead onto Scaffold** in Molecular Explorer.
- **On-Target Safety, 8-Organ Expression Atlas & Human Genetic Evidence (`src/scientific/v118Engine.ts`, `src/components/OnTargetSafetyCard.tsx`, `src/scientific/v114Engine.ts`, `ClinicalTrialsPreIndCard.tsx`)**:
  - Profiles 8-organ GTEx-style expression heatbars, gnomAD LoF intolerance (`pLI`), GWAS/Mendelian causal genetic tiering, and mechanism-based clinical adverse event monitoring plans, automatically synchronized into **Section 8** of exported Pre-IND Markdown dossiers.
- **100 ns Molecular Dynamics (MD) Stability & Interactive 3D Trajectory Playback (`src/scientific/v118Engine.ts`, `src/components/MolecularDocking3DView.tsx`)**:
  - Integrates 21-frame `0–100 ns` MD trajectory simulation with software-WebGL-safe stepped Play/Pause/Reset and timeline scrubbing animating ligand thermal fluctuation and pocket breathing in the 3D WebGL stage, paired with a Ligand Backbone RMSD (Å) SVG curve, MM-GBSA ΔG(t) KPI strip, and Per-Residue Interaction Occupancy (%) bars.
- **Executive Go/No-Go 6-Slide Briefing Deck (`src/scientific/v118Engine.ts`, `src/components/ExecutiveBriefingDeckModal.tsx`, `App.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Adds a 1-click full-screen landscape presentation modal synthesizing all live dry-lab modules across 6 navigable slides (`Target & Genetics`, `Structure & FTO`, `Potency & Safety`, `BCS & Process CMC`, `PopPK & IND Gantt`, `Go/No-Go Verdict`) with Markdown export and Print/Save PDF support.

---

## [v1.17.0] — 2026-12-14 05:35 PST

### Added & Enhanced
- **Stereochemistry Audit, Chiral Switch & Atropisomer Lab (`src/scientific/v117Engine.ts`, `src/components/StereochemistryLabCard.tsx`, `MolecularExplorer.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Detects tetrahedral chiral centers (`@`/`@@` specified vs unspecified prochiral/racemic), E/Z double bonds, hindered biaryl atropisomer rotational barriers (`Class 1/2/3`), in vivo racemization risk, predicted Eudysmic Ratio, and compares `Single Enantiomer` vs `Racemate` vs `Achiral Redesign` strategies.
- **IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner (`src/scientific/v117Engine.ts`, `src/components/IndGlpToxGanttCard.tsx`, `src/scientific/v114Engine.ts`, `ClinicalTrialsPreIndCard.tsx`)**:
  - Predicts 28-day Rat & Non-Rodent (`Beagle Dog` / `Cynomolgus Monkey`) NOAEL and FDA HED safety margins, evaluates 5 organ toxicity endpoints (Ames, DILI Rule-of-Two, ICH S7B hERG/QTc, Myelotoxicity, ICH S10 Phototoxicity), builds a 12–18 month PCC → IND critical-path Gantt schedule & itemized budget (`$K`), and auto-syncs into Section 7 of exported Pre-IND Markdown dossiers.
- **Interactive 2D Atom Click-Editor + 3D Dual-Ligand Overlay & Pharmacophore Spheres (`Molecule2DViewer.tsx`, `MolecularExplorer.tsx`, `MolecularDocking3DView.tsx`)**:
  - Enables direct atom click-selection on the 2D molecular canvas to swap elements (`C/N/O/F/Cl/S`), attach substituents (`-CH3/-OH/-F/-NH2/-CN`), delete leaf atoms, and undo edits; adds translucent cyan 3D dual-ligand overlay, toggleable 3D pharmacophore feature spheres (`HBD`/`HBA`/`Aromatic`/`Hydrophobic`), and live `RMSD Å` / `Pharmacophore Match %` / `3D Shape Overlap %` telemetry in 3D Docking.
- **Batch Virtual HTS (vHTS) Screening Funnel & 2D Chemical Space Scaffold Map (`src/components/VhtsFunnelCard.tsx`, `ResearchWorkspace.tsx`, `App.tsx`)**:
  - Screens a curated 120-compound 6-scaffold library or up to 300 pasted custom SMILES through a 5-stage funnel, renders an interactive `PC1` vs `PC2` SVG chemical-space cluster scatter plot, and provides 1-click **Add to Workspace** and **Pin Compare** on top scaffold hits.

---

## [v1.16.0] — 2026-12-13 18:05 PST

### Added & Enhanced
- **Live Patent Novelty & FTO Collision Scanner (`server.ts`, `src/scientific/v116Engine.ts`, `src/components/FtoPatentScannerCard.tsx`, `MolecularExplorer.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Added rate-limited, allowlisted HTTPS backend proxy `POST /api/external/fto-scan` querying live PubChem 2D similarity (`fastsimilarity_2d/smiles/...`) with graceful fallback to the curated approved-drug reference library, classifying `GREEN_LIGHT (<0.70)` / `NEAR_NEIGHBOR (0.70–0.85)` / `HIGH_COLLISION (≥0.85)`, and offering 1-click **De-Collision Scaffold Hop** alternatives.
- **Phase I Dose Escalation & Population PK (PopPK) Monte Carlo Simulator (`src/scientific/v116Engine.ts`, `src/components/PopPkPhase1Card.tsx`, `src/scientific/v114Engine.ts`, `ClinicalTrialsPreIndCard.tsx`)**:
  - Added seeded `N=100` virtual-subject PopPK simulation with toggleable 15% CYP3A4/2D6 poor-metabolizer subgroup, `BOIN` vs `3+3` dose-escalation tables (`MABEL → RP2D`), 0–24h `P5/P50/P95` SVG exposure bands vs `IC90`, Companion Diagnostic (`CDx`) & PD biomarker plan, and automatic Section 6 inclusion in exported Pre-IND Markdown dossiers.
- **Process Chemistry Scale-Up Route, PMI Green Metrics, CoG (`$/kg`) & CRO Synthesis RFQ Generator (`src/scientific/v116Engine.ts`, `src/components/ProcessChemRfqCard.tsx`, `MolecularExplorer.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Added 3–5 step scale-up synthesis planning with overall yield, Process Mass Intensity (`PMI`), commercial building-block availability, 1g CRO quote/lead time, 10kg GMP CoG range (`$/kg`), and 1-click CRO RFQ exports (Markdown & JSON).
- **Global Cross-View Pin-to-Compare Drawer + Discovery Stage Presets & Quick Jump TOC (`src/components/PinCompareDrawer.tsx`, `App.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Added bottom-right floating Pin dock & modal comparison drawer (up to 4 molecules persisted in `localStorage`) comparing side-by-side 2D structures, metric winners, and 1-click Cloud Pipeline promotion, plus `Full Overview` / `Hit ID` / `Lead Opt` / `PCC / Pre-IND` stage presets and quick section jump TOCs.

---

## [v1.15.0] — 2026-12-13 16:20 PST

### Added & Enhanced
- **Interactive SAR R-Group Live Workbench & Any-Round Evolution Adoption (`src/scientific/v115Engine.ts`, `src/components/SarRGroupWorkbenchCard.tsx`, `LeadEvolutionPanel.tsx`, `MolecularExplorer.tsx`)**:
  - Added 8 clickable MedChem transformations (`-H → -F`, `-CH3 → -CF3`, `Phenyl → Pyridine/Pyrimidine`, `Amine → Morpholine`, `Me → Cyclopropyl`, `Add Oxetane`, `Amide → Oxadiazole`) displaying side-by-side 2D structure diffs and live `ΔMPO`, `ΔhERG IC50`, `ΔESOL LogS`, `ΔLogD7.4`, and `ΔFIH QD Dose` deltas; added per-round `R1`/`R2`/`R3` adoption controls in `LeadEvolutionPanel`.
- **Clinical Resistance Mutation & Paralog Isoform Selectivity Lab (`src/scientific/v115Engine.ts`, `src/components/ResistanceAndParalogLabCard.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Added target-aware acquired resistance mutation scanning (`Gatekeeper`, `Solvent-Front`, `P-Loop`, `Allosteric / DFG`) predicting `ΔΔG` affinity loss and `IC50` fold-shift alongside close paralog/isoform selectivity windows and mutant-rescuing structural directives.
- **BCS Biopharmaceutics Classification & CMC Formulation Strategy Advisor (`src/scientific/v115Engine.ts`, `src/components/BcsFormulationCard.tsx`, `ClinicalTrialsPreIndCard.tsx`)**:
  - Added FDA Dose Number (`Do`) BCS `I–IV` classification, dual-curve FaSSIF (fasted pH 6.5) vs FeSSIF (fed pH 5.0) SVG dissolution kinetics & food-effect ratio, `ΔpKa ≥ 2` salt/cocrystal counter-ion screening, enabling ASD/micronization/SEDDS oral `F%` uplift predictions, and automatic inclusion in exported Pre-IND Markdown dossiers.
- **Cloud Program Pipeline Workspace & Go / Hold / Kill Decision Board (`firebase-blueprint.json`, `firestore.rules`, `src/scientific/pipelineService.ts`, `src/components/ProgramPipelineCard.tsx`, `ResearchHistoryView.tsx`, `App.tsx`)**:
  - Added Firestore `/programCandidates/{itemId}` collection with hardened Eight-Pillar security rules (deployed & ESLint-verified), enabling `Hit → Lead → PCC → Pre-IND` stage progression, `Go / Hold / Kill` gate decisions, team review notes, 1-click lead promotion from AI Discovery / Workspace, and a cross-program SAR Decision Matrix.

---

## [v1.14.0] — 2026-12-13 09:55 PST

### Added & Enhanced
- **Defect-Driven Multi-Round Autonomous Lead Evolution (`server.ts`, `src/scientific/v114Engine.ts`, `src/components/LeadEvolutionPanel.tsx`)**:
  - Added `POST /api/discovery/evolve` (rate-limited at 12/min per IP) and `LeadEvolutionPanel` inside AI Discovery Autopilot: automatically diagnoses off-target (`hERG` / `SafetyScreen-8`), FIH high-dose, CNS `LogD7.4`, and TPP bottlenecks, drives 3 progressive AI medicinal chemistry evolution rounds (`R0 → R1 → R2 → R3`) with server-side SMILES verification, renders an SVG convergence trajectory chart, and supports 1-click adoption of the best evolved analog.
- **Live ClinicalTrials.gov v2 Pipeline Intelligence & Pre-IND / Markush Dossier (`server.ts`, `src/components/ClinicalTrialsPreIndCard.tsx`, `DiscoveryAutopilotView.tsx`, `ResearchReportView.tsx`)**:
  - Added allowlisted `GET /api/external/trials` proxying `https://clinicaltrials.gov/api/v2/studies` (strict query sanitization, `^NCT\d{6,10}$` validation, 30/min per-IP rate limit) to display Phase I/II/III competitive pipelines alongside a printable Pre-IND Candidate Nomination & Markush IP Claim Summary (`.md` export + Print/Save PDF).
- **Next-Gen Modality Dry-Lab: PROTAC Degrader & ADC Payload-Linker (`src/scientific/v114Engine.ts`, `src/components/ModalityLabCard.tsx`, `PredictionDashboard.tsx`, `DiscoveryAutopilotView.tsx`)**:
  - Added PROTAC bRo5 evaluation (`CRBN`/`VHL` E3 ligands + 4 linker types, AbbVie MPS, ternary cooperativity `α`, `DC50`/`Dmax`, and bell-shaped Hook-Effect SVG degradation curve) and ADC Payload-Linker evaluation (`GGFG-DXd`, `Val-Cit-PABC`, `SMCC` across `DAR 2/4/8`, bystander effect, plasma `t½`, lysosomal release, and ADC therapeutic index).
- **Combination Synergy/DDI Clash Checker & Batch Wet-Lab CSV Parity Benchmark (`src/components/ComboAndBenchmarkCard.tsx`, `PredictionDashboard.tsx`)**:
  - Added Standard-of-Care combination synergy & CYP3A4 DDI / QTc clash evaluation (`Olaparib`, `Sotorasib`, `Osimertinib`, `Donepezil`, `Metformin`) plus a batch experimental CSV parity benchmark computing `R²`, `RMSE`, `MAE`, `Spearman ρ`, and an interactive `±0.5 log` SVG parity scatter plot.

---

## [v1.13.0] — 2026-12-13 09:20 PST

### Added, Enhanced & Fixed
- **Disease-Driven Automated Target Discovery (`server.ts`, `src/scientific/discoveryEngine.ts`)**:
  - Added allowlisted live **Open Targets Platform GraphQL** (`api.platform.opentargets.org`) and **UniProtKB** (`rest.uniprot.org`) enrichment paired with structured **Gemini AI** ranking (`POST /api/discovery/targets`, rate-limited at 12/min per IP) to identify and rank 4 druggable human protein targets for any disease, indication, or pathway with Druggability Score, Evidence Score, Pocket Type, competitive landscape, and real UniProt sequences.
- **De Novo Novel Targeted Drug Design & FTO Patent Novelty Verification (`server.ts`, `src/scientific/discoveryEngine.ts`)**:
  - Added `POST /api/discovery/denovo` generating 4–6 novel small-molecule candidates via Gemini AI (`responseSchema`), followed by strict server-side chemical SMILES verification (`analyzeMolecule`), canonical SMILES deduplication, PAINS/SA Score screening, and deterministic **FTO Patent Novelty** (`1 − max Tanimoto` against 18 approved reference drugs).
- **1-Click 5-Stage Automated Dry-Lab Autopilot & Executive Go/No-Go Dossier (`src/components/DiscoveryAutopilotView.tsx`, `TopBar.tsx`, `CommandPaletteModal.tsx`, `App.tsx`)**:
  - Launched a dedicated lazy-loaded **AI Discovery (`AI 自动发现`)** cockpit executing the end-to-end 5-stage pipeline (`Target Discovery → De Novo + FTO → Full Dry-Lab Battery [ESOL, Tox21, pKa/LogD7.4, hERG/CYP/P-gp, 3D Docking & AF3 ipTM, Mutational Resistance, FIH Human Dose & TI, TPP 6-Gate] → Automatic Lead Optimization Round [Before → After deltas] → SafetyScreen-8 + Synthesis Route + Executive Go/No-Go Dossier`), complete with **1-Click Load into Workspace** and **1-Click Save to Research History**.
- **Off-Target SafetyScreen-8 & Retrosynthetic Feasibility Card (`src/components/OffTargetSynthesisCard.tsx`, `PredictionDashboard.tsx`, `pkaAllometryAndRateLimit.ts`)**:
  - Profiles 8 critical preclinical off-target safety receptors (`hERG`, `5-HT2B`, `BSEP`, `Nav1.5`, `Cav1.2`, `CYP3A4`, `D2R`, `M1`) with predicted `IC50 (µM)` and risk verdicts plus step-by-step retrosynthesis route, overall yield, commercial building-block availability, and estimated `$/g` cost — mounted in both **AI Discovery** and **Prediction Dashboard**.
  - Fixed a case-insensitive aliphatic amine regex in `pkaAllometryAndRateLimit.ts` so lowercase aromatic `ncc` rings (pyridine/pyrazine) are no longer misclassified as basic aliphatic amines.

---

## [v1.12.0] — 2026-12-13 08:45 PST

### Added, Enhanced & Hardened
- **Route-Level Code Splitting, Prediction Sub-Tabs & Global `Cmd/Ctrl+K` Command Palette (`App.tsx`, `TopBar.tsx`, `CommandPaletteModal.tsx`, `PredictionDashboard.tsx`)**:
  - Lazy-loaded heavy secondary views (`MolecularDocking3DView`, `ResearchHistoryView`, `PlatformRoadmapView`, `ProductPage`, `AuthAndAuditView`) via `React.lazy` + `<Suspense>` to keep initial bundle startup fast.
  - Added 5 grouped domain sub-tabs (`Show All`, `Core ADMET & Safety`, `FIH Dose · PK/PD · pKa`, `SAR · Cliffs · Selectivity`, `Wet-Lab · ChEMBL · TPP`) in `PredictionDashboard` and a global `Cmd/Ctrl+K` Quick Command Palette to jump directly to any module, target, or active candidate.
- **Physiological pH 7.4 Ionization (`pKa` / `LogD7.4`) & Cross-Species Allometric PK (`src/scientific/pkaAllometryAndRateLimit.ts`, `PkaLogDAllometryCard.tsx`)**:
  - Added Henderson-Hasselbalch pH 1–12 `LogD` curve profiling (`logD74`, `logD20`, `netChargeAt74`, `ionClass`, permeability alert, detected ionizable motifs) paired with Mouse, Rat, Beagle Dog → Human allometric PK comparison (`CL ∝ BW^0.75`, `Vd`, `t½`, oral `F%`, and equivalent `mg/kg` dose).
- **FIH Human Dose & pKa/LogD7.4 AI Grounding + 1-Click Candidate Loop (`server.ts`, `MolecularExplorer.tsx`, `ChemblBioactivityCard.tsx`)**:
  - Injected predicted human QD/BID daily dose, FIH starting dose, TI margin, clinical feasibility, and `LogD7.4` ionization state into `/api/agent/report` and `/api/agent/chat` grounding prompts, and added 1-click **Add to Candidates** directly inside the Explorer Fragment Sketcher and live ChEMBL bioactivity rows.
- **Production Per-IP Rate Limiting, Security Headers & Audit Snapshot Ops (`server.ts`, `AuthAndAuditView.tsx`)**:
  - Added memory-bounded sliding-window per-IP rate limiting on `/api/agent` (`12/min`), `/api/external` (`30/min`), and `POST /api/access/log` (`60/min`) with standard `X-RateLimit-*` / `Retry-After` headers, disabled `x-powered-by`, and enabled iframe-compatible security response headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).
  - Upgraded Access Audit Console with customizable anomaly thresholds (`5m Burst` & `Multi-IP`) and validated JSON snapshot export/restore (`drugdiscovery-audit-snapshot-v1`, 1 MB size cap).

---

## [v1.11.0] — 2026-12-12 20:20 PST

### Added & Enhanced
- **FIH Human Dose Prediction & Therapeutic Index (TI) Translation (`src/scientific/clinicalDoseAndSketcher.ts`, `HumanDoseCard`, `PredictionDashboard`)**:
  - Predicts human hepatic clearance (`CL_h` via Well-Stirred liver model), plasma unbound fraction (`fu,p`), oral bioavailability (`F%`), elimination half-life (`t½`), QD/BID daily dose (`mg/day`), FDA MABEL starting dose, combined hERG/Tox21 Therapeutic Index (`TI`), clinical feasibility verdict, and 3 sensitivity levers (2× potency, −40% `CL_int`, +15% `F%`), automatically synced with global DMTA wet-lab Ki calibration.
- **2D Atom-Level Risk Highlighting & Interactive MedChem Fragment Sketcher (`Molecule2DViewer`, `MolecularExplorer`)**:
  - Highlights `PAINS`, `CYP` metabolic soft-spot, and `hERG` pharmacophore atoms directly on the 2D SVG chemical structure with toggleable risk layers and hover risk tags, paired with an 8-fragment 1-click MedChem editor (`+F`, `+CF₃`, `+OH`, `+OCH₃`, `+NH₂`, `+CN`, `+Pyr`, `+Morph`), Undo/Reset controls, and live `ΔMW` / `ΔcLogP` / `ΔLogS` delta readouts.
- **Live EBI ChEMBL Experimental Bioactivity Proxy & 26-Column Matrix CSV Export (`server.ts`, `ChemblBioactivityCard`, `PredictionDashboard`)**:
  - Added allowlisted `GET /api/external/chembl` proxy (`www.ebi.ac.uk`) querying published nanomolar `IC50`/`Ki`/`EC50`/`Kd`/`AC50` measurements with 1-click **Feed Calibration** and **Inspect 2D**, plus formula-safe 26-column candidate matrix CSV export covering FIH dose, TI, hERG, CYP3A4 DDI, P-gp, ESOL, Tox21, and Docking.
- **Access Audit Analytics, Anomaly Detection & Admin Researcher Directory (`AuthAndAuditView`, `server.ts`, `accessService.ts`)**:
  - Added 12-hour UTC trend chart, device and timezone distribution breakdowns, anomaly detection alerts (5-min traffic burst, bot/CLI UAs, multi-IP accounts), date-range filters, and an Admin-only Registered Researcher Directory reading bounded Cloud Firestore `/users` (`limit(50)`).

---

## [v1.10.0] — 2026-12-12 18:55 PST

### Added & Hardened
- **Dedicated Sign-In Portal & Researcher Account Center (`src/components/AuthAndAuditView.tsx`, `TopBar.tsx`, `App.tsx`)**:
  - Added a dedicated `'auth'` navigation view reachable from the TopBar (`Sign In / Access Logs`) across all screen sizes, displaying live server-detected visitor IP, browser/OS, server timestamp, and session ID alongside 1-click Google Sign-In, optional guest display labels, and synced researcher profiles (`UID`, verified email badge, role badge, last login IP, login count).
- **Server-Authoritative Visitor IP, Timestamp & Event Tracking APIs (`server.ts`, `src/scientific/accessLogUtils.ts`, `src/scientific/accessService.ts`)**:
  - Enabled Express `trust proxy` and added `GET /api/access/whoami`, `POST /api/access/log`, and `GET /api/access/logs` with pure IP normalization, User-Agent parsing, automatic `page_visit` / `tab_switch` / `login` / `logout` recording, cryptographic RS256 Firebase ID token verification, 3-tier privacy scoping (`admin` / `user` / `session`), and spreadsheet-formula-safe CSV export.
- **Hardened Cloud Firestore RBAC & Audit Rules (`firestore.rules`, `firebase-blueprint.json`, `security_spec.md`, `firestore.rules.test.ts`)**:
  - Added `/users/{userId}`, `/accessLogs/{logId}`, and `/admins/{adminUid}` collections enforcing verified-email admin RBAC, strict PII isolation, role self-escalation blocking, monotonic `loginCount` increments, bounded list queries, and append-only audit trails validated with zero ESLint errors.

---

## [v1.9.0] — 2026-12-12 18:25 PST

### Added & Enhanced
- **Preclinical Cardiac Safety (hERG), CYP DDI Inhibition & P-gp Efflux (`src/scientific/preclinicalEngine.ts`, `SafetyPharmacologyCard`, `PredictionDashboard`)**:
  - Quantifies predicted hERG K+ channel `IC50 (µM)`, 50 mg QD free-plasma `Cmax` safety margin (`IC50 / Cmax_free`), QTc prolongation risk band, hERG pharmacophore alerts, 4-isoform CYP450 DDI inhibition probabilities (`CYP3A4`, `CYP2D6`, `CYP2C9`, `CYP1A2`), P-gp efflux ratio (`ER`), predicted brain `Kp,uu`, and CNS penetration verdict.
- **Bioisostere & Core Scaffold Hopping Engine (`computeBioisostereHops`, `BioisostereHopCard`, `MolecularExplorer`)**:
  - Generates SMILES-validated bioisostere & core replacements (Phenyl → Pyridine/Pyrimidine/sp³ Cycloalkyl, Acid → 1H-Tetrazole, Amide → 1,2,4-Oxadiazole, Chloro-Aryl → Fluoro-Pyridine, Amine/Ether → Morpholine), quantifying Patent Novelty (`1 − Tanimoto`), `ΔLogS`, `ΔFsp³`, `ΔSA`, `ΔhERG IC50`, and `ΔDocking ΔG` with 1-click **Inspect Hop** and **+ Add Candidate**.
- **FEP Relative Binding Free Energy Perturbation Network & Pocket WaterMap (`computeFepAndWaterMap`, `FepWaterMapCard`, `MolecularDocking3DView`)**:
  - Builds an interactive closed-cycle SVG `ΔΔG` perturbation network across the candidate series with 3-cycle thermodynamic closure validation (`|ΣΔΔG|`) and WaterMap-style pocket hydration diagnostics (`UNHAPPY_DISPLACEABLE` vs `CONSERVED_BRIDGE`) with affinity displacement tips.
- **Target Product Profile (TPP) Go/No-Go Compliance Matrix & AI Report Grounding (`evaluateTppCompliance`, `TppComplianceCard`, `ResearchReportView`, `server.ts`)**:
  - Evaluates all candidates across 6 traffic-light gates (`Potency`, `Oral F% / P-gp`, `hERG / Tox21`, `Solubility`, `SA / PAINS`, `QED`) under 3 selectable presets (`Oral FIC`, `CNS BIC`, `Fast-Follow`) with explicit veto attribution, synced into the Research Report DMTA banner and `/api/agent/report` grounding payload.

---

## [v1.8.0] — 2026-12-12 17:35 PST

### Added & Enhanced
- **Global DMTA Wet-Lab Cross-Module State Sync & Cloud Firestore Persistence (`App.tsx`, `PkPdSimulatorCard`, `ResearchReportView`, `server.ts`, `historyService.ts`, `firestore.rules`, `firebase-blueprint.json`)**:
  - Lifted experimental wet-lab assay feedback (`WetLabMeasurement[]`) to global state with automatic localStorage + Cloud Firestore `/researchRuns/{runId}/assayFeedback/{entryId}` append-only persistence and `.json` Research Project Bundle round-tripping.
  - Feeds measured `IC50/Ki` and `LogS` directly into `simulateOralPkPd` (displaying a live **Wet-Lab Calibrated** badge on Oral PK/PD curves) and injects calibrated RMSE/residual telemetry into `/api/agent/report` synthesis and the Research Report DMTA sync banner.
- **Indication-Driven MPO Scoring & Real-Time Weight Optimizer (`src/scientific/medicinalChemistry.ts`, `MpoOptimizerCard`, `PredictionDashboard`)**:
  - Added 4 medicinal chemistry target-product-profile presets (`Peripheral Oral`, `CNS Penetrant`, `Covalent Kinase`, `Safety-First`) and 4 real-time weight sliders (`Solubility`, `Safety`, `Drug-Likeness`, `Potency`) that dynamically re-rank candidates across all views via `applyMpoScoring`.
- **Matched Molecular Pairs (MMP) & Activity Cliff (SALI) Analyzer (`computeMmpActivityCliffs`, `MmpActivityCliffCard`, `PredictionDashboard`)**:
  - Pairs structurally related candidates using Morgan Tanimoto similarity, computes SALI indices, classifies `ACTIVITY_CLIFF` / `SMOOTH_SAR` / `SCAFFOLD_HOP`, and highlights structural delta hints alongside `ΔScore`, `ΔΔG`, and `ΔLogS`.
- **PoseView-Style 2D Protein-Ligand Interaction Diagram & CYP3A4/2D6 Metabolic Soft-Spot Blocker (`InteractionDiagram2DCard`, `CypSoftSpotCard`)**:
  - Added interactive 2D protein-ligand contact schematic (H-bonds, hydrophobic contacts, π-π stacking, salt bridges) with 1-click `.svg` download in **3D Docking Studio**.
  - Added CYP3A4/2D6 metabolic soft-spot detection with validated blocked analog SMILES (e.g., aryl fluorination, N-dealkylation blocking, O-dealkylation stabilization) and 1-click **Inspect Blocked Analog** in **Molecular Explorer**.

---

## [v1.7.0] — 2026-12-12 17:20 PST

### Added
- **Synthetic Accessibility (SA Score 1–10), Fsp³, PAINS/Brenk Filter & Retrosynthesis Disconnection (`src/scientific/dmtaEngine.ts`, `SynthesisPainsCard`, `MolecularExplorer`)**:
  - Computes Ertl-inspired SA Score (`1.0–10.0`), `Fsp³` sp³ carbon fraction, stereocenter count, deterministic PAINS/Brenk structural alerts (including both SMILES orientations for α,β-unsaturated Michael acceptors, catechols, rhodanines, nitroaromatics, hydrazones, and polyhalogenated lipophiles), and proposed retrosynthetic disconnection routes with commercial precursor sketches and single-molecule `.sdf` export.
- **DMTA Wet-Lab Assay Feedback & Online Bayesian Kernel Calibration (`WetLabCalibrationCard`, `PredictionDashboard`)**:
  - Accepts experimental wet-lab `IC50/Ki (nM)`, `LogS`, and `Tox %` measurements (with 1-click sample assay loader), computes live affinity/solubility RMSE, propagates residuals across unmeasured candidates via Morgan Tanimoto similarity kernels, dynamically shrinks 90% conformal uncertainty intervals, and selects Wave 2 experimental priorities.
- **Preclinical Oral PK/PD Plasma Curve & 24h Target Occupancy Simulator (`PkPdSimulatorCard`, `PredictionDashboard`)**:
  - 1-compartment oral absorption/clearance PK/PD simulator supporting `25 / 50 / 100 / 200 mg` × `QD / BID` dosing regimens, dual-axis 24-hour SVG plasma free concentration $C_{\text{free}}(t)$ + Target Occupancy (`TO%`) curves, oral bioavailability (`F%`), half-life (`t½`), `Hours > IC90`, and Safety Margin verdict.
- **Standard `.pdb` & `.sdf` Structural Export + Cloud Firestore Persistence Upgrade (`src/scientific/chemExport.ts`, `MolecularDocking3DView`, `historyService.ts`, `firestore.rules`, `firebase-blueprint.json`)**:
  - One-click export of PyMOL/ChimeraX-compatible docked protein-ligand `.pdb` complexes (Chain A pocket residues + Chain L `HETATM` + `CONECT` records) and batch multi-record `.sdf` V2000 libraries annotated with ESOL, Tox21, Docking ΔG, and AF3 `ipTM`.
  - Upgraded `firestore.rules`, `firebase-blueprint.json`, `firestore.rules.test.ts`, and `historyService.ts` to strictly validate and persist `reasoningMode`, bounded `reasoningTrace` (`<= 6`), and `redTeamCritique` in Cloud Firestore.

---

## [v1.6.0] — 2026-12-11 21:38 PST

### Added
- **Adversarial Red-Team Critic & Pro/Con Evidence Matrix (`src/scientific/advancedInference.ts`, `RedTeamAuditCard`, `server.ts`)**:
  - Cross-audits AF3 `ipTM`, 90% conformal uncertainty, Applicability Domain, Boltzmann pose dominance, Tox21 alerts, and covalent warhead flags to detect cross-model contradictions and issue a calibrated `GO` / `CONDITIONAL_GO` / `NO_GO` decision gate with wet-lab falsification checklists.
  - Extended `/api/agent/report` grounding & structured schema with `redTeamCritique` (`decisionGate`, `counterArguments`, `unresolvedRisks`, `criticalAssayGate`).
- **Bayesian Active Learning & Expected Information Gain (`ActiveLearningCard`, `PredictionDashboard`)**:
  - Computes exact Gaussian Expected Improvement (`EI`), Upper Confidence Bound (`UCB`), Morgan structural novelty, and Information Value (`0–100`), classifying candidates into `EXPLOIT`, `EXPLORE`, or `DEFER` and recommending a **Minimal Next-Wave Assay Panel** with projected uncertainty reduction.
- **Target Pocket Mutational Resistance Inference (`MutationalResistanceCard`, `MolecularDocking3DView`)**:
  - Simulates clinical and hereditary binding-pocket hotspot mutations across `GCK`, `EGFR` (`T790M`/`C797S`/`L858R`), `BRAF`, `KRAS`, `Mpro`, `PPARG`, `GLP1R`, and live UniProt targets, calculating `ΔΔG_mut`, 298 K `Ki` fold-change, `ΔipTM`, and candidate Mutational Robustness Scores.
- **Multi-Step Beam-Search Lead Optimization (`BeamSearchOptimizerCard`, `MolecularExplorer`)**:
  - Chains two complementary medicinal chemistry R-group transformations (`Parent → Gen 1 → Gen 2`, beam width = 3), prunes Lipinski regressions, and ranks top Pareto trajectories by `ΔScore`, `ΔLogS`, `ΔTox21`, `ΔDocking ΔG`, and `ΔipTM` with one-click Inspect & Add to Workspace actions.

---

## [v1.5.0] — 2026-12-11 21:15 PST

### Added
- **AlphaFold 3-Style Protein-Ligand Complex Interface Inference (`src/scientific/inferenceEngine.ts`, `MolecularDocking3DView`)**:
  - Computes protein-ligand interface `ipTM`, `pTM`, exact AF3 Ranking Confidence (`0.8 × ipTM + 0.2 × pTM − clashPenalty`), pocket volume fill ratio, induced-fit conformational strain (`kcal/mol`), strain-adjusted effective ΔG, and **298 K Boltzmann Pose Ensemble Probabilities** (`P_i = exp(−ΔG_i/RT) / Z`).
  - Added the **Boltzmann P(298K)** column to the 3D docking pose ranking table and a dedicated AF3 Complex Inference diagnostic panel in 3D Docking Studio.
- **Multi-Model Calibrated Confidence & 90% Conformal Uncertainty Intervals (`InferenceDiagnosticsCard`, `PredictionDashboard`)**:
  - Fuses 4 independent reliability pillars (`Structural AF3 ipTM`, `Chemical Applicability Domain`, `Thermodynamic Pose Dominance`, `Safety Consensus`) into a 0–100% calibrated confidence score with 90% conformal intervals for 3D Docking ΔG and ESOL LogS plus active scientific guardrails (`low_pocket_plddt`, `ood_scaffold`, `competing_poses`, `high_strain`, `covalent_override`, `high_confidence`).
- **Explainable AI (XAI) Score Attribution & Counterfactual Sensitivity Inference**:
  - Added SHAP-like signed factor decomposition from a `50.0` baseline across 6 biophysical/ML components (calibrated to sum exactly to `compositeScore`) rendered as diverging horizontal bars.
  - Added 4 counterfactual `"What-If"` optimization sensitivity levers (`improve_solubility`, `reduce_tox_risk`, `boost_qed`, `stabilize_pocket`) highlighting the `#1 Bottleneck` and projected score gain.
- **Gemini Deep Thinking Mode (`ThinkingLevel`) & Auditable 4-Stage Chain-of-Evidence (`server.ts`, `ResearchReportView`)**:
  - Enabled `@google/genai` `ThinkingLevel.HIGH` (Deep Thinking) vs `ThinkingLevel.MEDIUM` (Standard) toggle in Research Report (safely omitting `thinkingConfig` on fallback models).
  - Grounded `/api/agent/report` and `/api/agent/chat` with quantitative AF3 `ipTM`, conformal intervals, Boltzmann dominance, and counterfactual bottleneck signals, returning an auditable 4-stage `reasoningTrace`.

---

## [v1.4.0] — 2026-12-11 21:05 PST

### Added
- **Hardened Live Biomedical Database Proxy APIs (`PubChem`, `UniProtKB`, `NCBI PubMed`)**:
  - Added `GET /api/external/pubchem`, `GET /api/external/uniprot`, and `GET /api/external/pubmed` in `server.ts` with strict outbound host allowlisting, input sanitization, 8-second timeouts, and response-size caps.
  - Added collapsible **Live PubChem / UniProt Lookup** panel in the Research Workspace to import verified compound SMILES or load any human reviewed UniProtKB protein target end-to-end across predictions, 3D docking, and Gemini Agent synthesis.
  - Added **Live NCBI PubMed Supplement** retrieval inside the Research Report RAG section.
- **Lead Optimization · R-Group Modification Simulator (`MolecularExplorer`)**:
  - Added deterministic medicinal chemistry R-group transformations (`-F`, `-OH`, `-CH3`, `-OCH3`, `-CF3`, `-CONH2`, `Cl→F`, `Acid→Amide`) computing exact `ΔMW`, `ΔcLogP`, `ΔESOL LogS`, `ΔQED`, `ΔTox21 Risk`, and `ΔDocking ΔG` against the parent scaffold with one-click inspect and workspace addition.
- **Multi-Target Cross-Selectivity Matrix (`PredictionDashboard`)**:
  - Added an interactive `Molecules × Targets` binding affinity heatmap with customizable target comparison panels, calculating on-target vs. strongest off-target `Selectivity ΔΔG` and flagging high-selectivity leads or off-target binding alerts.
- **Academic PDF Print Layout & Standardized JSON Project Bundle Export/Import**:
  - Added `@media print` academic report styling and **Print / Save PDF** trigger in Research Report.
  - Added schema-versioned (`1.4.0`) `.json` **Research Project Bundle** export and validated import across Research Report and Research History views.

---

## [v1.3.1] — 2026-12-11 20:46 PST

### Added
- **Dedicated Product & Release Timeline Page (`产品档案` / `プロダクト` / `Product`)**:
  - Added as the final tab in the main navigation bar (and linked directly from the clickable footer version badge).
  - Displays product overview KPIs, core capability pillars with direct module links, interactive release category filtering, real-time keyword search, a vertical chronological timeline (`v1.0.0` → `v1.3.1`) with timestamps and structured change badges (`Added` / `Enhanced` / `Validated`), and one-click full Markdown `CHANGELOG` export.

---

## [v1.3.0] — 2026-12-11 20:38 PST

### Added
- **AlphaFold DB v4 Structural Confidence & PAE Visualization (3D Docking Studio)**:
  - Added a 3D color mode toggle switching between **AlphaFold pLDDT Confidence** (`>90`, `70–90`, `50–70`, `<50`) and **Pocket Role Coloring** across both Three.js protein ribbons and pocket residue nodes/labels.
  - Added an interactive **16×16 Predicted Aligned Error (PAE, Å)** heatmap with hover residue-pair error readouts and domain-level pLDDT breakdown.
  - Added direct official structure database links to **AlphaFold DB**, **UniProt**, and **RCSB PDB** for every target.
- **Multi-Objective Pareto Front Optimization (Prediction Dashboard)**:
  - Added an exact non-dominated **Pareto Frontier** engine and interactive SVG scatter plot over **ESOL Solubility (LogS)**, **QED Drug-Likeness**, and **Safety (1 − Tox21 Risk)** with 3 projection modes (`LogS × QED`, `LogS × Safety`, `QED × Safety`) and click-to-sync candidate inspection.
- **Morgan Fingerprint Tanimoto Similarity Matrix & Scaffold Clustering (SAR)**:
  - Added a pairwise 2048-bit **Morgan Tanimoto** similarity heatmap, adjustable single-linkage **Scaffold Clustering** (`0.25 / 0.35 / 0.50`), and interactive matched-pair **SAR Property Delta** comparison (`ΔMW`, `ΔcLogP`, `ΔESOL LogS`, `ΔQED`, `ΔTox21`, `ΔScore`) with Property Cliff alerts.
- **Cross-Target & Live-Snapshot History Comparison**:
  - Upgraded the **History Comparison** view to allow direct side-by-side comparison against the **Current Active Workspace Run** as well as any two saved snapshots.
  - Added shared-candidate rank-shift tracking, automatic **Cross-Target Top-3 Lead Leaderboard** comparison (e.g., `GCK` vs `PPARG`), **Gemini AI Report & RAG Evidence Coverage Diff**, and one-click **Markdown Comparison Export**.
- **In-App Version Up Notes & Release Badge (`v1.3.0`)**:
  - Added a trilingual (`中文` / `日本語` / `English`) Version Up Note history panel in the Platform view and version display in the application footer.

---

## [v1.2.0] — 2026-12-11

### Added
- **Hereditary Type 2 Diabetes (T2DM) Target Suite**:
  - Added 3 GWAS/MODY-validated T2DM protein targets: **GCK Glucokinase** (`UniProt P35557 / PDB 4IXC`), **PPAR-γ Pro12Ala** (`UniProt P37231 / PDB 2PRG`), and **GLP-1R** (`UniProt P43220 / PDB 6XOX`).
  - Added 10 verified PubChem canonical SMILES candidate ligands (`Dorzagliatin`, `Piragliatin`, `TTP399`, `Globalagliatin`, `Pioglitazone`, `Rosiglitazone`, `Telmisartan`, `Danuglipron`, `TT-OAD2 Core`, `Boc5 Analog`), 4 PubMed RAG documents, and target-specific 3D binding pocket residues.
  - Set `GCK (Glucokinase)` as the default active research workspace study.

---

## [v1.1.0] — 2026-12-11

### Added
- **Trilingual Support (`中文` / `日本語` / `English`)**: Instant single-button locale switcher across all views, datasets, and Gemini prompts.
- **Cloud Firestore Research History & Auth**: Owner-scoped Firestore persistence (`firestore.rules` + Google Sign-In) with local archive fallback and A-vs-B comparison.
- **Advanced Scientific Modules**: Batch CSV/TSV/SMILES importer, Three.js WebGL 3D Molecular Docking Studio, and multi-turn Grounded Scientific Agent Chat.
- **GCP & Python AI4S Engineering Assets**: Added `Dockerfile`, `deploy/cloudrun-deploy.sh`, `deploy/bigquery_schema.sql`, and `python_ai4s/` (FastAPI + RDKit + DeepChem + Google ADK).

---

## [v1.0.0] — 2026-12-11

### Added
- Initial release of **旺财工作室 · DrugDiscovery AI Platform**: Multi-Agent research workspace, deterministic 2D SMILES parser & RDKit-compatible descriptors, ESOL/Tox21/ADMET prediction dashboard, PubMed/ChEMBL Scientific RAG, and Gemini-synthesized research reports.
