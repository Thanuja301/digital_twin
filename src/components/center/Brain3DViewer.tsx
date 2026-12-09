'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Compass, Layers, RotateCcw } from 'lucide-react';
import { HudPanel } from '@/components/hud/HudPanel';
import { useTwinStore } from '@/store/useTwinStore';
import { CameraPreset } from '@/types/clinical';
import { cn } from '@/lib/utils';

const CAMERA_PRESETS: { id: CameraPreset; label: string; pos: [number, number, number] }[] = [
  { id: 'perspective', label: 'Perspective 3/4', pos: [2.6, 1.35, 3.1] },
  { id: 'anterior', label: 'Anterior', pos: [0, 0.25, 3.8] },
  { id: 'superior', label: 'Superior', pos: [0, 3.9, 0.25] },
  { id: 'left', label: 'Left Lateral', pos: [-3.8, 0.25, 0] },
  { id: 'right', label: 'Right Lateral', pos: [3.8, 0.25, 0] },
  { id: 'posterior', label: 'Posterior', pos: [0, 0.25, -3.8] },
];

/**
 * Generates a cerebral hemisphere BufferGeometry with procedural gyri/sulci cortical folds.
 */
function createCorticalHemisphereGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.95, 42, 34);
  const pos = geom.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    // Flatten medial longitudinal fissure plane
    if (side === -1 && v.x > 0) v.x *= 0.14;
    if (side === 1 && v.x < 0) v.x *= 0.14;

    // Elongate anterior-posteriorly (Z) & taper frontal/temporal profile
    v.z *= 1.24;
    v.y *= 0.92;
    v.x *= 0.82;

    // Temporal lobe inferior bulge
    if (v.y < -0.1 && Math.abs(v.z) < 0.55) {
      v.x += side * 0.12 * (1 - Math.abs(v.z));
      v.y -= 0.09;
    }

    // Procedural gyri/sulci ripples
    const gyri =
      Math.sin(v.x * 13 + v.z * 9) *
      Math.cos(v.y * 12 + v.z * 7) *
      0.036;
    const norm = v.clone().normalize();
    v.addScaledVector(norm, gyri);

    // Offset hemisphere laterally
    v.x += side * 0.09;
    v.y += 0.22;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a translucent holographic human head & neck wireframe silhouette.
 */
function createHolographicHeadGroup(): THREE.Group {
  const headGroup = new THREE.Group();

  // Cranial Dome Wireframe
  const craniumGeom = new THREE.SphereGeometry(1.42, 24, 18);
  craniumGeom.scale(0.86, 1.05, 1.02);
  const craniumMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    wireframe: true,
    transparent: true,
    opacity: 0.14,
  });
  const craniumMesh = new THREE.Mesh(craniumGeom, craniumMat);
  craniumMesh.position.set(0, 0.26, 0.02);
  headGroup.add(craniumMesh);

  // Facial / Jaw Profile Wireframe Cone
  const jawGeom = new THREE.CylinderGeometry(1.06, 0.62, 1.15, 20, 4, true);
  jawGeom.scale(0.76, 1, 0.92);
  const jawMat = new THREE.MeshBasicMaterial({
    color: 0x0072ff,
    wireframe: true,
    transparent: true,
    opacity: 0.16,
  });
  const jawMesh = new THREE.Mesh(jawGeom, jawMat);
  jawMesh.position.set(0, -0.78, 0.18);
  headGroup.add(jawMesh);

  // Neck Collar Rings
  [-1.25, -1.42].forEach((yPos, idx) => {
    const ringGeom = new THREE.RingGeometry(0.62, 0.66, 48);
    ringGeom.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: idx === 0 ? 0.35 : 0.22,
    });
    const ring = new THREE.Mesh(ringGeom, ringMat);
    ring.position.set(0, yPos, 0.06);
    headGroup.add(ring);
  });

  // Orbital Horizontal Equatorial Telemetry Ring
  const orbitGeom = new THREE.TorusGeometry(1.78, 0.012, 12, 96);
  orbitGeom.rotateX(Math.PI / 2);
  const orbitMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.55,
  });
  const orbitRing = new THREE.Mesh(orbitGeom, orbitMat);
  orbitRing.position.set(0, -0.08, 0);
  headGroup.add(orbitRing);

  return headGroup;
}

