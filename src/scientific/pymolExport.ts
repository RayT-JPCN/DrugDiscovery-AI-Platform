import type { DockingSimulationResult, PocketResidue3D } from './docking';
import type { ProteinTarget } from './types';

export interface PlipResidueComparisonRow {
  residueId: string;
  residueLabel: string;
  role: PocketResidue3D['role'];
  interactionType: PocketResidue3D['interactionType'];
  primaryDistanceA: number;
  secondaryDistanceA: number | null;
  deltaDistanceA: number | null;
  strongerBinder: 'primary' | 'secondary' | 'tie' | null;
  clinicalNoteZh: string;
  clinicalNoteEn: string;
}

export interface PlipComparisonSummary {
  primaryName: string;
  secondaryName: string | null;
  deltaAffinityKcal: number | null;
  rows: PlipResidueComparisonRow[];
  takeawayZh: string;
  takeawayEn: string;
}

function getResidueClinicalNote(
  targetSymbol: string,
  residueLabel: string,
  role: PocketResidue3D['role']
): { zh: string; en: string } {
  const sym = targetSymbol.toUpperCase();
  const label = residueLabel.toUpperCase();

  if (sym.includes('GCK')) {
    if (label.includes('ARG63')) {
      return {
        zh: 'GCK 变构口袋核心氢键锚点；适度距离维持生理 S0.5，过紧易锁死激活态',
        en: 'Core GCK allosteric H-bond anchor; balanced contact preserves physiological S0.5',
      };
    }
    if (label.includes('TYR214') || label.includes('TYR215')) {
      return {
        zh: '变构开关芳香堆叠残基；调控低糖 4 mM 下 Hill 协同系数 nH',
        en: 'Allosteric switch aromatic stack regulating Hill cooperativity nH at 4 mM glucose',
      };
    }
    if (label.includes('VAL455') || label.includes('ALA456') || label.includes('MET210')) {
      return {
        zh: 'α13 螺旋构象闭合通道；芳基砜过度挤压易导致持续低血糖风险',
        en: 'α13-helix conformational gate; excessive sulfone locking drives hypoglycemia liability',
      };
    }
  }

  if (sym.includes('EGFR')) {
    if (label.includes('MET793')) {
      return {
        zh: 'ATP 铰链区主链氢键，决定激酶核心结合亲和力',
        en: 'ATP-pocket hinge backbone H-bond governing core kinase affinity',
      };
    }
    if (label.includes('CYS797')) {
      return {
        zh: '不可逆共价迈克尔加成靶点（<3.6 Å 有利于三代突变选择性共价捕获）',
        en: 'Irreversible Michael-addition target (<3.6 Å favors 3rd-gen mutant covalent capture)',
      };
    }
    if (label.includes('THR790') || label.includes('MET790')) {
      return {
        zh: '守门员残基（Gatekeeper）；T790M 突变产生位阻，考验三代骨架绕行能力',
        en: 'Gatekeeper residue; T790M steric bulk distinguishes 3rd-gen from 1st-gen scaffolds',
      };
    }
  }

  if (sym.includes('KRAS')) {
    if (label.includes('CYS12')) {
      return {
        zh: 'KRAS G12C 突变体共价弹头结合位点，锁定非活性 GDP 构象',
        en: 'KRAS G12C covalent warhead engagement site locking inactive GDP-bound state',
      };
    }
  }

  if (sym.includes('MPRO')) {
    if (label.includes('CYS145') || label.includes('HIS41')) {
      return {
        zh: 'Mpro 催化二联体核心残基，可逆共价腈/内酰胺锚定决定抗病毒活性',
        en: 'Mpro catalytic dyad residue governing reversible nitrile / P1 lactam antiviral potency',
      };
    }
  }

  if (role === 'covalent') {
    return {
      zh: '共价反应残基，距离越接近共价捕获窗口（<3.5 Å）反应动力学越优',
      en: 'Covalent target residue; closer approach (<3.5 Å) accelerates covalent capture',
    };
  }
  if (role === 'hinge') {
    return {
      zh: '主链铰链锚定残基，稳定配体在活性口袋内的基础取向',
      en: 'Pocket hinge anchor stabilizing core ligand orientation',
    };
  }
  if (role === 'catalytic') {
    return {
      zh: '催化功能关键残基，直接参与底物转换或变构信号传导',
      en: 'Catalytic/functional key residue directly modulating target activity',
    };
  }
  return {
    zh: '疏水/极性子袋稳定残基，决定结合自由能与靶点选择性',
    en: 'Hydrophobic/polar subpocket contact shaping binding free energy and selectivity',
  };
}

