import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  COLOR_OPTIONS,
  HELMET_ANGLES,
  HelmetBuildState,
  PanelKey,
  VISOR_OPTIONS,
} from '../data/helmetConfig';
import {
  createCheekPadGeometry,
  createChinStrapGeometry,
  createCrestShieldGeometry,
  createInnerLinerGeometry,
  createNeckRollGeometry,
  createOuterShellGeometry,
  createRimBeadingGeometry,
  createStripeRibbonGeometry,
  createVisorBrowTrimGeometry,
  createVisorShieldGeometry,
  evalShellNormal,
  evalShellPoint,
  getHelmetPhiMax,
} from '../three/helmetGeometry';
import {
  createMonogramTexture,
  createStudioTextures,
  createWingBadgeTexture,
  MaterialTextureSet,
} from '../three/helmetTextures';

interface HelmetStageProps {
  build: HelmetBuildState;
  angleIndex: number;
  presetTriggerKey: number;
  onAngleChange: (nextIndex: number) => void;
  onPresetSelect: (nextIndex: number) => void;
  onSelectZone: (panel: PanelKey) => void;
}

interface SceneRefs {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  shellMat: THREE.MeshPhysicalMaterial;
  visorMat: THREE.MeshPhysicalMaterial;
  visorGroup: THREE.Group;
  stripeGroup: THREE.Group;
  crestGroup: THREE.Group;
  monogramGroup: THREE.Group;
  monogramFaceMat: THREE.MeshStandardMaterial;
  wingGroup: THREE.Group;
  textures: MaterialTextureSet;
  maxAnisotropy: number;
  monogramTex: THREE.CanvasTexture | null;
  requestRender: () => void;
  startCameraPreset: (azimuth: number, polar: number) => void;
}

