import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { getLocalizedTarget, localizeCandidateName } from '../i18n/localizedDatasets';
import {
  runMolecularDocking,
  type DockingSimulationResult,
  type PocketResidue3D,
} from '../scientific/docking';
import type { ResearchProjectRun } from '../scientific/types';

interface MolecularDocking3DViewProps {
  currentRun: ResearchProjectRun;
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
    opacity: 0.72,
  });
  const secondaryHelixMaterial = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.55,
    metalness: 0.12,
    transparent: true,
    opacity: 0.58,
  });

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
}) => {
  const { locale } = useI18n();
  const d = ADVANCED_TRANSLATIONS[locale].docking;
  const locTarget = getLocalizedTarget(currentRun.target, locale);

  const [selectedMolId, setSelectedMolId] = useState<string>(
    currentRun.evaluations[0]?.moleculeId ?? ''
  );
  const [selectedPoseIdx, setSelectedPoseIdx] = useState<number>(1);
  const [showPocket, setShowPocket] = useState(true);
  const [showContacts, setShowContacts] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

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

  const activePose = useMemo(() => {
    if (!dockingResult) return null;
    return (
      dockingResult.poses.find((p) => p.poseIndex === selectedPoseIdx) ??
      dockingResult.poses[0]
    );
  }, [dockingResult, selectedPoseIdx]);

  // Three.js scene refs
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneApiRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    pocketGroup: THREE.Group;
    residueGroup: THREE.Group;
    ligandGroup: THREE.Group;
    contactGroup: THREE.Group;
    requestRender: () => void;
    resetCamera: () => void;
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
    const residueGroup = new THREE.Group();
    const ligandGroup = new THREE.Group();
    const contactGroup = new THREE.Group();
    scene.add(pocketGroup, residueGroup, ligandGroup, contactGroup);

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

    sceneApiRef.current = {
      scene,
      camera,
      controls,
      pocketGroup,
      residueGroup,
      ligandGroup,
      contactGroup,
      requestRender,
      resetCamera,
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
      disposeObjectTree(residueGroup);
      disposeObjectTree(ligandGroup);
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

    const { pocketGroup, residueGroup, ligandGroup, contactGroup, requestRender } = api;

    // Clear previous dynamic meshes cleanly
    while (ligandGroup.children.length > 0) {
      const child = ligandGroup.children[0];
      ligandGroup.remove(child);
      disposeObjectTree(child);
    }
    while (residueGroup.children.length > 0) {
      const child = residueGroup.children[0];
      residueGroup.remove(child);
      disposeObjectTree(child);
    }
    while (contactGroup.children.length > 0) {
      const child = contactGroup.children[0];
      contactGroup.remove(child);
      disposeObjectTree(child);
    }

    // Apply pocket visibility & explode scale
    pocketGroup.visible = showPocket;
    const pocketScale = 1 + explodeFactor * 0.28;
    pocketGroup.scale.setScalar(pocketScale);

    // Transform ligand according to active docking pose
    const poseOffset = new THREE.Vector3(...activePose.offset);
    const poseQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(...activePose.rotationEuler)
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
    for (const res of dockingResult.residues) {
      const resPos = new THREE.Vector3(res.x, res.y, res.z).multiplyScalar(pocketScale);
      const outerStemPos = resPos.clone().multiplyScalar(1.24);
      const roleColor = ROLE_COLOR[res.role] ?? 0x38bdf8;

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
        const sprite = makeResidueLabelSprite(res.label, roleColor);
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

    requestRender();
  }, [dockingResult, activePose, showPocket, showContacts, showLabels, explodeFactor]);

  if (!dockingResult || !activePose) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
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

        <div className="flex flex-wrap items-center gap-3 shrink-0">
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
        </div>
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
        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-3 px-3 py-1.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] font-mono text-slate-200 pointer-events-none">
          <span>
            {locTarget.symbol} · PDB {locTarget.pdbId}
          </span>
          <span className="text-sky-400">━ H-Bond</span>
          <span className="text-amber-400">━ Covalent</span>
          <span className="text-emerald-400">━ Hydrophobic</span>
          <span className="text-purple-400">━ π-Stack</span>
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
                  <th className="py-2 px-2 text-right">{d.colRmsd}</th>
                  <th className="py-2 px-2 text-right">{d.colHBonds}</th>
                  <th className="py-2 pl-2 text-right">{d.colHydrophobic}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dockingResult.poses.map((pose) => {
                  const selected = pose.poseIndex === activePose.poseIndex;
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

      <p className="text-xs text-slate-500">{d.boundaryNote}</p>
    </div>
  );
};