export function computePocketPlipComparison(
  primary: DockingSimulationResult,
  secondary: DockingSimulationResult | null,
  target: ProteinTarget
): PlipComparisonSummary {
  const secByLabel = new Map<string, PocketResidue3D>();
  if (secondary) {
    for (const r of secondary.residues) {
      secByLabel.set(r.label.toUpperCase(), r);
    }
  }

  const rows: PlipResidueComparisonRow[] = primary.residues.map((res) => {
    const sec = secByLabel.get(res.label.toUpperCase()) ?? null;
    const delta = sec ? Number((sec.distanceAngstrom - res.distanceAngstrom).toFixed(2)) : null;
    let strongerBinder: PlipResidueComparisonRow['strongerBinder'] = null;
    if (delta !== null) {
      if (Math.abs(delta) < 0.08) strongerBinder = 'tie';
      else strongerBinder = delta > 0 ? 'primary' : 'secondary';
    }
    const note = getResidueClinicalNote(target.symbol, res.label, res.role);
    return {
      residueId: res.id,
      residueLabel: res.label,
      role: res.role,
      interactionType: res.interactionType,
      primaryDistanceA: Number(res.distanceAngstrom.toFixed(2)),
      secondaryDistanceA: sec ? Number(sec.distanceAngstrom.toFixed(2)) : null,
      deltaDistanceA: delta,
      strongerBinder,
      clinicalNoteZh: note.zh,
      clinicalNoteEn: note.en,
    };
  });

  const deltaAffinityKcal = secondary
    ? Number((primary.bestAffinityKcalMol - secondary.bestAffinityKcalMol).toFixed(2))
    : null;

  let takeawayZh = `当前展示 ${primary.moleculeName} 在 ${target.symbol}（PDB ${target.pdbId}）活性口袋的 ${rows.length} 个关键 PLIP 残基作用距离。选择对比配体后可量化双分子在关键位点的距离差异。`;
  let takeawayEn = `Showing ${rows.length} key PLIP pocket residue contacts for ${primary.moleculeName} in ${target.symbol} (PDB ${target.pdbId}). Select a comparison ligand to quantify per-residue distance shifts.`;

  if (secondary && deltaAffinityKcal !== null) {
    const primaryTighterCount = rows.filter((r) => r.strongerBinder === 'primary').length;
    const secondaryTighterCount = rows.filter((r) => r.strongerBinder === 'secondary').length;
    takeawayZh = `${primary.moleculeName}（${primary.bestAffinityKcalMol.toFixed(2)} kcal/mol）与 ${secondary.moleculeName}（${secondary.bestAffinityKcalMol.toFixed(2)} kcal/mol）双配体叠加对比：ΔΔG = ${deltaAffinityKcal >= 0 ? '+' : ''}${deltaAffinityKcal.toFixed(2)} kcal/mol；${primary.moleculeName} 在 ${primaryTighterCount} 个关键残基处距离更近，${secondary.moleculeName} 在 ${secondaryTighterCount} 个残基处更紧凑。`;
    takeawayEn = `Dual-ligand overlay (${primary.moleculeName} ${primary.bestAffinityKcalMol.toFixed(2)} vs ${secondary.moleculeName} ${secondary.bestAffinityKcalMol.toFixed(2)} kcal/mol): ΔΔG = ${deltaAffinityKcal >= 0 ? '+' : ''}${deltaAffinityKcal.toFixed(2)} kcal/mol; ${primary.moleculeName} is closer at ${primaryTighterCount} key residues vs ${secondaryTighterCount} for ${secondary.moleculeName}.`;
  }

  return {
    primaryName: primary.moleculeName,
    secondaryName: secondary?.moleculeName ?? null,
    deltaAffinityKcal,
    rows,
    takeawayZh,
    takeawayEn,
  };
}

function sanitizePymolName(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '_').replace(/_+/g, '_').slice(0, 32);
  return cleaned || fallback;
}

function extractResidueNumber(label: string): string | null {
  const match = label.match(/(\d{1,5})/);
  return match ? match[1] : null;
}

function buildLigandPdbBlock(
  docking: DockingSimulationResult,
  resName: string,
  chainId: string,
  poseIndex: number
): string[] {
  const pose =
    docking.poses.find((p) => p.poseIndex === poseIndex) ?? docking.poses[0];
  const [ox, oy, oz] = pose?.offset ?? [0, 0, 0];
  const lines: string[] = [];
  docking.atoms3D.forEach((atom, i) => {
    const serial = String(i + 1).padStart(5, ' ');
    const el = atom.element.slice(0, 2).toUpperCase();
    const atomName = `${el}${i + 1}`.slice(0, 4).padEnd(4, ' ');
    const x = (atom.x + ox).toFixed(3).padStart(8, ' ');
    const y = (atom.y + oy).toFixed(3).padStart(8, ' ');
    const z = (atom.z + oz).toFixed(3).padStart(8, ' ');
    lines.push(
      `HETATM${serial} ${atomName} ${resName.padEnd(3, ' ')} ${chainId}   1    ${x}${y}${z}  1.00 20.00          ${el.padStart(2, ' ')}`
    );
  });
  lines.push('END');
  return lines;
}

/**
 * Generates a self-contained, publication-ready PyMOL (.pml) script
 * supporting single-ligand or dual-ligand pocket overlay with PLIP residue contacts.
 */