const CAMERA_DISTANCE = 3.55;
const ORBIT_TARGET = new THREE.Vector3(0, 0.02, 0);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function closestAnglePresetIndex(azimuth: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < HELMET_ANGLES.length; i++) {
    const dist = Math.abs(shortestAngleDiff(azimuth, HELMET_ANGLES[i].azimuth));
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export const HelmetStage: React.FC<HelmetStageProps> = ({
  build,
  angleIndex,
  presetTriggerKey,
  onAngleChange,
  onPresetSelect,
  onSelectZone,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<SceneRefs | null>(null);
  const onAngleChangeRef = useRef(onAngleChange);
  const onSelectZoneRef = useRef(onSelectZone);
  onAngleChangeRef.current = onAngleChange;
  onSelectZoneRef.current = onSelectZone;

  const [webglFailed, setWebglFailed] = useState(false);
  const [liveAngleLabel, setLiveAngleLabel] = useState(
    HELMET_ANGLES[angleIndex]?.label || '360° · Front'
  );

  // Initialize Three.js Scene once in an isolated ref container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';

    const width = container.clientWidth || 440;
    const height = container.clientHeight || 440;
    renderer.setSize(width, height, false);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    const initialPreset = HELMET_ANGLES[0];
    const initSpherical = new THREE.Spherical(
      CAMERA_DISTANCE,
      initialPreset.polar,
      initialPreset.azimuth
    );
    camera.position.setFromSpherical(initSpherical).add(ORBIT_TARGET);
    camera.lookAt(ORBIT_TARGET);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(ORBIT_TARGET);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 2.6;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.7;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;

    // Studio Environment Reflections (PMREM RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig + Softboxes
    const hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0xd8cec9, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.9);
    keyLight.position.set(2.8, 4.2, 3.6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 12;
      const d = 1.8;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef2f7, 0.75);
    fillLight.position.set(-3.4, 1.8, 2.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.35);
    rimLight.position.set(-1.5, 2.8, -3.8);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xffffff, 2.4, 2.4, 1.4);
      softboxTop.position.set(-0.9, 3.2, 1.6);
      softboxTop.lookAt(0, 0.2, 0);
      scene.add(softboxTop);

      const softboxSide = new THREE.RectAreaLight(0xfff9f2, 1.4, 1.6, 2.0);
      softboxSide.position.set(3.1, 1.2, 1.4);
      softboxSide.lookAt(0, 0, 0);
      scene.add(softboxSide);
    }

    // Procedural Textures
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createStudioTextures(maxAnisotropy);
    const disposables: Array<{ dispose: () => void }> = [];

    // Grounded Studio Contact Shadow Plane
    const contactPlaneGeo = new THREE.PlaneGeometry(3.1, 3.1);
    const contactPlaneMat = new THREE.MeshBasicMaterial({
      map: textures.shadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const contactPlane = new THREE.Mesh(contactPlaneGeo, contactPlaneMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -1.16;
    scene.add(contactPlane);
    disposables.push(contactPlaneGeo, contactPlaneMat);

    // Master Helmet Group
    const helmetGroup = new THREE.Group();
    scene.add(helmetGroup);

    // 1. Outer Sculpted Shell
    const shellGeo = createOuterShellGeometry(96, 56);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c1c1c,
      roughness: 0.12,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.15,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.castShadow = !isSoftwareGl;
    shellMesh.receiveShadow = !isSoftwareGl;
    shellMesh.userData.targetPanel = 'color';
    helmetGroup.add(shellMesh);
    disposables.push(shellGeo, shellMat);

    // 2. Inner Quilted Leather & EPS Liner
    const innerGeo = createInnerLinerGeometry(-0.065, 72, 40);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x262220,
      roughness: 0.78,
      metalness: 0.02,
      bumpMap: textures.leatherBumpMap,
      bumpScale: 0.012,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    innerMesh.receiveShadow = !isSoftwareGl;
    innerMesh.userData.targetPanel = 'color';
    helmetGroup.add(innerMesh);
    disposables.push(innerGeo, innerMat);

    // 3. Continuous Rounded Rubber/Chrome Rim Beading
    const rimGeo = createRimBeadingGeometry(128, 0.036);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x1a1919,
      roughness: 0.48,
      metalness: 0.14,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.castShadow = !isSoftwareGl;
    rimMesh.userData.targetPanel = 'color';
    helmetGroup.add(rimMesh);
    disposables.push(rimGeo, rimMat);

    // 4. Plush Interior Neck Roll & Cheek Pads
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x332b26,
      roughness: 0.72,
      metalness: 0.03,
      bumpMap: textures.leatherBumpMap,
      bumpScale: 0.01,
    });
    disposables.push(padMat);

    const neckRollGeo = createNeckRollGeometry(64);
    const neckRollMesh = new THREE.Mesh(neckRollGeo, padMat);
    helmetGroup.add(neckRollMesh);
    disposables.push(neckRollGeo);

    const cheekGeoL = createCheekPadGeometry(-1);
    const cheekMeshL = new THREE.Mesh(cheekGeoL, padMat);
    cheekMeshL.position.set(-0.62, -0.44, 0.06);
    cheekMeshL.rotation.set(0.1, 0.25, -0.18);
    helmetGroup.add(cheekMeshL);
    disposables.push(cheekGeoL);

    const cheekGeoR = createCheekPadGeometry(1);
    const cheekMeshR = new THREE.Mesh(cheekGeoR, padMat);
    cheekMeshR.position.set(0.62, -0.44, 0.06);
    cheekMeshR.rotation.set(0.1, -0.25, 0.18);
    helmetGroup.add(cheekMeshR);
    disposables.push(cheekGeoR);

    // 5. Leather Chin Strap & Machined Brass D-Ring Closure
    const strapGeo = createChinStrapGeometry();
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x221d1a,
      roughness: 0.65,
      metalness: 0.04,
    });
    const strapMesh = new THREE.Mesh(strapGeo, strapMat);
    strapMesh.castShadow = !isSoftwareGl;
    helmetGroup.add(strapMesh);
    disposables.push(strapGeo, strapMat);

    const buckleMat = new THREE.MeshStandardMaterial({
      color: 0xd4c29e,
      metalness: 0.88,
      roughness: 0.22,
    });
    const dRingGeo = new THREE.TorusGeometry(0.042, 0.008, 10, 24);
    const dRingMesh = new THREE.Mesh(dRingGeo, buckleMat);
    dRingMesh.position.set(-0.34, -0.94, 0.21);
    dRingMesh.rotation.set(0.3, 0.4, -0.6);
    helmetGroup.add(dRingMesh);
    disposables.push(dRingGeo, buckleMat);

    // 6. Forehead Brow Snap Studs (3 classic brass/chrome snaps)
    const snapMat = new THREE.MeshStandardMaterial({
      color: 0xc9c6c2,
      metalness: 0.92,
      roughness: 0.18,
    });
    const snapGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.016, 18);
    disposables.push(snapMat, snapGeo);

    const snapThetas = [-0.24 * Math.PI, 0, 0.24 * Math.PI];
    snapThetas.forEach((sTheta) => {
      const sPhi = getHelmetPhiMax(sTheta) - 0.045;
      const pos = evalShellPoint(sTheta, sPhi, 0.005);
      const norm = evalShellNormal(sTheta, sPhi);
      const snap = new THREE.Mesh(snapGeo, snapMat);
      snap.position.copy(pos);
      snap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), norm);
      snap.userData.targetPanel = 'visor';
      helmetGroup.add(snap);
    });

    // 7. Heritage Racing Stripe Group (ivory center + gold pinstripes hugging shell)
    const stripeGroup = new THREE.Group();
    const stripeCenterGeo = createStripeRibbonGeometry(0.088, 0, 0.004, 84);
    const stripeCenterMat = new THREE.MeshPhysicalMaterial({
      color: 0xf3efe6,
      roughness: 0.18,
      metalness: 0.04,
      clearcoat: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const stripeCenterMesh = new THREE.Mesh(stripeCenterGeo, stripeCenterMat);
    stripeCenterMesh.userData.targetPanel = 'logo';
    stripeGroup.add(stripeCenterMesh);

    const pinGeoL = createStripeRibbonGeometry(0.011, -0.106, 0.004, 84);
    const pinGeoR = createStripeRibbonGeometry(0.011, 0.106, 0.004, 84);
    const pinMat = new THREE.MeshPhysicalMaterial({
      color: 0xb59b6d,
      roughness: 0.24,
      metalness: 0.55,
      clearcoat: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pinMeshL = new THREE.Mesh(pinGeoL, pinMat);
    const pinMeshR = new THREE.Mesh(pinGeoR, pinMat);
    pinMeshL.userData.targetPanel = 'logo';
    pinMeshR.userData.targetPanel = 'logo';
    stripeGroup.add(pinMeshL, pinMeshR);
    helmetGroup.add(stripeGroup);
    disposables.push(
      stripeCenterGeo,
      stripeCenterMat,
      pinGeoL,
      pinGeoR,
      pinMat
    );

    // 8. Forehead Emblem / Logo Zone (positioned cleanly above brow line)
    const logoTheta = 0;
    const logoPhi = 0.215 * Math.PI;
    const logoAnchor = evalShellPoint(logoTheta, logoPhi, 0.012);
    const logoNormal = evalShellNormal(logoTheta, logoPhi);

    const logoContainer = new THREE.Group();
    logoContainer.position.copy(logoAnchor);
    logoContainer.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      logoNormal
    );
    helmetGroup.add(logoContainer);

    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0xd4c29e,
      metalness: 0.85,
      roughness: 0.24,
    });
    const darkEnamelMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c1c1c,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.9,
    });
    const ivoryEnamelMat = new THREE.MeshPhysicalMaterial({
      color: 0xf3efe6,
      roughness: 0.18,
      metalness: 0.04,
      clearcoat: 0.85,
    });
    disposables.push(bezelMat, darkEnamelMat, ivoryEnamelMat);

    // Crest Emblem
    const crestGroup = new THREE.Group();
    const crestDiscGeo = new THREE.CylinderGeometry(0.115, 0.12, 0.016, 36);
    crestDiscGeo.rotateX(Math.PI / 2);
    const crestDisc = new THREE.Mesh(crestDiscGeo, darkEnamelMat);
    crestDisc.userData.targetPanel = 'logo';

    const crestRingGeo = new THREE.TorusGeometry(0.115, 0.011, 12, 36);
    const crestRing = new THREE.Mesh(crestRingGeo, bezelMat);
    crestRing.position.z = 0.005;
    crestRing.userData.targetPanel = 'logo';

    const shieldGeo = createCrestShieldGeometry();
    const shieldMesh = new THREE.Mesh(shieldGeo, ivoryEnamelMat);
    shieldMesh.position.z = 0.01;
    shieldMesh.userData.targetPanel = 'logo';

    crestGroup.add(crestDisc, crestRing, shieldMesh);
    logoContainer.add(crestGroup);
    disposables.push(crestDiscGeo, crestRingGeo, shieldGeo);

    // Monogram Emblem
    const monogramGroup = new THREE.Group();
    const monoBaseGeo = new THREE.CylinderGeometry(0.115, 0.12, 0.016, 36);
    monoBaseGeo.rotateX(Math.PI / 2);
    const monoBase = new THREE.Mesh(monoBaseGeo, ivoryEnamelMat);
    monoBase.userData.targetPanel = 'logo';

    const monoRingGeo = new THREE.TorusGeometry(0.115, 0.011, 12, 36);
    const monoRing = new THREE.Mesh(monoRingGeo, bezelMat);
    monoRing.position.z = 0.005;
    monoRing.userData.targetPanel = 'logo';

    const monoFaceGeo = new THREE.CircleGeometry(0.106, 36);
    const monogramTex = createMonogramTexture('AM', maxAnisotropy);
    const monogramFaceMat = new THREE.MeshStandardMaterial({
      map: monogramTex,
      roughness: 0.25,
      metalness: 0.04,
    });
    const monoFace = new THREE.Mesh(monoFaceGeo, monogramFaceMat);
    monoFace.position.z = 0.01;
    monoFace.userData.targetPanel = 'logo';

    monogramGroup.add(monoBase, monoRing, monoFace);
    logoContainer.add(monogramGroup);
    disposables.push(monoBaseGeo, monoRingGeo, monoFaceGeo, monogramFaceMat);

    // Wing "NO.01" Plaque (shown with Heritage Stripe)
    const wingGroup = new THREE.Group();
    const wingTex = createWingBadgeTexture(maxAnisotropy);
    const wingBoxGeo = new THREE.BoxGeometry(0.24, 0.11, 0.018);
    const wingFaceMat = new THREE.MeshStandardMaterial({
      map: wingTex,
      roughness: 0.25,
      metalness: 0.08,
    });
    const wingMesh = new THREE.Mesh(wingBoxGeo, [
      bezelMat,
      bezelMat,
      bezelMat,
      bezelMat,
      wingFaceMat,
      darkEnamelMat,
    ]);
    wingMesh.userData.targetPanel = 'logo';
    wingGroup.add(wingMesh);
    logoContainer.add(wingGroup);
    disposables.push(wingBoxGeo, wingFaceMat, wingTex);

    // 9. Curved Polycarbonate Visor Shield & Machined Side Pivots
    const visorGroup = new THREE.Group();
    const visorGeo = createVisorShieldGeometry(56, 24);
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x23282c,
      transparent: true,
      opacity: 0.72,
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const visorMesh = new THREE.Mesh(visorGeo, visorMat);
    visorMesh.renderOrder = 10;
    visorMesh.userData.targetPanel = 'visor';
    visorGroup.add(visorMesh);
    disposables.push(visorGeo, visorMat);

    const browTrimGeo = createVisorBrowTrimGeometry(48);
    const browTrimMat = new THREE.MeshStandardMaterial({
      color: 0x161616,
      roughness: 0.45,
      metalness: 0.15,
    });
    const browTrimMesh = new THREE.Mesh(browTrimGeo, browTrimMat);
    browTrimMesh.userData.targetPanel = 'visor';
    visorGroup.add(browTrimMesh);
    disposables.push(browTrimGeo, browTrimMat);

    // Left & Right Machined Aluminum Visor Pivot Discs
    const pivotMat = new THREE.MeshStandardMaterial({
      color: 0xd0ceca,
      metalness: 0.9,
      roughness: 0.2,
    });
    const pivotDiscGeo = new THREE.CylinderGeometry(0.064, 0.068, 0.026, 28);
    const pivotCapGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.032, 24);
    disposables.push(pivotMat, pivotDiscGeo, pivotCapGeo);

    ([-1, 1] as const).forEach((side) => {
      const pTheta = side * 0.46 * Math.PI;
      const pPhi = getHelmetPhiMax(pTheta) + 0.02;
      const pPos = evalShellPoint(pTheta, pPhi, 0.036);
      pPos.x *= 1.015;
      const pNorm = evalShellNormal(pTheta, pPhi);

      const pivotSub = new THREE.Group();
      pivotSub.position.copy(pPos);
      pivotSub.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pNorm);

      const disc = new THREE.Mesh(pivotDiscGeo, pivotMat);
      disc.userData.targetPanel = 'visor';
      const cap = new THREE.Mesh(pivotCapGeo, darkEnamelMat);
      cap.position.y = 0.004;
      cap.userData.targetPanel = 'visor';
      pivotSub.add(disc, cap);
      visorGroup.add(pivotSub);
    });

    helmetGroup.add(visorGroup);

    // Pre-compile shaders on GPU devices to avoid first-interaction stutter
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced On-Demand Render Scheduler + Software WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let isDisposed = false;

    const currentSpherical = new THREE.Spherical();
    const targetSpherical = {
      active: false,
      azimuth: initialPreset.azimuth,
      polar: initialPreset.polar,
    };

    let lastClockTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (isDisposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (isDisposed) return;
        renderDirty = false;

        const now = performance.now();
        const delta = Math.min(0.05, Math.max(0.001, (now - lastClockTime) / 1000));
        lastClockTime = now;

        let needsMoreFrames = false;

        if (targetSpherical.active) {
          const offset = camera.position.clone().sub(controls.target);
          currentSpherical.setFromVector3(offset);

          const azDiff = shortestAngleDiff(
            currentSpherical.theta,
            targetSpherical.azimuth
          );
          const polDiff = targetSpherical.polar - currentSpherical.phi;

          if (Math.abs(azDiff) < 0.003 && Math.abs(polDiff) < 0.003) {
            currentSpherical.theta = targetSpherical.azimuth;
            currentSpherical.phi = targetSpherical.polar;
            targetSpherical.active = false;
          } else {
            const lambda = isSoftwareGl ? 18 : 10;
            const stepAz = THREE.MathUtils.damp(0, azDiff, lambda, delta);
            const stepPol = THREE.MathUtils.damp(0, polDiff, lambda, delta);
            currentSpherical.theta += stepAz;
            currentSpherical.phi += stepPol;
            needsMoreFrames = true;
          }

          offset.setFromSpherical(currentSpherical);
          camera.position.copy(controls.target).add(offset);
          camera.lookAt(controls.target);
        }

        const updated = controls.update();
        if (updated || needsMoreFrames) {
          renderDirty = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !isDisposed) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    const startCameraPreset = (azimuth: number, polar: number) => {
      targetSpherical.azimuth = azimuth;
      targetSpherical.polar = polar;
      targetSpherical.active = true;
      requestRender();
    };

    // OrbitControls events
    const handleControlsStart = () => {
      targetSpherical.active = false;
    };
    const handleControlsChange = () => {
      const offset = camera.position.clone().sub(controls.target);
      currentSpherical.setFromVector3(offset);
      const nearestIdx = closestAnglePresetIndex(currentSpherical.theta);
      setLiveAngleLabel(HELMET_ANGLES[nearestIdx].label);
      if (!targetSpherical.active) {
        onAngleChangeRef.current(nearestIdx);
      }
      requestRender();
    };

    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Raycasting for clicking shell / visor / logo
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 6) return; // User was orbiting, not clicking

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(helmetGroup, true);
      const firstVisibleHit = hits.find((h) => {
        let obj: THREE.Object3D | null = h.object;
        while (obj) {
          if (!obj.visible) return false;
          obj = obj.parent;
        }
        return Boolean(h.object.userData.targetPanel);
      });

      if (firstVisibleHit) {
        const panel = firstVisibleHit.object.userData.targetPanel as PanelKey;
        onSelectZoneRef.current(panel);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // WebGL Context Loss Safety
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const handleContextRestored = () => {
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      shellMat,
      visorMat,
      visorGroup,
      stripeGroup,
      crestGroup,
      monogramGroup,
      monogramFaceMat,
      wingGroup,
      textures,
      maxAnisotropy,
      monogramTex,
      requestRender,
      startCameraPreset,
    };

    // Initial render
    requestRender();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      disposables.forEach((d) => d.dispose());
      textures.dispose();
      if (sceneRefs.current?.monogramTex) {
        sceneRefs.current.monogramTex.dispose();
      }
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Sync Build State (Color, Material, Visor, Logo, Monogram) to 3D Materials
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const colorObj =
      COLOR_OPTIONS.find((c) => c.id === build.color) || COLOR_OPTIONS[0];
    const visorObj =
      VISOR_OPTIONS.find((v) => v.id === build.visor) || VISOR_OPTIONS[0];

    const { shellMat, textures } = refs;

    // 1. Update Shell Color + Material Finish
    shellMat.map = null;
    shellMat.bumpMap = null;
    shellMat.bumpScale = 0;
    shellMat.roughnessMap = null;
    shellMat.anisotropy = 0;

    if (build.material === 'gloss') {
      shellMat.color.set(colorObj.mid);
      shellMat.roughness = 0.12;
      shellMat.metalness = 0.08;
      shellMat.clearcoat = 1.0;
      shellMat.clearcoatRoughness = 0.04;
      shellMat.envMapIntensity = 1.2;
    } else if (build.material === 'matte') {
      shellMat.color.set(colorObj.mid);
      shellMat.roughness = 0.72;
      shellMat.metalness = 0.04;
      shellMat.clearcoat = 0.04;
      shellMat.clearcoatRoughness = 0.6;
      shellMat.roughnessMap = textures.matteRoughnessMap;
      shellMat.envMapIntensity = 0.75;
    } else if (build.material === 'brushed') {
      // Brighten slightly for metallic reflection realism
      const metalCol = new THREE.Color(colorObj.mid);
      if (colorObj.id === 'obsidian') metalCol.set('#4c4f52');
      else metalCol.lerp(new THREE.Color('#c8cacd'), 0.25);
      shellMat.color.copy(metalCol);
      shellMat.roughness = 0.28;
      shellMat.metalness = 0.88;
      shellMat.anisotropy = 0.85;
      shellMat.clearcoat = 0.2;
      shellMat.clearcoatRoughness = 0.18;
      shellMat.bumpMap = textures.brushedBumpMap;
      shellMat.bumpScale = 0.008;
      shellMat.roughnessMap = textures.brushedRoughnessMap;
      shellMat.envMapIntensity = 1.3;
    } else if (build.material === 'carbon') {
      const carbonTint = new THREE.Color(colorObj.mid);
      if (colorObj.id === 'obsidian') carbonTint.set('#383a3d');
      else carbonTint.lerp(new THREE.Color('#6a6c70'), 0.3);
      shellMat.color.copy(carbonTint);
      shellMat.map = textures.carbonColorMap;
      shellMat.bumpMap = textures.carbonBumpMap;
      shellMat.bumpScale = 0.015;
      shellMat.roughness = 0.22;
      shellMat.metalness = 0.18;
      shellMat.clearcoat = 1.0;
      shellMat.clearcoatRoughness = 0.06;
      shellMat.envMapIntensity = 1.25;
    }
    shellMat.needsUpdate = true;

    // 2. Update Visor
    if (visorObj.id === 'none') {
      refs.visorGroup.visible = false;
    } else {
      refs.visorGroup.visible = true;
      refs.visorMat.color.set(visorObj.tintHex);
      refs.visorMat.opacity = visorObj.opacity;
      refs.visorMat.metalness = visorObj.metalness;
      refs.visorMat.roughness = visorObj.roughness;
      refs.visorMat.transparent = visorObj.id !== 'chrome';
      refs.visorMat.depthWrite = visorObj.id === 'chrome';
      refs.visorMat.needsUpdate = true;
    }

    // 3. Update Logo & Heritage Racing Stripe
    refs.stripeGroup.visible = build.logo === 'stripe';
    refs.crestGroup.visible = build.logo === 'crest';
    refs.monogramGroup.visible = build.logo === 'monogram';
    refs.wingGroup.visible = build.logo === 'stripe';

    // 4. Update Monogram CanvasTexture when initials change
    const newTex = createMonogramTexture(build.monogram, refs.maxAnisotropy);
    if (refs.monogramTex) {
      refs.monogramTex.dispose();
    }
    refs.monogramTex = newTex;
    refs.monogramFaceMat.map = newTex;
    refs.monogramFaceMat.needsUpdate = true;

    refs.requestRender();
  }, [build]);

  // Smooth Camera Preset Transition when user triggers < / > / Home / Reset
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || presetTriggerKey === 0) return;

    const preset = HELMET_ANGLES[angleIndex] || HELMET_ANGLES[0];
    setLiveAngleLabel(preset.label);
    refs.startCameraPreset(preset.azimuth, preset.polar);
  }, [presetTriggerKey]);

  const handleRotateLeft = () => {
    const next = (angleIndex - 1 + HELMET_ANGLES.length) % HELMET_ANGLES.length;
    onPresetSelect(next);
  };

  const handleRotateRight = () => {
    const next = (angleIndex + 1) % HELMET_ANGLES.length;
    onPresetSelect(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleRotateLeft();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleRotateRight();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <div
        tabIndex={0}
        aria-label="Interactive 3D helmet viewport. Drag to orbit 360 degrees, scroll to zoom, or use arrow keys."
        onKeyDown={handleKeyDown}
        className="w-full max-w-[460px] md:max-w-[500px] aspect-square flex items-center justify-center relative cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-light-primary rounded-full"
      >
        {!webglFailed ? (
          <div ref={mountRef} className="w-full h-full relative" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center gap-gutter-sm">
            <span className="font-title text-title-md text-light-on-surface">
              3D Studio Preview Unavailable
            </span>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-xs">
              WebGL hardware acceleration is required to render the interactive
              3D helmet model.
            </p>
          </div>
        )}
      </div>

      {/* 360° Turntable Controls */}
      <div className="mt-gutter-xs inline-flex items-center gap-gutter-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-gutter-sm py-gutter-xs">
        <button
          id="btn-rotate-left"
          type="button"
          onClick={handleRotateLeft}
          aria-label="Rotate helmet left"
          className="inline-flex items-center justify-center w-7 h-7 rounded-full text-light-on-surface hover:bg-light-surface-container transition-colors duration-120 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
        >
          <span
            className="material-symbols-outlined text-title-md"
            aria-hidden="true"
          >
            chevron_left
          </span>
        </button>
        <span
          id="angle-label"
          className="font-mono text-mono-sm text-light-on-surface-variant px-gutter-xs tabular-nums whitespace-nowrap min-w-[132px] text-center"
        >
          {liveAngleLabel}
        </span>
        <button
          id="btn-rotate-right"
          type="button"
          onClick={handleRotateRight}
          aria-label="Rotate helmet right"
          className="inline-flex items-center justify-center w-7 h-7 rounded-full text-light-on-surface hover:bg-light-surface-container transition-colors duration-120 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
        >
          <span
            className="material-symbols-outlined text-title-md"
            aria-hidden="true"
          >
            chevron_right
          </span>
        </button>
      </div>
    </div>
  );
};
