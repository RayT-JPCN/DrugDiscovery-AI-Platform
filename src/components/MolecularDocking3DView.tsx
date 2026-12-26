import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Activity, Camera, ChevronDown, ChevronUp, Database, Download, Layers, Pause, Play, RotateCcw, Upload, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { ANALYTICS_TRANSLATIONS } from '../i18n/analyticsTranslations';
import { V15_TRANSLATIONS } from '../i18n/v15Translations';
import { V17_TRANSLATIONS } from '../i18n/v17Translations';
import { V117_COPY } from '../i18n/v117Translations';
import { V118_COPY } from '../i18n/v118Translations';
import { getLocalizedTarget, localizeCandidateName } from '../i18n/localizedDatasets';
import {
  ALPHAFOLD_BAND_COLORS,
  buildAlphaFoldProfile,
} from '../scientific/analytics';
import {
  runMolecularDocking,
  type DockingSimulationResult,
  type PocketResidue3D,
} from '../scientific/docking';
import {
  computeDualLigandOverlayMetrics,
  extract3DPharmacophoreFeatures,
  type PharmacophoreFeature3D,
} from '../scientific/v117Engine';
import { simulateMdTrajectory100Ns } from '../scientific/v118Engine';
import { computeComplexInference } from '../scientific/inferenceEngine';
import { exportCandidatesSdf, exportDockedComplexPdb } from '../scientific/chemExport';
import { buildPymolScript, computePocketPlipComparison } from '../scientific/pymolExport';
import {
  parseUploadedPdbText,
  parseUploadedSdfLigand,
  validatePdbIdInput,
  type ParsedSdfOverlayLigand,
} from '../scientific/pdbStructureEngine';
import type { ResearchProjectRun } from '../scientific/types';
import { AlphaFoldConfidencePanel } from './AlphaFoldConfidencePanel';
import { MutationalResistanceCard } from './MutationalResistanceCard';
import { InteractionDiagram2DCard } from './InteractionDiagram2DCard';
import { FepWaterMapCard } from './FepWaterMapCard';
import { analyzeMultiLigandCoPose } from '../scientific/v130PortfolioElnEngine';
import { LiveStructurePocketRepairCard } from './LiveStructurePocketRepairCard';
import type { PocketInteractionDiagnostic } from '../scientific/v133Engine';
import type { AtomicCoCrystalAtom, AtomicPocketResidue } from '../scientific/v134Engine';

interface MolecularDocking3DViewProps {
  currentRun: ResearchProjectRun;
  onAddCandidate?: (name: string, smiles: string) => string | null;
}

const ELEMENT_COLOR: Record<string, number> = {
  C: 0x64748b,
  N: 0x3b82f6,
  O: 0xef4444,
  F: 0x22c55e,
  Cl: 0x16a34a,
  CL: 0x16a34a,
  Br: 0xb45309,
  BR: 0xb45309,
  I: 0x9333ea,
  S: 0xeab308,
  P: 0xf97316,
  H: 0xe2e8f0,
};

const ELEMENT_RADIUS: Record<string, number> = {
  C: 0.28,
  N: 0.27,
  O: 0.26,
  F: 0.24,
  Cl: 0.34,
  CL: 0.34,
  Br: 0.36,
  BR: 0.36,
  S: 0.35,
  P: 0.34,
  H: 0.18,
};

const ROLE_COLOR: Record<PocketResidue3D['role'], number> = {
  hinge: 0x38bdf8,
  covalent: 0xf59e0b,
  catalytic: 0xc084fc,
  polar: 0x2dd4bf,
  hydrophobic: 0x34d399,
};

const INTERACTION_COLOR: Record<PocketResidue3D['interactionType'], number> = {
  'H-Bond': 0x38bdf8,
  Covalent: 0xf59e0b,
  'Pi-Stacking': 0xc084fc,
  Hydrophobic: 0x34d399,
};

const PHARMACOPHORE_COLOR: Record<PharmacophoreFeature3D['kind'], number> = {
  HBD: 0x38bdf8,
  HBA: 0xf43f5e,
  AROMATIC: 0xf59e0b,
  HYDROPHOBIC: 0x10b981,
};