export function buildPymolScript(
  primary: DockingSimulationResult,
  secondary: DockingSimulationResult | null,
  target: ProteinTarget,
  poseIndex = 1
): string {
  const pdbCode = (target.pdbId || primary.pdbId || '4IXC').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || '4IXC';
  const primaryObj = `lig_${sanitizePymolName(primary.moleculeName, 'primary')}`;
  const secondaryObj = secondary
    ? `lig_${sanitizePymolName(secondary.moleculeName, 'overlay')}`
    : null;

  const residueNumbers = primary.residues
    .map((r) => extractResidueNumber(r.label))
    .filter((n): n is string => Boolean(n));
  const resiSelector = residueNumbers.length > 0 ? residueNumbers.join('+') : '1-50';

  const primaryPdbLines = buildLigandPdbBlock(primary, 'LG1', 'L', poseIndex);
  const secondaryPdbLines = secondary
    ? buildLigandPdbBlock(secondary, 'LG2', 'M', 1)
    : [];

  const scriptLines: string[] = [
    `# ==============================================================================`,
    `# PyMOL Binding-Mode Visualization Script (.pml)`,
    `# Target: ${target.symbol} (${target.name}) | PDB: ${pdbCode} | UniProt: ${target.uniprotId}`,
    `# Primary Ligand: ${primary.moleculeName} (Pose #${poseIndex}, ${primary.bestAffinityKcalMol.toFixed(2)} kcal/mol, Ki ~ ${primary.estimatedKiNm.toFixed(1)} nM)`,
    ...(secondary
      ? [
          `# Overlay Comparator: ${secondary.moleculeName} (${secondary.bestAffinityKcalMol.toFixed(2)} kcal/mol, Ki ~ ${secondary.estimatedKiNm.toFixed(1)} nM)`,
        ]
      : []),
    `# ==============================================================================`,
    ``,
    `reinitialize`,
    `bg_color white`,
    `set ray_opaque_background, on`,
    `set antialias, 2`,
    `set orthoscopic, on`,
    `set dash_gap, 0.25`,
    `set dash_radius, 0.06`,
    ``,
    `# 1. Fetch experimental target structure from RCSB PDB`,
    `fetch ${pdbCode}, ${sanitizePymolName(target.symbol, 'target')}, async=0`,
    `remove solvent`,
    `hide everything`,
    `show cartoon, polymer`,
    `color slate, polymer`,
    `set cartoon_transparency, 0.35, polymer`,
    ``,
    `# 2. Highlight key binding-pocket residues (PLIP contacts)`,
    `select pocket_key_residues, polymer and resi ${resiSelector}`,
    `show sticks, pocket_key_residues`,
    `util.cbaw pocket_key_residues`,
    `label pocket_key_residues and name CA, "%s%s" % (resn, resi)`,
    `set label_size, 14`,
    `set label_color, gray20`,
    ``,
    `# 3. Load docked primary ligand coordinates`,
    `python`,
    `from pymol import cmd`,
    `primary_pdb = """\\`,
    ...primaryPdbLines,
    `"""`,
    `cmd.read_pdbstr(primary_pdb, "${primaryObj}")`,
  ];

  if (secondary && secondaryObj) {
    scriptLines.push(
      `secondary_pdb = """\\`,
      ...secondaryPdbLines,
      `"""`,
      `cmd.read_pdbstr(secondary_pdb, "${secondaryObj}")`
    );
  }

  scriptLines.push(
    `python end`,
    ``,
    `# 4. Style docked ligands (Primary = Cyan carbons; Overlay = Amber/Orange translucent)`,
    `show sticks, ${primaryObj}`,
    `set stick_radius, 0.18, ${primaryObj}`,
    `util.cbac ${primaryObj}`,
    ...(secondaryObj
      ? [
          `show sticks, ${secondaryObj}`,
          `set stick_radius, 0.15, ${secondaryObj}`,
          `color tv_orange, ${secondaryObj} and elem C`,
          `set stick_transparency, 0.25, ${secondaryObj}`,
        ]
      : []),
    ``,
    `# 5. Annotate PLIP key residue interaction distances`,
    ...primary.residues.map((res) => {
      const resNum = extractResidueNumber(res.label);
      const distName = `plip_${sanitizePymolName(res.label, res.id)}`;
      const color =
        res.interactionType === 'Covalent'
          ? 'brightorange'
          : res.interactionType === 'H-Bond'
            ? 'marine'
            : res.interactionType === 'Pi-Stacking'
              ? 'violet'
              : 'forest';
      if (!resNum) {
        return `# ${res.label} (${res.interactionType}): ${res.distanceAngstrom.toFixed(2)} A`;
      }
      return [
        `# ${res.label} (${res.interactionType}, predicted ${res.distanceAngstrom.toFixed(2)} A)`,
        `distance ${distName}, ${primaryObj}, (polymer and resi ${resNum}), 4.2`,
        `color ${color}, ${distName}`,
      ].join('\n');
    }),
    ``,
    `# 6. Camera framing for publication figure`,
    `orient ${primaryObj}`,
    `zoom (${primaryObj} or pocket_key_residues), 5`,
    `# Uncomment below to render high-resolution PNG:`,
    `# ray 1800, 1200`,
    `# png ${sanitizePymolName(target.symbol, 'target')}_${primaryObj}.png, dpi=300`,
    ``
  );

  return scriptLines.join('\n');
}