interface ProjectedLabels {
  et: { x: number; y: number; visible: boolean };
  tc: { x: number; y: number; visible: boolean };
  ed: { x: number; y: number; visible: boolean };
  brainLeft: { x: number; y: number; visible: boolean };
  westRing: { x: number; y: number; visible: boolean };
  eastRing: { x: number; y: number; visible: boolean };
}

export function Brain3DViewer({ compact = false }: { compact?: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const {
    patients,
    activePatientId,
    corticalOpacity,
    setCorticalOpacity,
    cameraPreset,
    setCameraPreset,
    viewerRenderMode,
    setViewerRenderMode,
  } = useTwinStore();

  const patient = patients[activePatientId];
  const [azimuthDeg, setAzimuthDeg] = useState(32);
  const [labels, setLabels] = useState<ProjectedLabels>({
    et: { x: 240, y: 180, visible: true },
    tc: { x: 245, y: 205, visible: true },
    ed: { x: 260, y: 155, visible: true },
    brainLeft: { x: 160, y: 150, visible: true },
    westRing: { x: 70, y: 260, visible: true },
    eastRing: { x: 430, y: 260, visible: true },
  });

  // Refs to mutable Three.js objects for live updates without rebuilding scene
  const sceneRefs = useRef<{
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    corticalGroup?: THREE.Group;
    voxelGroup?: THREE.Group;
    corticalMaterials: THREE.MeshPhysicalMaterial[];
    tumorGroup?: THREE.Group;
    etMesh?: THREE.Mesh;
    tcMesh?: THREE.Mesh;
    edMesh?: THREE.Mesh;
  }>({ corticalMaterials: [] });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(2.6, 1.35, 3.1);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 6.2;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;

    // Cybernetic Lighting
    const ambient = new THREE.AmbientLight(0x7dd3fc, 0.85);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0x00e5ff, 1.9);
    keyLight.position.set(3.5, 4.5, 3.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x0072ff, 1.5);
    rimLight.position.set(-4, -1, -3);
    scene.add(rimLight);

    // Holographic Head Silhouette
    const headGroup = createHolographicHeadGroup();
    scene.add(headGroup);

    // Cortical Surface Model Group
    const corticalGroup = new THREE.Group();
    const leftMat = new THREE.MeshPhysicalMaterial({
      color: 0x1688d8,
      emissive: 0x052c54,
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: corticalOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rightMat = leftMat.clone();

    const leftHemi = new THREE.Mesh(createCorticalHemisphereGeometry(-1), leftMat);
    const rightHemi = new THREE.Mesh(createCorticalHemisphereGeometry(1), rightMat);

    // Wireframe sulcal overlay for cybernetic depth
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      wireframe: true,
      transparent: true,
      opacity: 0.08,
    });
    const leftWire = new THREE.Mesh(leftHemi.geometry, wireMat);
    const rightWire = new THREE.Mesh(rightHemi.geometry, wireMat);

    // Cerebellum (bilateral inferior posterior)
    const cerebGeom = new THREE.SphereGeometry(0.42, 24, 18);
    cerebGeom.scale(1.45, 0.72, 0.85);
    const cerebMat = leftMat.clone();
    const cereb = new THREE.Mesh(cerebGeom, cerebMat);
    cereb.position.set(0, -0.45, -0.58);

    // Brainstem
    const stemGeom = new THREE.CylinderGeometry(0.16, 0.11, 0.78, 16);
    const stemMat = leftMat.clone();
    const stem = new THREE.Mesh(stemGeom, stemMat);
    stem.position.set(0, -0.75, -0.18);
    stem.rotation.x = 0.25;

    corticalGroup.add(leftHemi, rightHemi, leftWire, rightWire, cereb, stem);
    scene.add(corticalGroup);

    // Volumetric Voxel Renderer Group (InstancedMesh)
    const voxelGroup = new THREE.Group();
    const voxelCount = 520;
    const voxelGeom = new THREE.BoxGeometry(0.065, 0.065, 0.065);
    const voxelMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.42,
    });
    const instancedBrain = new THREE.InstancedMesh(voxelGeom, voxelMat, voxelCount);
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < 1800 && placed < voxelCount; i++) {
      // Deterministic pseudo-random sampling inside brain ellipsoid
      const u = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const v = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
      const w = ((Math.sin(i * 37.719) * 43758.5453) % 1 + 1) % 1;
      const px = (u * 2 - 1) * 0.85;
      const py = (v * 2 - 1) * 0.82;
      const pz = (w * 2 - 1) * 1.1;
      const dist = (px * px) / 0.72 + (py * py) / 0.67 + (pz * pz) / 1.21;
      if (dist <= 0.95 && dist >= 0.45) {
        dummy.position.set(px, py + 0.22, pz);
        dummy.updateMatrix();
        instancedBrain.setMatrixAt(placed, dummy.matrix);
        placed++;
      }
    }
    instancedBrain.count = placed;
    voxelGroup.add(instancedBrain);
    voxelGroup.visible = false;
    scene.add(voxelGroup);

    // Stereotactic Tumor Sub-Region Meshes (ET, TC, ED)
    const tumorGroup = new THREE.Group();
    const edGeom = new THREE.SphereGeometry(0.32, 24, 20);
    const edMat = new THREE.MeshBasicMaterial({
      color: 0xffd60a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const edMesh = new THREE.Mesh(edGeom, edMat);

    const tcGeom = new THREE.SphereGeometry(0.21, 22, 18);
    const tcMat = new THREE.MeshBasicMaterial({
      color: 0xff7b00,
      transparent: true,
      opacity: 0.72,
    });
    const tcMesh = new THREE.Mesh(tcGeom, tcMat);

    const etGeom = new THREE.SphereGeometry(0.14, 22, 18);
    const etMat = new THREE.MeshBasicMaterial({
      color: 0xff2a6d,
    });
    const etMesh = new THREE.Mesh(etGeom, etMat);

    tumorGroup.add(edMesh, tcMesh, etMesh);
    scene.add(tumorGroup);

    sceneRefs.current = {
      camera,
      controls,
      corticalGroup,
      voxelGroup,
      corticalMaterials: [leftMat, rightMat, cerebMat, stemMat],
      tumorGroup,
      etMesh,
      tcMesh,
      edMesh,
    };

    const projectPoint = (vec: THREE.Vector3, wPx: number, hPx: number) => {
      const p = vec.clone().project(camera);
      return {
        x: (p.x * 0.5 + 0.5) * wPx,
        y: (-p.y * 0.5 + 0.5) * hPx,
        visible: p.z < 1,
      };
    };

    let animId = 0;
    let frame = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      frame++;
      controls.update();

      // Subtle pulse on ET core
      const pulse = 1 + Math.sin(frame * 0.05) * 0.06;
      etMesh.scale.setScalar(pulse);

      renderer.render(scene, camera);

      if (frame % 3 === 0) {
        const wPx = container.clientWidth || width;
        const hPx = container.clientHeight || height;
        const tPos = tumorGroup.position;

        setAzimuthDeg(Math.round((controls.getAzimuthalAngle() * 180) / Math.PI));

        setLabels({
          et: projectPoint(tPos.clone().add(new THREE.Vector3(0, -0.05, 0)), wPx, hPx),
          tc: projectPoint(tPos.clone().add(new THREE.Vector3(0.08, -0.18, 0.05)), wPx, hPx),
          ed: projectPoint(tPos.clone().add(new THREE.Vector3(0, 0.25, 0)), wPx, hPx),
          brainLeft: projectPoint(new THREE.Vector3(-0.68, 0.58, 0.1), wPx, hPx),
          westRing: projectPoint(new THREE.Vector3(-1.82, -0.08, 0), wPx, hPx),
          eastRing: projectPoint(new THREE.Vector3(1.82, -0.08, 0), wPx, hPx),
        });
      }
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      if (nw > 0 && nh > 0) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update Cortical Opacity & Render Mode
  useEffect(() => {
    const refs = sceneRefs.current;
    refs.corticalMaterials.forEach((m) => {
      m.opacity = corticalOpacity;
    });
    if (refs.corticalGroup && refs.voxelGroup) {
      refs.corticalGroup.visible = viewerRenderMode === 'cortical';
      refs.voxelGroup.visible = viewerRenderMode === 'voxel';
    }
  }, [corticalOpacity, viewerRenderMode]);

  // Update Tumor Position & Sub-Region Scaling per Active Patient
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs.tumorGroup || !refs.etMesh || !refs.tcMesh || !refs.edMesh) return;

    const [ox, oy, oz] = patient.tumor3dOffset;
    refs.tumorGroup.position.set(ox, oy + 0.22, oz);

    const etScale = Math.max(0.65, Math.cbrt(patient.segmentation.etCm3 / 18.4));
    const tcScale = Math.max(0.7, Math.cbrt(patient.segmentation.tcCm3 / 24.1));
    const edScale = Math.max(0.75, Math.cbrt(patient.segmentation.edCm3 / 32.6));

    refs.etMesh.scale.setScalar(etScale);
    refs.tcMesh.scale.setScalar(tcScale);
    refs.edMesh.scale.setScalar(edScale);
  }, [patient]);

  // Camera Preset Transitions
  const applyPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    const target = CAMERA_PRESETS.find((p) => p.id === preset);
    const { camera, controls } = sceneRefs.current;
    if (target && camera && controls) {
      camera.position.set(...target.pos);
      controls.target.set(0, 0.1, 0);
      controls.update();
    }
  };

  const coords = patient.stereotacticCoords;

  return (
    <HudPanel
      title="3D ANATOMICAL BRAIN & TUMOR LOCALIZATION"
      className={compact ? 'min-h-[400px]' : 'h-full min-h-[540px]'}
      bodyClassName="relative flex flex-col p-0 overflow-hidden"
      headerRight={
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewerRenderMode('cortical')}
            className={cn(
              'flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono-hud text-[9.5px] font-semibold transition',
              viewerRenderMode === 'cortical'
                ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                : 'border-cyan-500/25 bg-[#040d1c] text-slate-400'
            )}
          >
            <Layers className="h-3 w-3" />
            Cortical Surface
          </button>
          <button
            type="button"
            onClick={() => setViewerRenderMode('voxel')}
            className={cn(
              'flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono-hud text-[9.5px] font-semibold transition',
              viewerRenderMode === 'voxel'
                ? 'border-[#FF9100] bg-[#FF9100]/20 text-[#FF9100]'
                : 'border-cyan-500/25 bg-[#040d1c] text-slate-400'
            )}
          >
            <Box className="h-3 w-3" />
            WebGL Voxel Renderer
          </button>
        </div>
      }
    >
      {/* 3D WebGL Viewport */}
      <div className="relative flex-1 min-h-[420px] bg-[radial-gradient(circle_at_50%_46%,rgba(0,114,255,0.2)_0%,rgba(3,7,18,0.96)_72%)]">
        <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

        {/* Top-Right 3D Spherical Compass Gizmo (N / S / E / W) */}
        <div className="pointer-events-none absolute right-3 top-3 flex flex-col items-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-[#00E5FF]/55 bg-[#041022]/85 shadow-[0_0_15px_rgba(0,229,255,0.25)]">
            <span className="absolute top-1 font-mono-hud text-[8.5px] font-bold text-[#00E5FF]">
              N
            </span>
            <span className="absolute bottom-1 font-mono-hud text-[8.5px] font-bold text-slate-400">
              S
            </span>
            <span className="absolute left-1.5 font-mono-hud text-[8.5px] font-bold text-slate-300">
              W
            </span>
            <span className="absolute right-1.5 font-mono-hud text-[8.5px] font-bold text-slate-300">
              E
            </span>
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full border border-cyan-400/40 transition-transform"
              style={{ transform: `rotate(${-azimuthDeg}deg)` }}
            >
              <Compass className="h-4 w-4 text-[#00E5FF]" />
            </div>
          </div>
          <span className="mt-1 font-mono-hud text-[9px] text-cyan-300/80">
            AZIMUTH {azimuthDeg}°
          </span>
        </div>

        {/* Dynamic Leader-Line SVG & Neon Callout Labels */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {labels.brainLeft.visible && (
            <g>
              <line
                x1={labels.brainLeft.x}
                y1={labels.brainLeft.y}
                x2={Math.max(24, labels.brainLeft.x - 78)}
                y2={Math.max(38, labels.brainLeft.y - 34)}
                stroke="#00E5FF"
                strokeWidth="1.2"
                strokeDasharray="3 2"
              />
              <circle cx={labels.brainLeft.x} cy={labels.brainLeft.y} r="3" fill="#00E5FF" />
            </g>
          )}
          {labels.ed.visible && (
            <g>
              <line
                x1={labels.ed.x}
                y1={labels.ed.y}
                x2={labels.ed.x + 68}
                y2={Math.max(40, labels.ed.y - 42)}
                stroke="#FFD60A"
                strokeWidth="1.2"
              />
              <circle cx={labels.ed.x} cy={labels.ed.y} r="3" fill="#FFD60A" />
            </g>
          )}
          {labels.et.visible && (
            <g>
              <line
                x1={labels.et.x}
                y1={labels.et.y}
                x2={labels.et.x + 76}
                y2={labels.et.y - 4}
                stroke="#FF2A6D"
                strokeWidth="1.2"
              />
              <circle cx={labels.et.x} cy={labels.et.y} r="3" fill="#FF2A6D" />
            </g>
          )}
          {labels.tc.visible && (
            <g>
              <line
                x1={labels.tc.x}
                y1={labels.tc.y}
                x2={labels.tc.x + 72}
                y2={labels.tc.y + 34}
                stroke="#FF7B00"
                strokeWidth="1.2"
              />
              <circle cx={labels.tc.x} cy={labels.tc.y} r="3" fill="#FF7B00" />
            </g>
          )}
        </svg>

        {/* Left Callout Badge */}
        {labels.brainLeft.visible && (
          <div
            className="pointer-events-none absolute rounded-sm border border-[#00E5FF]/55 bg-[#041022]/90 px-2 py-1 font-mono-hud text-[9.5px] font-bold text-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.2)]"
            style={{
              left: `${Math.max(12, labels.brainLeft.x - 190)}px`,
              top: `${Math.max(18, labels.brainLeft.y - 54)}px`,
            }}
          >
            3D SEGRESNET SURFACE RECONSTRUCTION
          </div>
        )}

        {/* Tumor Sub-Region Neon Callout Labels (ED / ET / TC) */}
        {labels.ed.visible && (
          <div
            className="pointer-events-none absolute rounded-sm border border-[#FFD60A]/65 bg-[#041022]/90 px-1.5 py-0.5 font-mono-hud text-[9.5px] font-bold text-[#FFD60A]"
            style={{
              left: `${labels.ed.x + 72}px`,
              top: `${Math.max(24, labels.ed.y - 52)}px`,
            }}
          >
            🟡 Perilesional Edema (ED) • {patient.segmentation.edCm3.toFixed(1)} cm³
          </div>
        )}
        {labels.et.visible && (
          <div
            className="pointer-events-none absolute rounded-sm border border-[#FF2A6D]/70 bg-[#041022]/90 px-1.5 py-0.5 font-mono-hud text-[9.5px] font-bold text-[#FF2A6D]"
            style={{
              left: `${labels.et.x + 80}px`,
              top: `${labels.et.y - 14}px`,
            }}
          >
            🔴 Enhancing Core (ET) • {patient.segmentation.etCm3.toFixed(1)} cm³
          </div>
        )}
        {labels.tc.visible && (
          <div
            className="pointer-events-none absolute rounded-sm border border-[#FF7B00]/70 bg-[#041022]/90 px-1.5 py-0.5 font-mono-hud text-[9.5px] font-bold text-[#FF7B00]"
            style={{
              left: `${labels.tc.x + 76}px`,
              top: `${labels.tc.y + 24}px`,
            }}
          >
            🟠 Necrotic Core (TC) • {patient.segmentation.tcCm3.toFixed(1)} cm³
          </div>
        )}

        {/* Orbital Ring W / E Directional Arrows */}
        {labels.westRing.visible && (
          <div
            className="pointer-events-none absolute rounded-full border border-cyan-400/50 bg-[#030b18]/90 px-1.5 py-0.5 font-mono-hud text-[9px] font-bold text-[#00E5FF]"
            style={{ left: `${labels.westRing.x - 14}px`, top: `${labels.westRing.y - 10}px` }}
          >
            ◀ W
          </div>
        )}
        {labels.eastRing.visible && (
          <div
            className="pointer-events-none absolute rounded-full border border-cyan-400/50 bg-[#030b18]/90 px-1.5 py-0.5 font-mono-hud text-[9px] font-bold text-[#00E5FF]"
            style={{ left: `${labels.eastRing.x - 14}px`, top: `${labels.eastRing.y - 10}px` }}
          >
            E ▶
          </div>
        )}

        {/* Bottom-Left Stereotactic Coordinate Readout */}
        <div className="pointer-events-none absolute bottom-14 left-3 rounded-sm border border-cyan-500/40 bg-[#040d1d]/90 px-2.5 py-1.5 font-mono-hud">
          <p className="text-[9.5px] text-cyan-400">TUMOR COORD:</p>
          <p className="text-[11px] font-bold text-white">
            X {coords.x >= 0 ? `+${coords.x}` : coords.x} / Y{' '}
            {coords.y >= 0 ? `+${coords.y}` : coords.y} / Z{' '}
            {coords.z >= 0 ? `+${coords.z}` : coords.z}
          </p>
          <p className="text-[10.5px] font-bold text-[#00E5FF]">
            VOL: {patient.segmentation.wtCm3.toFixed(1)} cm³
          </p>
        </div>

        {/* Bottom-Right Anatomical Lobe Readout */}
        <div className="pointer-events-none absolute bottom-14 right-3 rounded-sm border border-cyan-500/40 bg-[#040d1d]/90 px-2.5 py-1.5 text-right font-mono-hud">
          <p className="text-[9.5px] text-cyan-400">LOCALIZATION:</p>
          <p className="text-[11px] font-bold text-white">
            {patient.anatomicalLobe}
          </p>
          <p className="text-[9.5px] text-amber-300">
            DICE: {patient.segmentation.diceScore.toFixed(3)}
          </p>
        </div>
      </div>

      {/* Floating HUD Control Bar */}
      <div className="border-t border-cyan-500/25 bg-[#040e20]/95 px-2.5 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Cortical Opacity Transparency Slider */}
          <label className="flex items-center gap-2 font-mono-hud text-[10px] text-slate-300">
            <span className="text-cyan-400">CORTICAL OPACITY:</span>
            <input
              type="range"
              min={0.05}
              max={0.6}
              step={0.01}
              value={corticalOpacity}
              onChange={(e) => setCorticalOpacity(Number(e.target.value))}
              className="hud-slider w-24"
            />
            <span className="w-8 font-bold text-[#00E5FF]">
              {corticalOpacity.toFixed(2)}
            </span>
          </label>

          {/* Camera Preset Buttons */}
          <div className="flex flex-wrap items-center gap-1">
            {CAMERA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={cn(
                  'rounded-sm border px-1.5 py-0.5 font-mono-hud text-[9.5px] font-semibold transition',
                  cameraPreset === preset.id
                    ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                    : 'border-cyan-500/20 bg-[#030a17] text-slate-400 hover:border-cyan-400/50 hover:text-slate-200'
                )}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyPreset('perspective')}
              title="Reset Orbit View"
              className="rounded-sm border border-cyan-500/25 bg-[#030a17] p-1 text-cyan-300 hover:border-cyan-400"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </HudPanel>
  );
}