function makeResidueLabelSprite(text: string, colorHex: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const hexStr = `#${colorHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = hexStr;
    ctx.lineWidth = 4;
    const r = 14;
    ctx.beginPath();
    ctx.roundRect(8, 12, canvas.width - 16, canvas.height - 24, r);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 30px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.55, 0.48, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function buildCylinderBetween(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(dir.length(), 0.001);
  const geo = new THREE.CylinderGeometry(radius, radius, len, 12);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function disposeObjectTree(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).geometry) {
      (child as THREE.Mesh).geometry.dispose();
    }
    const mat = (child as THREE.Mesh | THREE.Line | THREE.Sprite).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if ('map' in m && m.map) (m.map as THREE.Texture).dispose();
        m.dispose();
      });
    } else if (mat) {
      if ('map' in mat && mat.map) (mat.map as THREE.Texture).dispose();
      mat.dispose();
    }
  });
}

function buildProteinPocketHelices(): THREE.Group {
  const group = new THREE.Group();
  const helixMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    roughness: 0.42,
    metalness: 0.18,
    transparent: true,
    opacity: 0.78,
  });
  helixMaterial.userData.ribbonRole = 'primary';
  const secondaryHelixMaterial = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.55,
    metalness: 0.12,
    transparent: true,
    opacity: 0.66,
  });
  secondaryHelixMaterial.userData.ribbonRole = 'secondary';

  // 4 sculpted backbone helices wrapping the binding cleft
  const helixPaths: [THREE.Vector3[], THREE.Material, number][] = [
    [
      [
        new THREE.Vector3(-4.9, -1.6, 2.2),
        new THREE.Vector3(-4.4, 0.2, 1.5),
        new THREE.Vector3(-3.8, 1.9, 0.6),
        new THREE.Vector3(-2.6, 3.2, -0.8),
        new THREE.Vector3(-0.8, 3.6, -2.1),
      ],
      helixMaterial,
      0.28,
    ],
    [
      [
        new THREE.Vector3(4.7, -2.1, 2.1),
        new THREE.Vector3(4.3, -0.6, 1.4),
        new THREE.Vector3(4.1, 1.2, -0.4),
        new THREE.Vector3(3.4, 2.6, -2.0),
        new THREE.Vector3(1.8, 3.3, -2.6),
      ],
      helixMaterial,
      0.26,
    ],
    [
      [
        new THREE.Vector3(-2.6, -3.5, -0.6),
        new THREE.Vector3(-0.6, -3.6, -1.7),
        new THREE.Vector3(1.5, -3.3, -1.9),
        new THREE.Vector3(3.5, -2.5, -0.8),
      ],
      secondaryHelixMaterial,
      0.24,
    ],
    [
      [
        new THREE.Vector3(-1.4, 3.3, 2.2),
        new THREE.Vector3(0.6, 3.5, 2.4),
        new THREE.Vector3(2.4, 3.0, 2.0),
        new THREE.Vector3(3.8, 1.8, 1.4),
      ],
      secondaryHelixMaterial,
      0.22,
    ],
  ];

  for (const [points, mat, radius] of helixPaths) {
    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, radius, 14, false);
    const mesh = new THREE.Mesh(tubeGeo, mat);
    group.add(mesh);

    // End caps so helices read cleanly as solid structural ribbons
    const capGeo = new THREE.SphereGeometry(radius, 12, 12);
    const startCap = new THREE.Mesh(capGeo, mat);
    startCap.position.copy(points[0]);
    const endCap = new THREE.Mesh(capGeo, mat);
    endCap.position.copy(points[points.length - 1]);
    group.add(startCap, endCap);
  }

  // Translucent binding cavity surface mesh
  const shellGeo = new THREE.IcosahedronGeometry(4.55, 2);
  const posAttr = shellGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const bump = 1 + 0.08 * Math.sin(x * 1.1) * Math.cos(y * 1.2);
    posAttr.setXYZ(i, x * bump * 1.06, y * bump * 0.92, z * bump * 0.88);
  }
  shellGeo.computeVertexNormals();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.72,
    metalness: 0.05,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  group.add(shellMesh);

  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
  });
  const wireMesh = new THREE.Mesh(shellGeo.clone(), wireMat);
  group.add(wireMesh);

  return group;
}

export const MolecularDocking3DView: React.FC<MolecularDocking3DViewProps> = ({
  currentRun,
  onAddCandidate,
}) => {
  const { locale } = useI18n();
  const d = ADVANCED_TRANSLATIONS[locale].docking;
  const af = ANALYTICS_TRANSLATIONS[locale].alphafold;
  const ciCopy = V15_TRANSLATIONS[locale].complexInference;
  const guardrailCopy = V15_TRANSLATIONS[locale].xaiDiagnostics.guardrails;
  const exportCopy = V17_TRANSLATIONS[locale].exports;
  const v117Dock = V117_COPY[locale].atomEditor;
  const v118Md = V118_COPY[locale].mdTrajectory;
  const locTarget = getLocalizedTarget(currentRun.target, locale);

  const [selectedMolId, setSelectedMolId] = useState<string>(
    currentRun.evaluations[0]?.moleculeId ?? ''
  );
  const [overlayMolId, setOverlayMolId] = useState<string>('');
  const [secondOverlayMolId, setSecondOverlayMolId] = useState<string>('');
  const [showPharmacophore, setShowPharmacophore] = useState<boolean>(false);
  const [selectedPoseIdx, setSelectedPoseIdx] = useState<number>(1);
  const [colorMode, setColorMode] = useState<'domain' | 'plddt'>('plddt');
  const [showPocket, setShowPocket] = useState(true);
  const [showRealBackbone, setShowRealBackbone] = useState(true);
  const [realBackboneData, setRealBackboneData] = useState<{
    source: string;
    sourceMode: string;
    residueCount: number;
    caPoints: Array<[number, number, number, number]>;
  } | null>(null);
  const [showContacts, setShowContacts] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [mdFrameIdx, setMdFrameIdx] = useState<number>(0);
  const [mdPlaying, setMdPlaying] = useState<boolean>(false);

  // v1.28.0: Custom RCSB PDB ID fetch & local .pdb/.sdf file upload state
  const [customPdbInput, setCustomPdbInput] = useState<string>(currentRun.target.pdbId || '4IXC');
  const [customPdbLoading, setCustomPdbLoading] = useState<boolean>(false);
  const [customPdbStatus, setCustomPdbStatus] = useState<string | null>(null);
  const [customPdbError, setCustomPdbError] = useState<string | null>(null);
  const [uploadedSdfOverlay, setUploadedSdfOverlay] = useState<ParsedSdfOverlayLigand | null>(null);
  const structureFileInputRef = useRef<HTMLInputElement | null>(null);
  const viewportAnchorRef = useRef<HTMLDivElement | null>(null);

  // v1.34.0: Live atomic 6Å pocket residues + co-crystal HETATM ligand + clicked residue camera focus
  const [liveAtomicPocket, setLiveAtomicPocket] = useState<{
    targetSymbol: string;
    source: string;
    pdbId: string | null;
    pocketResidues: AtomicPocketResidue[];
    cocrystalLigandName: string | null;
    cocrystalAtoms: AtomicCoCrystalAtom[];
  } | null>(null);
  const [focusedResidue, setFocusedResidue] = useState<{
    id: string;
    label: string;
    interactionType: string;
    distanceAngstrom: number;
    targetPos: [number, number, number];
  } | null>(null);

  useEffect(() => {
    setCustomPdbInput(currentRun.target.pdbId || '4IXC');
    setCustomPdbStatus(null);
    setCustomPdbError(null);
  }, [currentRun.target.pdbId]);

  const handleFetchCustomPdb = async () => {
    const validId = validatePdbIdInput(customPdbInput);
    if (!validId) {
      setCustomPdbError(
        locale === 'en'
          ? 'Enter a valid 4-character RCSB PDB ID (e.g. 4IXC, 1M17, 6OIM).'
          : '请输入有效的 4 位 RCSB PDB 编号（如 4IXC、1M17、6OIM）。'
      );
      return;
    }
    setCustomPdbLoading(true);
    setCustomPdbError(null);
    try {
      const resp = await fetch(`/api/external/pdb-backbone?pdbId=${encodeURIComponent(validId)}`);
      const data = await resp.json();
      if (!resp.ok || !Array.isArray(data.caPoints)) {
        setCustomPdbError(data.error || 'PDB fetch failed');
      } else {
        setRealBackboneData({
          source: String(data.source ?? `RCSB PDB (${validId})`),
          sourceMode: String(data.sourceMode ?? 'live_rcsb_pdb'),
          residueCount: Number(data.residueCount ?? data.caPoints.length),
          caPoints: data.caPoints,
        });
        setShowRealBackbone(true);
        setCustomPdbStatus(
          locale === 'en'
            ? `Loaded ${data.source ?? validId} (${data.residueCount ?? data.caPoints.length} Cα residues) into 3D viewport.`
            : `已实时载入 ${data.source ?? validId}（${data.residueCount ?? data.caPoints.length} 个 Cα 骨架残基）至 3D 口袋视图。`
        );
      }
    } catch {
      setCustomPdbError(locale === 'en' ? 'Network error while fetching RCSB PDB.' : '拉取 RCSB PDB 结构时发生网络异常。');
    } finally {
      setCustomPdbLoading(false);
    }
  };

  // v1.34.0: Load real atomic PDB/AlphaFold Cα + 6Å pocket residues + co-crystal ligand into 3D scene
  const handleLoadLiveAtomicPdb = async (payload: {
    pdbId: string | null;
    uniprotId: string | null;
    targetSymbol: string;
  }) => {
    setCustomPdbLoading(true);
    setCustomPdbError(null);
    try {
      const qs = new URLSearchParams();
      if (payload.pdbId) qs.set('pdbId', payload.pdbId);
      if (payload.uniprotId) qs.set('uniprotId', payload.uniprotId);
      qs.set('symbol', payload.targetSymbol);
      const resp = await fetch(`/api/structure/pdb-coords?${qs.toString()}`);
      const data = await resp.json();
      if (!resp.ok || !Array.isArray(data.caPoints)) {
        setCustomPdbError(data.error || 'Atomic PDB load failed');
        return;
      }
      setRealBackboneData({
        source: String(data.source ?? payload.pdbId ?? payload.targetSymbol),
        sourceMode: String(data.sourceMode ?? 'live_rcsb_pdb'),
        residueCount: Number(data.residueCount ?? data.caPoints.length),
        caPoints: data.caPoints,
      });
      setLiveAtomicPocket({
        targetSymbol: payload.targetSymbol || currentRun.target.symbol,
        source: String(data.source ?? payload.pdbId ?? payload.targetSymbol),
        pdbId: data.pdbId ?? payload.pdbId,
        pocketResidues: Array.isArray(data.pocketResidues) ? data.pocketResidues : [],
        cocrystalLigandName: typeof data.cocrystalLigandName === 'string' ? data.cocrystalLigandName : null,
        cocrystalAtoms: Array.isArray(data.cocrystalAtoms) ? data.cocrystalAtoms : [],
      });
      setShowRealBackbone(true);
      setFocusedResidue(null);
      if (payload.pdbId) setCustomPdbInput(payload.pdbId);
      setCustomPdbStatus(
        locale === 'en'
          ? `Injected real atomic structure ${data.source} (${data.residueCount} Cα, ${(data.pocketResidues ?? []).length} pocket residues${data.cocrystalLigandName ? `, co-crystal ${data.cocrystalLigandName}` : ''}) into 3D viewport.`
          : `已将实测原子结构 ${data.source}（${data.residueCount} 个 Cα 骨架、${(data.pocketResidues ?? []).length} 个 6Å 口袋残基${data.cocrystalLigandName ? `、共晶配体 ${data.cocrystalLigandName}` : ''}）载入上方 3D 画布。`
      );
      viewportAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      setCustomPdbError(
        locale === 'en' ? 'Network error loading atomic PDB coordinates.' : '拉取实测原子坐标时发生网络异常。'
      );
    } finally {
      setCustomPdbLoading(false);
    }
  };

  // v1.34.0: Focus Three.js camera & highlight beacon on clicked diagnostic residue
  const handleFocusResidueDiagnostic = (diag: PocketInteractionDiagnostic) => {
    const token = diag.residue.split(/\s+/)[0]?.toLowerCase() ?? '';
    let pos: [number, number, number] = [0, 0, 0];

    const matchedAtomic = liveAtomicPocket?.pocketResidues.find(
      (r) => r.label.toLowerCase() === token || diag.residue.toLowerCase().includes(r.label.toLowerCase())
    );
    if (matchedAtomic) {
      pos = [matchedAtomic.x, matchedAtomic.y, matchedAtomic.z];
    } else if (dockingResult && dockingResult.residues.length > 0) {
      const matchedDock =
        dockingResult.residues.find((r) => r.label.toLowerCase() === token) ??
        dockingResult.residues[
          Math.abs(diag.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) %
            dockingResult.residues.length
        ];
      const pocketScale = 1 + explodeFactor * 0.45;
      pos = [
        matchedDock.x * pocketScale,
        matchedDock.y * pocketScale,
        matchedDock.z * pocketScale,
      ];
    }

    setFocusedResidue({
      id: diag.id,
      label: diag.residue,
      interactionType: diag.interactionType,
      distanceAngstrom: diag.distanceAngstrom,
      targetPos: pos,
    });

    const api = sceneApiRef.current;
    if (api) {
      const targetVec = new THREE.Vector3(pos[0], pos[1], pos[2]);
      api.controls.target.copy(targetVec);
      const offsetDir = targetVec.lengthSq() > 0.05 ? targetVec.clone().normalize() : new THREE.Vector3(0.4, 0.3, 1).normalize();
      api.camera.position.copy(targetVec.clone().add(offsetDir.multiplyScalar(5.8)).add(new THREE.Vector3(0, 1.2, 2.2)));
      api.controls.update();
      api.requestRender();
    }
    viewportAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleUploadStructureFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setCustomPdbError(locale === 'en' ? 'Structure file exceeds 4 MB limit.' : '结构文件超过 4 MB 限制。');
      e.target.value = '';
      return;
    }
    const lowerName = file.name.toLowerCase();
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setCustomPdbError(null);
      if (lowerName.endsWith('.sdf') || lowerName.endsWith('.mol')) {
        const parsed = parseUploadedSdfLigand(text, file.name);
        if (!parsed.ok) {
          setCustomPdbError(parsed.error);
          return;
        }
        setOverlayMolId('');
        setUploadedSdfOverlay(parsed.data);
        setCustomPdbStatus(
          locale === 'en'
            ? `Overlaying custom SDF ligand "${parsed.data.name}" (${parsed.data.heavyAtomCount} heavy atoms) in amber.`
            : `已将本地配体「${parsed.data.name}」（${parsed.data.heavyAtomCount} 重原子）以琥珀金色叠合至 3D 口袋。`
        );
      } else {
        const parsed = parseUploadedPdbText(text, file.name);
        if (!parsed.ok) {
          setCustomPdbError(parsed.error);
          return;
        }
        setRealBackboneData({
          source: parsed.data.source,
          sourceMode: parsed.data.sourceMode,
          residueCount: parsed.data.residueCount,
          caPoints: parsed.data.caPoints,
        });
        setShowRealBackbone(true);
        const resLabel = parsed.data.resolutionAngstrom ? ` · ${parsed.data.resolutionAngstrom} Å` : '';
        setCustomPdbStatus(
          locale === 'en'
            ? `Loaded local PDB "${file.name}" (${parsed.data.residueCount} Cα, chains ${parsed.data.chains.join('/')}${resLabel}).`
            : `已解析本地晶体结构「${file.name}」（${parsed.data.residueCount} Cα，链 ${parsed.data.chains.join('/')}${resLabel}）。`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExport3dPng = () => {
    const dataUrl = sceneApiRef.current?.capturePng?.();
    if (!dataUrl) {
      setExportNotice(locale === 'en' ? '3D canvas not ready for PNG export.' : '3D 画布暂未就绪，请稍后重试。');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${currentRun.target.symbol}_${dockingResult?.moleculeId ?? 'pose'}_3d_pocket.png`;
    a.click();
    setExportNotice(
      locale === 'en' ? '3D pocket snapshot exported (.png)' : '已导出高清 3D 对接口袋快照 (.png)'
    );
    setTimeout(() => setExportNotice(null), 2600);
  };

  // Fetch real RCSB PDB / AlphaFold DB C-alpha backbone coordinates for the active target
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (currentRun.target.pdbId) params.set('pdbId', currentRun.target.pdbId);
    if (currentRun.target.uniprotId) params.set('uniprotId', currentRun.target.uniprotId);
    if (currentRun.target.symbol) params.set('symbol', currentRun.target.symbol);

    fetch(`/api/external/pdb-backbone?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.caPoints)) return;
        setRealBackboneData({
          source: String(data.source ?? currentRun.target.pdbId),
          sourceMode: String(data.sourceMode ?? 'fallback_trace'),
          residueCount: Number(data.residueCount ?? data.caPoints.length),
          caPoints: data.caPoints,
        });
      })
      .catch(() => {
        // Keep synthetic pocket ribbons active cleanly
      });

    return () => {
      cancelled = true;
    };
  }, [currentRun.target.pdbId, currentRun.target.uniprotId, currentRun.target.symbol]);

  const effectiveEval = useMemo(() => {
    return (
      currentRun.evaluations.find((e) => e.moleculeId === selectedMolId) ??
      currentRun.evaluations[0]
    );
  }, [currentRun.evaluations, selectedMolId]);

  const dockingResult: DockingSimulationResult | null = useMemo(() => {
    if (!effectiveEval) return null;
    return runMolecularDocking(effectiveEval, currentRun.target);
  }, [effectiveEval, currentRun.target]);

  const overlayEval = useMemo(() => {
    if (!overlayMolId || overlayMolId === effectiveEval?.moleculeId) return null;
    return currentRun.evaluations.find((e) => e.moleculeId === overlayMolId) ?? null;
  }, [currentRun.evaluations, overlayMolId, effectiveEval?.moleculeId]);

  const secondOverlayEval = useMemo(() => {
    if (
      !secondOverlayMolId ||
      secondOverlayMolId === effectiveEval?.moleculeId ||
      secondOverlayMolId === overlayMolId
    ) {
      return null;
    }
    return currentRun.evaluations.find((e) => e.moleculeId === secondOverlayMolId) ?? null;
  }, [currentRun.evaluations, secondOverlayMolId, overlayMolId, effectiveEval?.moleculeId]);

  const overlayDockingResult: DockingSimulationResult | null = useMemo(() => {
    if (!overlayEval) return null;
    return runMolecularDocking(overlayEval, currentRun.target);
  }, [overlayEval, currentRun.target]);

  const secondOverlayDockingResult: DockingSimulationResult | null = useMemo(() => {
    if (!secondOverlayEval) return null;
    return runMolecularDocking(secondOverlayEval, currentRun.target);
  }, [secondOverlayEval, currentRun.target]);

  const multiLigandCoPoseReport = useMemo(() => {
    if (!effectiveEval) return null;
    const peers = [overlayEval, secondOverlayEval].filter(
      (item): item is NonNullable<typeof item> => item !== null
    );
    return analyzeMultiLigandCoPose(effectiveEval, peers, currentRun.target);
  }, [effectiveEval, overlayEval, secondOverlayEval, currentRun.target]);

  const handleToggleCoPosePeer = (molId: string) => {
    if (molId === effectiveEval?.moleculeId) return;
    if (overlayMolId === molId) {
      setOverlayMolId(secondOverlayMolId);
      setSecondOverlayMolId('');
      return;
    }
    if (secondOverlayMolId === molId) {
      setSecondOverlayMolId('');
      return;
    }
    if (!overlayMolId) {
      setOverlayMolId(molId);
    } else {
      setSecondOverlayMolId(molId);
    }
  };

  const pharmacophoreFeatures = useMemo(() => {
    if (!dockingResult) return [];
    return extract3DPharmacophoreFeatures(dockingResult);
  }, [dockingResult]);

  const overlayMetrics = useMemo(() => {
    if (!dockingResult || !overlayDockingResult || !effectiveEval || !overlayEval) return null;
    return computeDualLigandOverlayMetrics(
      dockingResult,
      overlayDockingResult,
      effectiveEval.smiles,
      overlayEval.smiles
    );
  }, [dockingResult, overlayDockingResult, effectiveEval, overlayEval]);

  const plipComparison = useMemo(() => {
    if (!dockingResult) return null;
    return computePocketPlipComparison(dockingResult, overlayDockingResult, currentRun.target);
  }, [dockingResult, overlayDockingResult, currentRun.target]);

  const recommendedComparator = useMemo(() => {
    if (!effectiveEval || currentRun.evaluations.length < 2) return null;
    const others = currentRun.evaluations.filter((e) => e.moleculeId !== effectiveEval.moleculeId);
    const contrastingVeto = others.find(
      (e) =>
        (effectiveEval.mechanismProfile?.verdict === 'LIABILITY_VETO' &&
          e.mechanismProfile?.verdict === 'OPTIMAL') ||
        (effectiveEval.mechanismProfile?.verdict !== 'LIABILITY_VETO' &&
          e.mechanismProfile?.verdict === 'LIABILITY_VETO')
    );
    return contrastingVeto ?? others[0] ?? null;
  }, [currentRun.evaluations, effectiveEval]);

  const alphaFoldProfile = useMemo(() => {
    return buildAlphaFoldProfile(currentRun.target, dockingResult?.residues ?? []);
  }, [currentRun.target, dockingResult]);

  const complexInference = useMemo(() => {
    if (!effectiveEval || !dockingResult) return null;
    return computeComplexInference(
      effectiveEval,
      currentRun.target,
      dockingResult,
      alphaFoldProfile
    );
  }, [effectiveEval, currentRun.target, dockingResult, alphaFoldProfile]);

  const activePose = useMemo(() => {
    if (!dockingResult) return null;
    return (
      dockingResult.poses.find((p) => p.poseIndex === selectedPoseIdx) ??
      dockingResult.poses[0]
    );
  }, [dockingResult, selectedPoseIdx]);

  // v1.18.0: 100 ns MD Stability Trajectory (21 frames across 0..100 ns)
  const mdResult = useMemo(() => {
    if (!dockingResult || !effectiveEval) return null;
    return simulateMdTrajectory100Ns(dockingResult, effectiveEval, currentRun.target);
  }, [dockingResult, effectiveEval, currentRun.target]);

  const activeMdFrame = useMemo(() => {
    if (!mdResult || mdResult.frames.length === 0) return null;
    return mdResult.frames[Math.min(mdFrameIdx, mdResult.frames.length - 1)] ?? mdResult.frames[0];
  }, [mdResult, mdFrameIdx]);

  // Reset MD playback cleanly when switching candidate or docking pose
  useEffect(() => {
    setMdFrameIdx(0);
    setMdPlaying(false);
  }, [effectiveEval?.moleculeId, selectedPoseIdx]);

  // Bounded software-WebGL-safe stepped timer (360ms/frame, never 60Hz setState)
  useEffect(() => {
    if (!mdPlaying || !mdResult) return;
    const totalFrames = mdResult.frames.length;
    const id = window.setInterval(() => {
      setMdFrameIdx((prev) => (prev + 1) % totalFrames);
    }, 360);
    return () => window.clearInterval(id);
  }, [mdPlaying, mdResult]);

  // Three.js scene refs
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneApiRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    pocketGroup: THREE.Group;
    realBackboneGroup: THREE.Group;
    residueGroup: THREE.Group;
    ligandGroup: THREE.Group;
    overlayGroup: THREE.Group;
    pharmacophoreGroup: THREE.Group;
    contactGroup: THREE.Group;
    requestRender: () => void;
    resetCamera: () => void;
    capturePng: () => string | null;
    isSoftwareGl: boolean;
  } | null>(null);

  // Initialize Three.js WebGL context once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    let isSoftwareGl = false;

    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!probeGl) {
        setWebglUnavailable(true);
        return;
      }
      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = String(
        dbg
          ? probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
          : probeGl.getParameter(probeGl.RENDERER)
      );
      isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(mount.clientWidth, 320);
    const height = Math.max(mount.clientHeight, 360);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a);
    scene.fog = new THREE.Fog(0x0f172a, 18, 34);

    // PMREM Studio RoomEnvironment for crisp dielectric & molecular reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0.6, 2.1, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.5;
    controls.maxDistance = 22;
    controls.target.set(0, 0, 0);

    // Three-point scientific lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-7, -4, -6);
    scene.add(rimLight);

    // Subtle scientific coordinate floor grid below the pocket
    const grid = new THREE.GridHelper(14, 14, 0x1e3a5f, 0x1e293b);
    grid.position.y = -4.6;
    scene.add(grid);

    const pocketGroup = buildProteinPocketHelices();
    const realBackboneGroup = new THREE.Group();
    const residueGroup = new THREE.Group();
    const ligandGroup = new THREE.Group();
    const overlayGroup = new THREE.Group();
    const pharmacophoreGroup = new THREE.Group();
    const contactGroup = new THREE.Group();
    scene.add(
      pocketGroup,
      realBackboneGroup,
      residueGroup,
      ligandGroup,
      overlayGroup,
      pharmacophoreGroup,
      contactGroup
    );

    let rafId = 0;
    let timerId = 0;
    let renderQueued = false;

    const afterDraw = (cb: () => void) => {
      rafId = requestAnimationFrame(() => {
        timerId = window.setTimeout(cb, 0);
      });
    };

    const drawFrame = () => {
      renderQueued = false;
      controls.update();
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (renderQueued) return;
      renderQueued = true;
      if (isSoftwareGl) {
        afterDraw(drawFrame);
      } else {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(mount.clientWidth, 320);
      const h = Math.max(mount.clientHeight, 360);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(mount);

    const resetCamera = () => {
      camera.position.set(0.6, 2.1, 11.4);
      controls.target.set(0, 0, 0);
      controls.update();
      requestRender();
    };

    const capturePng = (): string | null => {
      try {
        controls.update();
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    };

    sceneApiRef.current = {
      scene,
      camera,
      controls,
      pocketGroup,
      realBackboneGroup,
      residueGroup,
      ligandGroup,
      overlayGroup,
      pharmacophoreGroup,
      contactGroup,
      requestRender,
      resetCamera,
      capturePng,
      isSoftwareGl,
    };

    requestRender();

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      disposeObjectTree(pocketGroup);
      disposeObjectTree(realBackboneGroup);
      disposeObjectTree(residueGroup);
      disposeObjectTree(ligandGroup);
      disposeObjectTree(overlayGroup);
      disposeObjectTree(pharmacophoreGroup);
      disposeObjectTree(contactGroup);
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // Rebuild ligand, pocket residues & contact dashed lines whenever data / pose / toggles change
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api || !dockingResult || !activePose) return;

    const {
      pocketGroup,
      realBackboneGroup,
      residueGroup,
      ligandGroup,
      overlayGroup,
      pharmacophoreGroup,
      contactGroup,
      requestRender,
    } = api;

    // Clear previous dynamic meshes cleanly
    for (const grp of [
      realBackboneGroup,
      ligandGroup,
      overlayGroup,
      pharmacophoreGroup,
      residueGroup,
      contactGroup,
    ]) {
      while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
        disposeObjectTree(child);
      }
    }

    // Apply pocket visibility, explode scale, MD pocket breathing, and AlphaFold pLDDT vs domain ribbon colors
    pocketGroup.visible = showPocket;
    const mdBreath = activeMdFrame && activeMdFrame.frameIndex > 0 ? activeMdFrame.pocketBreathScale : 1;
    const pocketScale = (1 + explodeFactor * 0.28) * mdBreath;
    pocketGroup.scale.setScalar(pocketScale);
    realBackboneGroup.visible = showPocket && showRealBackbone;
    realBackboneGroup.scale.setScalar(pocketScale);

    // Render real RCSB PDB / AlphaFold C-alpha ribbon trace when loaded
    if (showPocket && showRealBackbone && realBackboneData && realBackboneData.caPoints.length >= 8) {
      const vecs = realBackboneData.caPoints.map(
        ([x, y, z]) => new THREE.Vector3(x, y, z)
      );
      const curve = new THREE.CatmullRomCurve3(vecs);
      const tubularSegments = Math.min(260, Math.max(80, vecs.length * 2));
      const tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, 0.125, 10, false);
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: colorMode === 'plddt' ? 0x38bdf8 : 0x2dd4bf,
        emissive: 0x0f172a,
        roughness: 0.36,
        metalness: 0.14,
        transparent: true,
        opacity: 0.52,
      });
      const ribbonMesh = new THREE.Mesh(tubeGeo, ribbonMat);
      realBackboneGroup.add(ribbonMesh);
    }

    const primaryDomBand = alphaFoldProfile.domains[1]?.band ?? 'very_high';
    const secondaryDomBand = alphaFoldProfile.domains[2]?.band ?? 'confident';
    const primaryRibbonColor =
      colorMode === 'plddt' ? ALPHAFOLD_BAND_COLORS[primaryDomBand].int : 0x3b82f6;
    const secondaryRibbonColor =
      colorMode === 'plddt' ? ALPHAFOLD_BAND_COLORS[secondaryDomBand].int : 0x64748b;

    pocketGroup.traverse((child) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!mat || !mat.userData) return;
      if (mat.userData.ribbonRole === 'primary') {
        mat.color.setHex(primaryRibbonColor);
      } else if (mat.userData.ribbonRole === 'secondary') {
        mat.color.setHex(secondaryRibbonColor);
      }
    });

    // Transform ligand according to active docking pose + 100 ns MD frame thermal displacement
    const mdOff = activeMdFrame && activeMdFrame.frameIndex > 0 ? activeMdFrame.ligandOffset : [0, 0, 0];
    const mdRot = activeMdFrame && activeMdFrame.frameIndex > 0 ? activeMdFrame.ligandRotDelta : [0, 0, 0];
    const poseOffset = new THREE.Vector3(
      activePose.offset[0] + mdOff[0],
      activePose.offset[1] + mdOff[1],
      activePose.offset[2] + mdOff[2]
    );
    const poseQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        activePose.rotationEuler[0] + mdRot[0],
        activePose.rotationEuler[1] + mdRot[1],
        activePose.rotationEuler[2] + mdRot[2]
      )
    );

    const worldAtomPos = new Map<number, THREE.Vector3>();
    const atomGeoCache = new Map<string, THREE.SphereGeometry>();
    const atomMatCache = new Map<string, THREE.MeshStandardMaterial>();

    for (const atom of dockingResult.atoms3D) {
      const el = atom.element;
      const radius = ELEMENT_RADIUS[el] ?? 0.27;
      const color = ELEMENT_COLOR[el] ?? 0x94a3b8;

      if (!atomGeoCache.has(el)) {
        atomGeoCache.set(el, new THREE.SphereGeometry(radius, 18, 16));
      }
      if (!atomMatCache.has(el)) {
        atomMatCache.set(
          el,
          new THREE.MeshStandardMaterial({
            color,
            roughness: 0.24,
            metalness: 0.16,
          })
        );
      }

      const pos = new THREE.Vector3(atom.x, atom.y, atom.z)
        .applyQuaternion(poseQuat)
        .add(poseOffset);
      worldAtomPos.set(atom.id, pos);

      const sphere = new THREE.Mesh(atomGeoCache.get(el)!, atomMatCache.get(el)!);
      sphere.position.copy(pos);
      ligandGroup.add(sphere);
    }

    // Build ligand bonds (single / double / triple / aromatic)
    const bondMatSingle = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.35,
      metalness: 0.2,
    });
    const bondMatAromatic = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.3,
      metalness: 0.25,
    });

    for (const bond of dockingResult.bonds3D) {
      const p1 = worldAtomPos.get(bond.from);
      const p2 = worldAtomPos.get(bond.to);
      if (!p1 || !p2) continue;

      const dir = new THREE.Vector3().subVectors(p2, p1);
      const perp = new THREE.Vector3(-dir.y, dir.x, 0.25).normalize();

      if (bond.order === 2) {
        const off = perp.clone().multiplyScalar(0.065);
        ligandGroup.add(
          buildCylinderBetween(p1.clone().add(off), p2.clone().add(off), 0.055, bondMatSingle),
          buildCylinderBetween(p1.clone().sub(off), p2.clone().sub(off), 0.055, bondMatSingle)
        );
      } else if (bond.order === 3) {
        const off = perp.clone().multiplyScalar(0.085);
        ligandGroup.add(
          buildCylinderBetween(p1, p2, 0.05, bondMatSingle),
          buildCylinderBetween(p1.clone().add(off), p2.clone().add(off), 0.045, bondMatSingle),
          buildCylinderBetween(p1.clone().sub(off), p2.clone().sub(off), 0.045, bondMatSingle)
        );
      } else if (bond.order === 1.5) {
        const off = perp.clone().multiplyScalar(0.055);
        ligandGroup.add(
          buildCylinderBetween(p1.clone().add(off), p2.clone().add(off), 0.06, bondMatSingle),
          buildCylinderBetween(p1.clone().sub(off), p2.clone().sub(off), 0.04, bondMatAromatic)
        );
      } else {
        ligandGroup.add(buildCylinderBetween(p1, p2, 0.075, bondMatSingle));
      }
    }

    // Pocket residue sidechains, anchor nodes, labels, and dashed interaction contacts
    const plddtByResidueId = new Map(
      alphaFoldProfile.residueConfidences.map((rc) => [rc.residueId, rc])
    );

    const hasLiveAtomicPocketResidues = Boolean(
      liveAtomicPocket && showRealBackbone && liveAtomicPocket.pocketResidues.length > 0
    );

    if (!hasLiveAtomicPocketResidues) {
    for (const res of dockingResult.residues) {
      const resPos = new THREE.Vector3(res.x, res.y, res.z).multiplyScalar(pocketScale);
      const outerStemPos = resPos.clone().multiplyScalar(1.24);
      const plddtInfo = plddtByResidueId.get(res.id);
      const roleColor =
        colorMode === 'plddt' && plddtInfo
          ? plddtInfo.colorInt
          : (ROLE_COLOR[res.role] ?? 0x38bdf8);

      if (showPocket) {
        const nodeMat = new THREE.MeshStandardMaterial({
          color: roleColor,
          roughness: 0.3,
          metalness: 0.22,
          emissive: roleColor,
          emissiveIntensity: 0.18,
        });
        const nodeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), nodeMat);
        nodeMesh.position.copy(resPos);
        residueGroup.add(nodeMesh);

        const stemMat = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          roughness: 0.48,
          metalness: 0.2,
        });
        residueGroup.add(buildCylinderBetween(resPos, outerStemPos, 0.07, stemMat));
      }

      if (showLabels) {
        const labelText =
          colorMode === 'plddt' && plddtInfo
            ? `${res.label} (${plddtInfo.plddt.toFixed(0)})`
            : res.label;
        const sprite = makeResidueLabelSprite(labelText, roleColor);
        sprite.position.copy(resPos).add(new THREE.Vector3(0, 0.52, 0));
        residueGroup.add(sprite);
      }

      if (showContacts) {
        const ligandAtomPos = worldAtomPos.get(res.ligandAtomId);
        if (ligandAtomPos) {
          const lineGeo = new THREE.BufferGeometry().setFromPoints([ligandAtomPos, resPos]);
          const lineMat = new THREE.LineDashedMaterial({
            color: INTERACTION_COLOR[res.interactionType] ?? 0x38bdf8,
            dashSize: 0.22,
            gapSize: 0.14,
            linewidth: 1,
          });
          const line = new THREE.Line(lineGeo, lineMat);
          line.computeLineDistances();
          contactGroup.add(line);
        }
      }
    }
    }

    // v1.30.0: Multi-Ligand 3D Co-Pose Overlay (Overlay #1 Amber + Overlay #2 Emerald)
    const renderCoPoseOverlay = (
      ovDock: DockingSimulationResult,
      atomColor: number,
      emissiveColor: number,
      bondColor: number,
      offsetBias: number
    ) => {
      const ovPose = ovDock.poses[0];
      const ovOffset = ovPose ? new THREE.Vector3(...ovPose.offset) : new THREE.Vector3();
      ovOffset.z += offsetBias;
      const ovQuat = ovPose
        ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...ovPose.rotationEuler))
        : new THREE.Quaternion();
      const ovAtomMat = new THREE.MeshStandardMaterial({
        color: atomColor,
        emissive: emissiveColor,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.12,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      const ovBondMat = new THREE.MeshStandardMaterial({
        color: bondColor,
        roughness: 0.35,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      });
      const ovGeo = new THREE.SphereGeometry(0.24, 14, 12);
      const ovWorldPos = new Map<number, THREE.Vector3>();
      for (const atom of ovDock.atoms3D) {
        const pos = new THREE.Vector3(atom.x, atom.y, atom.z)
          .applyQuaternion(ovQuat)
          .add(ovOffset);
        ovWorldPos.set(atom.id, pos);
        const mesh = new THREE.Mesh(ovGeo, ovAtomMat);
        mesh.position.copy(pos);
        overlayGroup.add(mesh);
      }
      for (const bond of ovDock.bonds3D) {
        const p1 = ovWorldPos.get(bond.from);
        const p2 = ovWorldPos.get(bond.to);
        if (!p1 || !p2) continue;
        overlayGroup.add(buildCylinderBetween(p1, p2, 0.055, ovBondMat));
      }
    };

    if (overlayDockingResult || secondOverlayDockingResult) {
      if (overlayDockingResult) {
        renderCoPoseOverlay(overlayDockingResult, 0xf59e0b, 0xb45309, 0xfbbf24, 0.06);
      }
      if (secondOverlayDockingResult) {
        renderCoPoseOverlay(secondOverlayDockingResult, 0x10b981, 0x047857, 0x34d399, -0.06);
      }
    } else if (uploadedSdfOverlay) {
      const sdfAtomMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x78350f,
        emissiveIntensity: 0.28,
        roughness: 0.25,
        metalness: 0.2,
        transparent: true,
        opacity: 0.88,
      });
      const sdfBondMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.3,
        metalness: 0.15,
        transparent: true,
        opacity: 0.85,
      });
      const sdfPos = new Map<number, THREE.Vector3>();
      for (const a of uploadedSdfOverlay.atoms) {
        const p = new THREE.Vector3(a.x, a.y, a.z);
        sdfPos.set(a.id, p);
        const r = (ELEMENT_RADIUS[a.element.toUpperCase()] ?? 0.24) * 0.88;
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), sdfAtomMat);
        m.position.copy(p);
        overlayGroup.add(m);
      }
      for (const b of uploadedSdfOverlay.bonds) {
        const p1 = sdfPos.get(b.from);
        const p2 = sdfPos.get(b.to);
        if (!p1 || !p2) continue;
        overlayGroup.add(buildCylinderBetween(p1, p2, 0.055, sdfBondMat));
      }
    }

    // v1.17.0: 3D Pharmacophore Feature Spheres (HBD / HBA / Aromatic / Hydrophobic)
    if (showPharmacophore && pharmacophoreFeatures.length > 0) {
      for (const feat of pharmacophoreFeatures) {
        const featPos = new THREE.Vector3(feat.x, feat.y, feat.z)
          .applyQuaternion(poseQuat)
          .add(poseOffset);
        const featColor = PHARMACOPHORE_COLOR[feat.kind] ?? 0x38bdf8;
        const sphereMat = new THREE.MeshStandardMaterial({
          color: featColor,
          emissive: featColor,
          emissiveIntensity: 0.25,
          roughness: 0.3,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        const sphereGeo = new THREE.SphereGeometry(feat.radius, 18, 14);
        const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
        sphereMesh.position.copy(featPos);
        pharmacophoreGroup.add(sphereMesh);

        const wireRingMat = new THREE.MeshBasicMaterial({
          color: featColor,
          wireframe: true,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        });
        const wireRing = new THREE.Mesh(sphereGeo.clone(), wireRingMat);
        wireRing.position.copy(featPos);
        pharmacophoreGroup.add(wireRing);
      }
    }

    // v1.34.0: Real RCSB/AlphaFold 6Å Pocket Residues + Co-Crystal HETATM Ligand + Focused Residue Beacon
    if (liveAtomicPocket && showRealBackbone) {
      if (liveAtomicPocket.cocrystalAtoms.length > 0) {
        const coMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.25,
          roughness: 0.28,
          transparent: true,
          opacity: 0.78,
        });
        const coGeo = new THREE.SphereGeometry(0.18, 12, 10);
        for (const a of liveAtomicPocket.cocrystalAtoms) {
          const m = new THREE.Mesh(coGeo, coMat);
          m.position.set(a.x, a.y, a.z);
          overlayGroup.add(m);
        }
      }
      if (liveAtomicPocket.pocketResidues.length > 0) {
        const pkMat = new THREE.MeshStandardMaterial({
          color: 0x2dd4bf,
          emissive: 0x0f766e,
          emissiveIntensity: 0.2,
          roughness: 0.3,
        });
        const pkGeo = new THREE.SphereGeometry(0.16, 12, 10);
        for (const r of liveAtomicPocket.pocketResidues.slice(0, 8)) {
          const m = new THREE.Mesh(pkGeo, pkMat);
          m.position.set(r.x, r.y, r.z);
          residueGroup.add(m);
          if (showLabels) {
            const sp = makeResidueLabelSprite(`${r.label} (${r.distanceToLigandAngstrom}Å)`, 0x2dd4bf);
            sp.position.set(r.x, r.y + 0.45, r.z);
            residueGroup.add(sp);
          }
        }
      }
    }

    if (focusedResidue) {
      const [fx, fy, fz] = focusedResidue.targetPos;
      const focusRingGeo = new THREE.TorusGeometry(0.62, 0.055, 12, 32);
      const focusRingMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      });
      const focusRing = new THREE.Mesh(focusRingGeo, focusRingMat);
      focusRing.position.set(fx, fy, fz);
      residueGroup.add(focusRing);

      const beaconLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(fx, fy, fz),
      ]);
      const beaconLineMat = new THREE.LineDashedMaterial({
        color: 0xf59e0b,
        dashSize: 0.18,
        gapSize: 0.12,
      });
      const beaconLine = new THREE.Line(beaconLineGeo, beaconLineMat);
      beaconLine.computeLineDistances();
      contactGroup.add(beaconLine);
    }

    requestRender();
  }, [
    dockingResult,
    overlayDockingResult,
    secondOverlayDockingResult,
    pharmacophoreFeatures,
    showPharmacophore,
    activePose,
    alphaFoldProfile,
    colorMode,
    showPocket,
    showRealBackbone,
    realBackboneData,
    liveAtomicPocket,
    focusedResidue,
    showContacts,
    showLabels,
    explodeFactor,
    activeMdFrame,
    uploadedSdfOverlay,
  ]);

  if (!dockingResult || !activePose) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-4xl">
          <p className="text-xs font-medium text-slate-500">
            {d.kickerPrefix}{' '}
            <span className="font-mono text-slate-800">
              {locTarget.symbol} (PDB {locTarget.pdbId})
            </span>{' '}
            {d.kickerSuffix}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {d.title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">{d.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="space-y-1">
            <label htmlFor="docking-mol-select" className="block text-[11px] text-slate-500">
              {d.selectCandidate}
            </label>
            <select
              id="docking-mol-select"
              data-testid="docking-candidate-select"
              value={effectiveEval?.moleculeId ?? ''}
              onChange={(e) => {
                setSelectedMolId(e.target.value);
                setSelectedPoseIdx(1);
                if (overlayMolId === e.target.value) setOverlayMolId('');
              }}
              className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
            >
              {currentRun.evaluations.map((ev) => (
                <option key={ev.moleculeId} value={ev.moleculeId}>
                  #{ev.rank} {localizeCandidateName(ev.moleculeId, ev.name, locale)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="docking-overlay-select" className="block text-[11px] text-slate-500">
              {v117Dock.overlayLabel}
            </label>
            <select
              id="docking-overlay-select"
              data-testid="docking-overlay-select"
              value={overlayMolId}
              onChange={(e) => setOverlayMolId(e.target.value)}
              className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-cyan-600"
            >
              <option value="">{v117Dock.overlayNone}</option>
              {currentRun.evaluations
                .filter((ev) => ev.moleculeId !== effectiveEval?.moleculeId)
                .map((ev) => (
                  <option key={ev.moleculeId} value={ev.moleculeId}>
                    #{ev.rank} {localizeCandidateName(ev.moleculeId, ev.name, locale)}
                  </option>
                ))}
            </select>
          </div>
          {recommendedComparator && !overlayMolId && (
            <button
              type="button"
              data-testid="docking-quick-overlay-btn"
              onClick={() => setOverlayMolId(recommendedComparator.moleculeId)}
              className="h-9 px-3 text-xs font-medium text-cyan-800 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {locale === 'en'
                  ? `Overlay vs ${localizeCandidateName(recommendedComparator.moleculeId, recommendedComparator.name, locale).slice(0, 14)}`
                  : `一键叠加对照 (${localizeCandidateName(recommendedComparator.moleculeId, recommendedComparator.name, locale).slice(0, 12)})`}
              </span>
            </button>
          )}
          <button
            type="button"
            data-testid="docking-export-pymol-btn"
            onClick={() => {
              const pmlText = buildPymolScript(
                dockingResult,
                overlayDockingResult,
                currentRun.target,
                activePose.poseIndex
              );
              const blob = new Blob([pmlText], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${currentRun.target.symbol}_${dockingResult.moleculeId}${overlayDockingResult ? `_vs_${overlayDockingResult.moleculeId}` : ''}.pml`;
              a.click();
              URL.revokeObjectURL(url);
              setExportNotice(`${exportCopy.exportDoneToast} (PyMOL .pml)`);
              setTimeout(() => setExportNotice(null), 2600);
            }}
            className="h-9 px-3 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{locale === 'en' ? 'PyMOL (.pml)' : '导出 PyMOL (.pml)'}</span>
          </button>
          <button
            type="button"
            data-testid="export-pdb-btn"
            onClick={() => {
              const pdbText = exportDockedComplexPdb(dockingResult, currentRun.target, activePose.poseIndex);
              const blob = new Blob([pdbText], { type: 'chemical/x-pdb;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${currentRun.target.symbol}_${dockingResult.moleculeId}_pose${activePose.poseIndex}.pdb`;
              a.click();
              URL.revokeObjectURL(url);
              setExportNotice(`${exportCopy.exportDoneToast} (.pdb)`);
              setTimeout(() => setExportNotice(null), 2600);
            }}
            className="h-9 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportCopy.exportPdbBtn}</span>
          </button>
          <button
            type="button"
            data-testid="export-sdf-btn"
            onClick={() => {
              const sdfText = exportCandidatesSdf(currentRun.evaluations, currentRun.target);
              const blob = new Blob([sdfText], { type: 'chemical/x-mdl-sdfile;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${currentRun.researchId}_${currentRun.target.symbol}_library.sdf`;
              a.click();
              URL.revokeObjectURL(url);
              setExportNotice(`${exportCopy.exportDoneToast} (.sdf)`);
              setTimeout(() => setExportNotice(null), 2600);
            }}
            className="h-9 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportCopy.exportSdfLibBtn}</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          data-testid="docking-export-notice"
          className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2"
        >
          ✓ {exportNotice}
        </div>
      )}

      {/* v1.28.0: Live RCSB PDB Fetch, Local .pdb/.sdf Upload & High-Res PNG Snapshot Bar */}
      <div
        data-testid="pdb-custom-loader-bar"
        className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 mr-1">
            <Database className="w-3.5 h-3.5 text-blue-700" />
            <span>{locale === 'en' ? 'Custom Structure & Overlay:' : '实时 PDB 拉取 / 本地结构加载：'}</span>
          </div>
          <input
            type="text"
            maxLength={4}
            data-testid="custom-pdb-input"
            aria-label={locale === 'en' ? 'RCSB PDB ID' : 'RCSB PDB 编号'}
            value={customPdbInput}
            onChange={(e) => setCustomPdbInput(e.target.value.toUpperCase())}
            placeholder="4IXC"
            className="w-20 h-8 px-2.5 text-xs font-mono uppercase bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
          />
          <button
            type="button"
            data-testid="custom-pdb-fetch-btn"
            disabled={customPdbLoading}
            onClick={handleFetchCustomPdb}
            className="h-8 px-3 rounded-md bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-xs font-semibold text-white cursor-pointer"
          >
            {customPdbLoading
              ? locale === 'en'
                ? 'Fetching...'
                : '拉取中...'
              : locale === 'en'
              ? 'Fetch RCSB PDB'
              : '实时拉取 PDB'}
          </button>
          <input
            ref={structureFileInputRef}
            type="file"
            accept=".pdb,.ent,.sdf,.mol"
            data-testid="pdb-sdf-file-input"
            onChange={handleUploadStructureFile}
            className="hidden"
          />
          <button
            type="button"
            data-testid="upload-pdb-sdf-btn"
            onClick={() => structureFileInputRef.current?.click()}
            className="h-8 px-3 rounded-md bg-white hover:bg-slate-100 border border-slate-300 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>{locale === 'en' ? 'Upload .pdb / .sdf' : '上传本地 .pdb / .sdf'}</span>
          </button>
          {uploadedSdfOverlay && (
            <button
              type="button"
              onClick={() => setUploadedSdfOverlay(null)}
              className="h-8 px-2.5 rounded-md bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>SDF: {uploadedSdfOverlay.name.slice(0, 14)}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {realBackboneData && (
            <span
              data-testid="loaded-pdb-badge"
              className="text-[11px] font-mono px-2 py-1 rounded bg-white border border-slate-200 text-slate-700"
            >
              {realBackboneData.source} · {realBackboneData.residueCount} Cα
            </span>
          )}
          <button
            type="button"
            data-testid="export-3d-png-btn"
            onClick={handleExport3dPng}
            className="h-8 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{locale === 'en' ? 'Export 3D PNG' : '导出高清 3D PNG'}</span>
          </button>
        </div>
      </div>

      <div ref={viewportAnchorRef} className="space-y-2">
        {customPdbStatus && (
          <div
            data-testid="custom-pdb-status"
            className="text-xs text-blue-900 bg-blue-50 border border-blue-200 rounded-md px-3.5 py-2"
          >
            ✓ {customPdbStatus}
          </div>
        )}
        {focusedResidue && (
          <div
            data-testid="docking-focused-residue-hud"
            className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 bg-amber-50 border border-amber-300 rounded-md px-3.5 py-2"
          >
            <span>
              <strong className="font-mono">{focusedResidue.label}</strong> ·{' '}
              {focusedResidue.interactionType} ({focusedResidue.distanceAngstrom} Å) —{' '}
              {locale === 'en'
                ? '3D camera locked & highlighted with amber focus beacon'
                : '3D 镜头已聚焦并点亮残基高亮光环与距离虚线'}
            </span>
            <button
              type="button"
              onClick={() => {
                setFocusedResidue(null);
                sceneApiRef.current?.resetCamera();
              }}
              className="px-2 py-0.5 rounded border border-amber-300 bg-white hover:bg-amber-100 text-[11px] font-semibold text-amber-900 cursor-pointer"
            >
              {locale === 'en' ? 'Reset View' : '重置视角'}
            </button>
          </div>
        )}
        {customPdbError && (
          <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-3.5 py-2">
            ⚠ {customPdbError}
          </div>
        )}
      </div>

      {/* Quantitative Docking KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{d.affinityLabel}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-blue-700 mt-1">
            {activePose.affinityKcalMol.toFixed(2)}{' '}
            <span className="text-xs font-normal text-slate-500">kcal/mol</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{d.estimatedKiLabel}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-slate-900 mt-1">
            {dockingResult.estimatedKiNm.toFixed(1)}{' '}
            <span className="text-xs font-normal text-slate-500">nM</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{d.ligandEffLabel}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-slate-900 mt-1">
            {dockingResult.ligandEfficiency.toFixed(3)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{d.pocketVolLabel}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-slate-900 mt-1">
            {dockingResult.pocketVolumeA3}{' '}
            <span className="text-xs font-normal text-slate-500">Å³</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-slate-500">{d.selectPose}</div>
          <div
            className={`text-xs font-semibold mt-2 ${
              dockingResult.hasCovalentWarhead ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {dockingResult.hasCovalentWarhead ? `▲ ${d.covalentBadge}` : `● ${d.nonCovalentBadge}`}
          </div>
        </div>
      </div>

      {/* Interactive 3D WebGL Docking Stage */}
      <section className="relative bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
        {/* Top-left subtle legend */}
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 pointer-events-none">
          <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] font-mono text-slate-200">
            <span data-testid="docking-viewport-hud-title">
              {liveAtomicPocket && showRealBackbone
                ? `${liveAtomicPocket.targetSymbol} · ${liveAtomicPocket.source}`
                : `${locTarget.symbol} · PDB ${locTarget.pdbId}`}
            </span>
            {realBackboneData && showRealBackbone && (
              <span
                data-testid="docking-real-backbone-badge"
                className="px-1.5 py-0.5 rounded bg-teal-500/20 border border-teal-400/40 text-teal-200 text-[10px]"
              >
                Cα {realBackboneData.source} ({realBackboneData.residueCount} aa)
              </span>
            )}
            {colorMode === 'plddt' ? (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-[#0053D6] inline-block" />
                  &gt;90
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-[#65CBF3] inline-block" />
                  70–90
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-[#FFDB13] inline-block" />
                  50–70
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-[#FF7D45] inline-block" />
                  &lt;50
                </span>
              </>
            ) : (
              <>
                <span className="text-sky-400">━ H-Bond</span>
                <span className="text-amber-400">━ Covalent</span>
                <span className="text-emerald-400">━ Hydrophobic</span>
                <span className="text-purple-400">━ π-Stack</span>
              </>
            )}
          </div>

          {overlayMetrics && overlayEval && (
            <div
              data-testid="docking-overlay-metrics"
              className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded bg-slate-950/92 border border-cyan-500/40 text-[11px] font-mono text-cyan-200"
            >
              <span className="font-semibold text-cyan-300">
                Overlay: {localizeCandidateName(overlayEval.moleculeId, overlayEval.name, locale)}
              </span>
              <span>
                {v117Dock.rmsdLabel}: {overlayMetrics.alignedRmsdAngstrom.toFixed(2)} Å
              </span>
              <span>
                {v117Dock.pharmMatchLabel}: {overlayMetrics.pharmacophoreMatchPct}%
              </span>
              <span>
                {v117Dock.shapeOverlapLabel}: {overlayMetrics.shapeOverlapPct}%
              </span>
            </div>
          )}

          {activeMdFrame && (mdFrameIdx > 0 || mdPlaying) && (
            <div
              data-testid="docking-md-hud"
              className="flex flex-wrap items-center gap-3 px-3 py-1 rounded bg-slate-950/92 border border-emerald-500/40 text-[11px] font-mono text-emerald-200"
            >
              <span className="font-semibold text-emerald-300">
                MD t = {activeMdFrame.timeNs} ns
              </span>
              <span>RMSD: {activeMdFrame.ligandRmsdA.toFixed(2)} Å</span>
              <span>MM-GBSA: {activeMdFrame.mmGbsaKcal.toFixed(1)} kcal/mol</span>
            </div>
          )}
        </div>

        {/* Top-right 3D color mode toggle (pLDDT vs Pocket Role) */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1 p-1 rounded bg-slate-950/90 border border-slate-800 text-[11px]">
          <button
            type="button"
            data-testid="docking-color-plddt"
            onClick={() => setColorMode('plddt')}
            className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
              colorMode === 'plddt'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {af.modePlddt}
          </button>
          <button
            type="button"
            data-testid="docking-color-domain"
            onClick={() => setColorMode('domain')}
            className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
              colorMode === 'domain'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {af.modeDomain}
          </button>
        </div>

        {/* Isolated WebGL canvas mount */}
        {webglUnavailable ? (
          <div className="h-[460px] flex items-center justify-center text-xs text-slate-300 px-6 text-center">
            {d.webglFallback}
          </div>
        ) : (
          <div
            ref={mountRef}
            data-testid="docking-3d-canvas"
            className="w-full h-[460px] sm:h-[520px]"
          />
        )}

        {/* Collapsible bottom control dock (solid translucent bg, NO backdrop-filter over WebGL) */}
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-end pointer-events-none">
          <button
            type="button"
            onClick={() => setControlsOpen((v) => !v)}
            className="pointer-events-auto mb-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-200 bg-slate-900/95 hover:bg-slate-800 border border-slate-700 rounded inline-flex items-center gap-1 cursor-pointer"
          >
            {controlsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{controlsOpen ? d.controlsHide : d.controlsShow}</span>
          </button>

          {controlsOpen && (
            <div className="pointer-events-auto w-full bg-slate-950/95 border border-slate-800 rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                {dockingResult.poses.map((pose) => (
                  <button
                    key={pose.poseIndex}
                    type="button"
                    data-testid={`pose-btn-${pose.poseIndex}`}
                    onClick={() => setSelectedPoseIdx(pose.poseIndex)}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                      activePose.poseIndex === pose.poseIndex
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    Pose {pose.poseIndex} ({pose.affinityKcalMol.toFixed(2)})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPocket}
                    onChange={(e) => setShowPocket(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>{d.togglePocket}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showContacts}
                    onChange={(e) => setShowContacts(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>{d.toggleHBonds}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showLabels}
                    onChange={(e) => setShowLabels(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>{d.toggleLabels}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-cyan-200">
                  <input
                    type="checkbox"
                    data-testid="docking-pharmacophore-toggle"
                    checked={showPharmacophore}
                    onChange={(e) => setShowPharmacophore(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>{v117Dock.pharmacophoreToggle}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-teal-200">
                  <input
                    type="checkbox"
                    data-testid="docking-real-backbone-toggle"
                    checked={showRealBackbone}
                    onChange={(e) => setShowRealBackbone(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>{locale === 'en' ? 'Real Cα Ribbon' : '真实 PDB/AF 骨架'}</span>
                </label>

                <label className="inline-flex items-center gap-2">
                  <span className="text-slate-400">{d.explodeLabel}</span>
                  <input
                    type="range"
                    data-testid="pocket-explode-slider"
                    min={0}
                    max={1.5}
                    step={0.1}
                    value={explodeFactor}
                    onChange={(e) => setExplodeFactor(Number(e.target.value))}
                    className="w-20 accent-blue-500 cursor-pointer"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => sceneApiRef.current?.resetCamera()}
                  className="px-2 py-1 text-[11px] bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{d.resetCamera}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* v1.30.0: Multi-Ligand 3D Co-Pose Superimposition & Pharmacophore Alignment */}
      {multiLigandCoPoseReport && (
        <section
          data-testid="copose-pharmacophore-panel"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Layers className="w-4 h-4 text-sky-700 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900">
                  {locale === 'en'
                    ? 'Multi-Ligand 3D Co-Pose & Pharmacophore Alignment'
                    : '同口袋多配体 3D 实时叠加与药效团特征对齐'}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-sky-50 text-sky-800 border border-sky-200 rounded">
                  {multiLigandCoPoseReport.ligands.length}/3 {locale === 'en' ? 'Ligands' : '配体叠加'}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  {locale === 'en' ? 'Pharmacophore Overlap' : '药效团重叠度'}{' '}
                  {multiLigandCoPoseReport.meanPharmacophoreOverlapPct}%
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {locale === 'en'
                  ? multiLigandCoPoseReport.summaryEn
                  : multiLigandCoPoseReport.summaryZh}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="copose-toggle-pharmacophore-btn"
                onClick={() => setShowPharmacophore((prev) => !prev)}
                className={`h-8 px-3 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  showPharmacophore
                    ? 'bg-cyan-700 text-white border-cyan-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {showPharmacophore
                  ? locale === 'en'
                    ? '3D Pharmacophore Spheres: ON'
                    : '3D 药效团球已开启'
                  : locale === 'en'
                    ? 'Show 3D Pharmacophore Spheres'
                    : '在 3D 口袋中点亮药效团球'}
              </button>
              {(overlayMolId || secondOverlayMolId) && (
                <button
                  type="button"
                  onClick={() => {
                    setOverlayMolId('');
                    setSecondOverlayMolId('');
                  }}
                  className="h-8 px-2.5 text-xs font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
                >
                  {locale === 'en' ? 'Clear Overlays' : '清空叠加'}
                </button>
              )}
            </div>
          </div>

          {/* Interactive Candidate Pool Selector (toggle up to 2 peer ligands onto primary pocket) */}
          <div
            data-testid="copose-selector-bar"
            className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200"
          >
            <span className="text-[11px] font-semibold text-slate-600 mr-1">
              {locale === 'en' ? 'Superimpose Peers (max +2):' : '选择叠加配体（最多 +2 个）：'}
            </span>
            {currentRun.evaluations.slice(0, 8).map((ev) => {
              const isPrimary = ev.moleculeId === effectiveEval?.moleculeId;
              const isOverlay1 = ev.moleculeId === overlayMolId;
              const isOverlay2 = ev.moleculeId === secondOverlayMolId;
              const localized = localizeCandidateName(ev.moleculeId, ev.name, locale);
              return (
                <button
                  key={ev.moleculeId}
                  type="button"
                  data-testid={`copose-peer-btn-${ev.moleculeId}`}
                  disabled={isPrimary}
                  onClick={() => handleToggleCoPosePeer(ev.moleculeId)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    isPrimary
                      ? 'bg-sky-700 text-white border-sky-700 cursor-default'
                      : isOverlay1
                        ? 'bg-amber-100 text-amber-900 border-amber-400 cursor-pointer font-semibold'
                        : isOverlay2
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-400 cursor-pointer font-semibold'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 cursor-pointer'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: isPrimary
                        ? '#38bdf8'
                        : isOverlay1
                          ? '#d97706'
                          : isOverlay2
                            ? '#059669'
                            : '#cbd5e1',
                    }}
                  />
                  <span>{localized}</span>
                  {isPrimary && (
                    <span className="text-[10px] opacity-85">
                      ({locale === 'en' ? 'Primary' : '主配体'})
                    </span>
                  )}
                  {isOverlay1 && <span className="text-[10px] font-mono">#2</span>}
                  {isOverlay2 && <span className="text-[10px] font-mono">#3</span>}
                </button>
              );
            })}
          </div>

          {/* Consensus vs Divergent Pocket Residues */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200/80">
              <div className="font-semibold text-emerald-900 mb-1.5">
                {locale === 'en'
                  ? `Consensus Anchor Residues (${multiLigandCoPoseReport.consensusResidues.length})`
                  : `共享核心锚定残基 (${multiLigandCoPoseReport.consensusResidues.length})`}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {multiLigandCoPoseReport.consensusResidues.length > 0 ? (
                  multiLigandCoPoseReport.consensusResidues.map((res) => (
                    <span
                      key={res}
                      className="px-2 py-0.5 text-[11px] font-mono bg-white text-emerald-900 border border-emerald-200 rounded"
                    >
                      {res}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-500">
                    {locale === 'en' ? 'None' : '暂无共享残基'}
                  </span>
                )}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200/80">
              <div className="font-semibold text-amber-900 mb-1.5">
                {locale === 'en'
                  ? `Divergent Sub-Pocket Contacts (${multiLigandCoPoseReport.divergentResidues.length})`
                  : `差异化亚口袋接触残基 (${multiLigandCoPoseReport.divergentResidues.length})`}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {multiLigandCoPoseReport.divergentResidues.length > 0 ? (
                  multiLigandCoPoseReport.divergentResidues.map((res) => (
                    <span
                      key={res}
                      className="px-2 py-0.5 text-[11px] font-mono bg-white text-amber-900 border border-amber-200 rounded"
                    >
                      {res}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-500">
                    {locale === 'en'
                      ? 'All compared ligands occupy identical anchor residues'
                      : '所选配体占据完全一致的核心锚定残基'}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Pharmacophore Alignment Matrix Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full min-w-[740px] text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 font-semibold">{locale === 'en' ? 'Ligand' : '配体'}</th>
                  <th className="py-2 px-2.5 font-semibold">Vina ΔG / ΔΔG</th>
                  <th className="py-2 px-2.5 font-semibold">HBD / HBA</th>
                  <th className="py-2 px-2.5 font-semibold">{locale === 'en' ? 'Arom / Hyd' : '芳环 / 疏水'}</th>
                  <th className="py-2 px-2.5 font-semibold">{locale === 'en' ? 'Span (Å)' : '药效团跨度'}</th>
                  <th className="py-2 px-2.5 font-semibold">{locale === 'en' ? '3D Match / RMSD' : '药效团重叠 / RMSD'}</th>
                  <th className="py-2 px-3 font-semibold">{locale === 'en' ? 'Steric Alignment' : '空间位阻判定'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {multiLigandCoPoseReport.ligands.map((lig) => (
                  <tr key={lig.moleculeId} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: lig.colorHex }}
                        />
                        <span>{localizeCandidateName(lig.moleculeId, lig.moleculeName, locale)}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-800">
                      {lig.affinityKcalMol.toFixed(2)}
                      {lig.role !== 'PRIMARY' && (
                        <span
                          className={`ml-1.5 text-[11px] font-semibold ${
                            lig.deltaDeltaGKcal <= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          ({lig.deltaDeltaGKcal > 0 ? '+' : ''}
                          {lig.deltaDeltaGKcal.toFixed(2)})
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-700">
                      {lig.hbdCount} / {lig.hbaCount}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-700">
                      {lig.aromaticCount} / {lig.hydrophobicCount}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-700">
                      {lig.featureSpanAngstrom.toFixed(2)} Å
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-800">
                      {lig.overlayMetrics
                        ? `${lig.overlayMetrics.pharmacophoreMatchPct}% · ${lig.overlayMetrics.alignedRmsdAngstrom.toFixed(2)} Å`
                        : locale === 'en'
                          ? 'Reference (100%)'
                          : '主参考 (100%)'}
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                          lig.stericClashStatus === 'CLEAN'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : lig.stericClashStatus === 'MILD_OVERLAP'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}
                      >
                        {lig.stericClashStatus === 'CLEAN'
                          ? locale === 'en'
                            ? 'ALIGNED'
                            : '构象吻合'
                          : lig.stericClashStatus === 'MILD_OVERLAP'
                            ? locale === 'en'
                              ? 'SUB-POCKET SHIFT'
                              : '亚口袋偏移'
                            : locale === 'en'
                              ? 'STERIC CLASH'
                              : '位阻偏离'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* v1.18.0: 100 ns Molecular Dynamics (MD) Stability & 3D Trajectory Playback Card */}
      {mdResult && activeMdFrame && (
        <section
          data-testid="md-trajectory-card"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-700 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900">{v118Md.title}</h2>
                <span
                  className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border whitespace-nowrap ${
                    mdResult.stabilityVerdict === 'STABLE_LOCKED'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : mdResult.stabilityVerdict === 'MODERATE_BREATHING'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {mdResult.stabilityVerdict}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{v118Md.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="md-play-toggle"
                onClick={() => setMdPlaying((p) => !p)}
                className={`h-8 px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  mdPlaying
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                {mdPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{mdPlaying ? v118Md.pauseBtn : v118Md.playBtn}</span>
              </button>
              <button
                type="button"
                data-testid="md-reset-btn"
                onClick={() => {
                  setMdPlaying(false);
                  setMdFrameIdx(0);
                }}
                className="h-8 px-2.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{v118Md.resetBtn}</span>
              </button>
            </div>
          </div>

          {/* Interactive 0–100 ns Timeline Slider */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 shrink-0 text-xs">
              <span className="text-slate-600 font-medium">{v118Md.timeLabel}:</span>
              <span
                data-testid="md-time-readout"
                className="font-mono font-bold tabular-nums text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded"
              >
                {activeMdFrame.timeNs} ns / {mdResult.totalDurationNs} ns
              </span>
            </div>
            <input
              type="range"
              data-testid="md-frame-slider"
              aria-label={v118Md.timeLabel}
              min={0}
              max={mdResult.frames.length - 1}
              step={1}
              value={mdFrameIdx}
              onChange={(e) => {
                setMdPlaying(false);
                setMdFrameIdx(Number(e.target.value));
              }}
              className="flex-1 accent-emerald-600 cursor-pointer"
            />
            <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono text-slate-600 tabular-nums">
              <span>RMSD: {activeMdFrame.ligandRmsdA.toFixed(2)} Å</span>
              <span>ΔG(t): {activeMdFrame.mmGbsaKcal.toFixed(1)} kcal/mol</span>
            </div>
          </div>

          {/* 4 MD Quantitative KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div className="text-[11px] text-slate-500">{v118Md.kpiMeanRmsd}</div>
              <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
                {mdResult.meanRmsdA.toFixed(2)} <span className="text-xs font-normal text-slate-500">Å</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div className="text-[11px] text-slate-500">{v118Md.kpiMaxRmsd}</div>
              <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900">
                {mdResult.maxRmsdA.toFixed(2)} <span className="text-xs font-normal text-slate-500">Å</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div className="text-[11px] text-slate-500">{v118Md.kpiMmGbsa}</div>
              <div className="mt-1 text-lg font-mono font-bold tabular-nums text-blue-700">
                {mdResult.meanMmGbsaKcal.toFixed(1)}{' '}
                <span className="text-xs font-normal text-slate-500">kcal/mol</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div className="text-[11px] text-slate-500">{v118Md.kpiVerdict}</div>
              <div className="mt-1 text-xs font-mono font-bold text-emerald-800">
                {mdResult.stabilityVerdict.replace(/_/g, ' ')}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                Final 100 ns: {mdResult.finalRmsdA.toFixed(2)} Å
              </div>
            </div>
          </div>

          {/* RMSD Trajectory SVG + Per-Residue Occupancy Bars */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-slate-50/40 p-3.5 space-y-2">
              <h3 className="text-xs font-semibold text-slate-800">{v118Md.rmsdChartTitle}</h3>
              {(() => {
                const w = 520;
                const h = 168;
                const padL = 38;
                const padR = 14;
                const padT = 14;
                const padB = 26;
                const pw = w - padL - padR;
                const ph = h - padT - padB;
                const maxY = Math.max(3.0, Math.ceil(mdResult.maxRmsdA + 0.5));
                const xOf = (ns: number) => padL + (ns / 100) * pw;
                const yOf = (val: number) => padT + ph - (val / maxY) * ph;
                const pathD = mdResult.frames
                  .map((f, i) => `${i === 0 ? 'M' : 'L'} ${xOf(f.timeNs).toFixed(1)} ${yOf(f.ligandRmsdA).toFixed(1)}`)
                  .join(' ');
                const curX = xOf(activeMdFrame.timeNs);
                const curY = yOf(activeMdFrame.ligandRmsdA);
                return (
                  <svg
                    viewBox={`0 0 ${w} ${h}`}
                    className="w-full h-auto"
                    role="img"
                    aria-label={v118Md.rmsdChartTitle}
                  >
                    {[0, 1, 2, 3].filter((v) => v <= maxY).map((tick) => {
                      const y = yOf(tick);
                      return (
                        <g key={tick}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={w - padR}
                            y2={y}
                            stroke={tick === 2 ? '#f59e0b' : '#e2e8f0'}
                            strokeDasharray={tick === 2 ? '4 3' : undefined}
                            strokeWidth={tick === 2 ? 1.4 : 1}
                          />
                          <text
                            x={padL - 6}
                            y={y + 3.5}
                            textAnchor="end"
                            className="fill-slate-500 text-[10px] font-mono"
                          >
                            {tick.toFixed(0)}Å
                          </text>
                        </g>
                      );
                    })}
                    {[0, 25, 50, 75, 100].map((ns) => (
                      <text
                        key={ns}
                        x={xOf(ns)}
                        y={h - 6}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-mono"
                      >
                        {ns}ns
                      </text>
                    ))}
                    <path d={pathD} fill="none" stroke="#059669" strokeWidth={2.2} />
                    {/* Active frame vertical cursor */}
                    <line
                      x1={curX}
                      y1={padT}
                      x2={curX}
                      y2={padT + ph}
                      stroke="#2563eb"
                      strokeDasharray="3 2"
                      strokeWidth={1.3}
                    />
                    <circle cx={curX} cy={curY} r={4} fill="#2563eb" stroke="#ffffff" strokeWidth={1.5} />
                  </svg>
                );
              })()}
            </div>

            <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-slate-50/40 p-3.5 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-800">{v118Md.occupancyTitle}</h3>
              <div className="space-y-2">
                {mdResult.residueContacts.map((rc) => (
                  <div key={rc.residueId} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-slate-800">
                        {rc.residueLabel}{' '}
                        <span className="font-sans font-normal text-slate-500">
                          ({rc.interactionType})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-700">
                        {rc.occupancyPct}% · {rc.meanDistanceA.toFixed(2)} Å
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          rc.occupancyPct >= 75
                            ? 'bg-emerald-500'
                            : rc.occupancyPct >= 50
                              ? 'bg-blue-500'
                              : 'bg-amber-500'
                        }`}
                        style={{ width: `${rc.occupancyPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Quantitative Docking Pose Ranking & Pocket Contacts Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">{d.posesTitle}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">{d.colPose}</th>
                  <th className="py-2 px-2 text-right">{d.colAffinity}</th>
                  <th className="py-2 px-2 text-right">{ciCopy.boltzmannCol}</th>
                  <th className="py-2 px-2 text-right">{d.colRmsd}</th>
                  <th className="py-2 px-2 text-right">{d.colHBonds}</th>
                  <th className="py-2 pl-2 text-right">{d.colHydrophobic}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dockingResult.poses.map((pose) => {
                  const selected = pose.poseIndex === activePose.poseIndex;
                  const boltz = complexInference?.poseBoltzmannWeights.find(
                    (b) => b.poseIndex === pose.poseIndex
                  );
                  return (
                    <tr
                      key={pose.poseIndex}
                      onClick={() => setSelectedPoseIdx(pose.poseIndex)}
                      className={`cursor-pointer transition-colors ${
                        selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {pose.label}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-blue-700">
                        {pose.affinityKcalMol.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-emerald-700">
                        {boltz ? `${(boltz.probability * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                        {pose.rmsdLb.toFixed(2)} / {pose.rmsdUb.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                        {pose.hBondCount}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-slate-700">
                        {pose.hydrophobicContacts}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">{d.contactsTitle}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">{d.colResidue}</th>
                  <th className="py-2 px-2">{d.colInteraction}</th>
                  <th className="py-2 px-2 text-right">{d.colDistance}</th>
                  <th className="py-2 pl-2 text-right">{d.colRole}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dockingResult.residues.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">
                      {res.label}
                    </td>
                    <td className="py-2.5 px-2 font-medium text-slate-700">
                      {res.interactionType}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800">
                      {res.distanceAngstrom.toFixed(2)} Å
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono text-[11px] text-slate-500">
                      {res.role}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Key Residue PLIP Interaction Distance Matrix & Dual-Ligand Clinical Binding Notes */}
      {plipComparison && (
        <section
          data-testid="docking-plip-matrix"
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-700 shrink-0" />
                <span>
                  {locale === 'en'
                    ? `Key Residue PLIP Distance Matrix & Mechanism Contacts (${locTarget.symbol})`
                    : `关键残基 PLIP 作用距离对比矩阵与临床机制注释（${locTarget.symbol}）`}
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                {locale === 'en' ? plipComparison.takeawayEn : plipComparison.takeawayZh}
              </p>
            </div>
            {plipComparison.deltaAffinityKcal !== null && (
              <span className="text-xs font-mono font-semibold tabular-nums px-2.5 py-1 rounded bg-cyan-50 text-cyan-900 border border-cyan-200 shrink-0">
                ΔΔG: {plipComparison.deltaAffinityKcal >= 0 ? '+' : ''}
                {plipComparison.deltaAffinityKcal.toFixed(2)} kcal/mol
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">{locale === 'en' ? 'Residue' : '关键残基'}</th>
                  <th className="py-2 px-2">{locale === 'en' ? 'Interaction' : '作用类型'}</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">
                    {locale === 'en' ? 'Primary (Å)' : '主配体距离 (Å)'}
                  </th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">
                    {locale === 'en' ? 'Overlay (Å)' : '对照配体 (Å)'}
                  </th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Δ (Å)</th>
                  <th className="py-2 pl-3">{locale === 'en' ? 'Clinical Mechanism Role' : '临床机制结合意义'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plipComparison.rows.map((row) => (
                  <tr key={row.residueId} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {row.residueLabel}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10.5px] font-medium">
                        {row.interactionType}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-blue-700 whitespace-nowrap">
                      {row.primaryDistanceA.toFixed(2)} Å
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-cyan-800 whitespace-nowrap">
                      {row.secondaryDistanceA !== null ? `${row.secondaryDistanceA.toFixed(2)} Å` : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {row.deltaDistanceA !== null ? (
                        <span
                          className={
                            row.strongerBinder === 'primary'
                              ? 'text-emerald-700 font-semibold'
                              : row.strongerBinder === 'secondary'
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-500'
                          }
                        >
                          {row.deltaDistanceA > 0 ? '+' : ''}
                          {row.deltaDistanceA.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-[11px] text-slate-600 leading-relaxed min-w-[240px]">
                      {locale === 'en' ? row.clinicalNoteEn : row.clinicalNoteZh}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* AlphaFold 3 Complex Interface Inference Card */}
      {complexInference && (
        <section
          aria-label={ciCopy.sectionTitle}
          data-testid="af3-complex-inference-panel"
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3 space-y-1">
            <h2 className="text-base font-semibold text-slate-900">{ciCopy.sectionTitle}</h2>
            <p className="text-xs text-slate-500 leading-relaxed">{ciCopy.sectionSubtitle}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{ciCopy.ipTmLabel}</div>
              <div className="text-lg font-mono font-bold tabular-nums text-blue-700 mt-0.5">
                {complexInference.ipTm.toFixed(3)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{ciCopy.rankingScoreLabel}</div>
              <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                {complexInference.af3RankingScore.toFixed(3)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{ciCopy.topPoseProbLabel}</div>
              <div className="text-lg font-mono font-bold tabular-nums text-emerald-700 mt-0.5">
                {(complexInference.topPoseDominance * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{ciCopy.strainLabel}</div>
              <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                +{complexInference.inducedFitStrainKcal.toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{ciCopy.pocketFillLabel}</div>
              <div className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                {Math.round(complexInference.pocketFillRatio * 100)}%
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-[11px] text-slate-500">{ciCopy.conformalAffinityLabel}</div>
              <div className="text-xs font-mono font-bold tabular-nums text-slate-900 mt-2">
                [{complexInference.conformalAffinity90[0].toFixed(2)},{' '}
                {complexInference.conformalAffinity90[1].toFixed(2)}]
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-medium text-slate-500 mr-1">
              {ciCopy.guardrailsTitle}:
            </span>
            {complexInference.guardrails.map((gId) => {
              const g = guardrailCopy[gId];
              const cls =
                g.tone === 'good'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : g.tone === 'warn'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200';
              return (
                <span key={gId} className={`text-[11px] px-2 py-0.5 rounded border ${cls}`}>
                  {g.label}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* v1.33.0 / v1.34.0: Arbitrary-Target Live 3D Structure Lookup (RCSB/AlphaFold), Atomic Viewport Injection & Pocket-Guided 3D Repair */}
      <LiveStructurePocketRepairCard
        defaultTargetSymbol={locTarget.symbol}
        activeLigandName={
          effectiveEval
            ? localizeCandidateName(effectiveEval.moleculeId, effectiveEval.name, locale)
            : dockingResult.moleculeName
        }
        activeLigandSmiles={effectiveEval?.smiles ?? currentRun.evaluations[0]?.smiles ?? ''}
        baselineDockingKcal={dockingResult.bestAffinityKcalMol}
        onAddCandidate={onAddCandidate}
        onLoadLivePdbIntoViewport={handleLoadLiveAtomicPdb}
        onFocusResidue={handleFocusResidueDiagnostic}
        focusedResidueId={focusedResidue?.id ?? null}
        locale={locale}
      />

      {/* 2D Protein-Ligand Interaction Diagram (PoseView Style + Vector SVG Export) */}
      <InteractionDiagram2DCard
        docking={dockingResult}
        targetSymbol={locTarget.symbol}
        moleculeName={
          effectiveEval
            ? localizeCandidateName(effectiveEval.moleculeId, effectiveEval.name, locale)
            : dockingResult.moleculeName
        }
      />

      {/* FEP Relative Binding Free Energy Network & Pocket WaterMap Displacement */}
      <FepWaterMapCard
        evaluations={currentRun.evaluations}
        target={currentRun.target}
        selectedMoleculeId={effectiveEval?.moleculeId}
        onSelectMolecule={(id) => {
          setSelectedMolId(id);
          setSelectedPoseIdx(1);
        }}
      />

      {/* Target Pocket Mutational Resistance Inference (ΔΔG_mut & Ki Fold Shift) */}
      <MutationalResistanceCard
        evaluations={currentRun.evaluations}
        target={currentRun.target}
        selectedMoleculeId={effectiveEval?.moleculeId ?? ''}
        onSelectMolecule={(id) => {
          setSelectedMolId(id);
          setSelectedPoseIdx(1);
        }}
      />

      {/* AlphaFold DB v4 Structural Confidence & PAE Matrix */}
      <AlphaFoldConfidencePanel profile={alphaFoldProfile} />

      <p className="text-xs text-slate-500">{d.boundaryNote}</p>
    </div>
  );
};
