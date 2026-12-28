import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BASE_ORBIT_RADIUS,
  BURN_ORBIT_RADIUS,
  CONJUNCTION_POINT,
  DEB_PERIOD_HOURS,
  DEB_TANGENT,
  SAT_PERIOD_HOURS,
  SAT_TANGENT,
  CameraMode,
  clampPitch,
  clampZoom,
  computeOrbitPoint,
  estimateCollisionProbability,
} from '../lib/orbital';
import { createDebrisModel, createEarthAssembly, createSatelliteModel } from './models';
import { createSolarSystemEnvironment, SolarSystemAssembly } from './solarAtmospheres';
import {
  createCleanedCloudTexture,
  createOceanMaskTexture,
  createSoftGlowTexture,
} from './proceduralTextures';

import DAY_MAP_URL from '../assets/images/earth_day_map_1798455685188.jpg';
import CLOUD_MAP_URL from '../assets/images/earth_clouds_map_1798455685200.jpg';
import NIGHT_MAP_URL from '../assets/images/earth_night_map_1798455685214.jpg';

export interface SceneState {
  mode: CameraMode;
  timeHours: number;
  burnPreview: boolean;
  radarHour: number;
  deadlineHour: number;
  missDistanceM: number;
  sigmaM: number;
  sectionIndex: number; // 0 = hero/timeline, 1 = uncertainty encounter, 2 = decision console, 3 = limits/team
  reducedMotion: boolean;
  satelliteSpeed: number;
}

// Reusable scratch objects to guarantee zero GC allocations inside the render loop
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vNext = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vForward = new THREE.Vector3();
const _vDesiredPos = new THREE.Vector3();
const _vDesiredLook = new THREE.Vector3();
const _vDesiredUp = new THREE.Vector3(0, 1, 0);
const _vLocalOff = new THREE.Vector3();
const _vWorldOff = new THREE.Vector3();
const _vRiskTarget = new THREE.Vector3();
const _vTmp = new THREE.Vector3();
const _sunPos = new THREE.Vector3(-2.6, 1.35, -3.1);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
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

export class OrbitSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private state: SceneState;
  private disposed = false;
  private contextLost = false;
  private frameId = 0;
  private lastPerfMs = performance.now();
  private elapsedSec = 0;

  // Interactive camera controls (smoothly damped)
  private orbitYaw = 0.24;
  private orbitPitch = 0.2;
  private orbitZoom = 1.0;
  private satYaw = 0.72;
  private satPitch = 0.42;
  private satZoom = 1.18;
  private camInitialized = false;

  private currentLook = new THREE.Vector3(0, 0, 0);
  private currentUp = new THREE.Vector3(0, 1, 0);
  private pointerDrag: { x: number; y: number } | null = null;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;

  // Scene objects
  private earth: ReturnType<typeof createEarthAssembly>;
  private solarSystem: SolarSystemAssembly;
  private sat: ReturnType<typeof createSatelliteModel>;
  private deb: ReturnType<typeof createDebrisModel>;
  private encounterSat: ReturnType<typeof createSatelliteModel>;
  private encounterDeb: ReturnType<typeof createDebrisModel>;
  private stars: THREE.Points;
  private satTrail: THREE.Line;
  private burnTrail: THREE.Line;
  private debTrail: THREE.Line;
  private fireParticles: THREE.Points;
  private conjunctionWave: THREE.Mesh;
  private conjunctionLine: THREE.Line;
  private riskGroup: THREE.Group;
  private uncertaintyShells: THREE.Mesh[] = [];
  private hitPoints: THREE.Points;
  private disposables: Array<{ dispose: () => void }> = [];

  private onTextureReady?: () => void;

  constructor(container: HTMLElement, initialState: SceneState, onTextureReady?: () => void) {
    this.container = container;
    this.state = { ...initialState };
    this.onTextureReady = onTextureReady;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x0c0705, 1);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute(
      'aria-label',
      'Interactive 3D view of Earth, Meghna-Sat 1 satellite, debris fragment, and uncertainty shells'
    );
    canvas.setAttribute('data-testid', 'orbitguard-canvas');
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.01, 220);

    // Studio environment map so gold MLI foil, solar cells, and metals reflect richly
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    // Warm sunlit key light + cool space HemisphereLight fill + warm rim light
    const hemi = new THREE.HemisphereLight(0x9bc4f2, 0x3b2416, 0.78);
    const sunLight = new THREE.DirectionalLight(0xffe9c7, 2.55);
    sunLight.position.copy(_sunPos);
    const rimLight = new THREE.DirectionalLight(0x7fd1bd, 0.65);
    rimLight.position.set(2.8, -1.2, 2.6);
    this.scene.add(hemi, sunLight, rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Starfield with soft circular glow sprites
    const glowTex = createSoftGlowTexture();
    this.disposables.push(glowTex);
    this.stars = this.createStarfield(glowTex);
    this.scene.add(this.stars);

    // Realistic 3D Earth assembly
    this.earth = createEarthAssembly(_sunPos);
    this.scene.add(this.earth.group);
    this.loadEarthTextures(maxAniso);

    // Solar system environment: glowing Sun corona, Moon, Mars/Venus/Jupiter/Saturn/Neptune with atmospheres, and 3D meteors
    this.solarSystem = createSolarSystemEnvironment(_sunPos, glowTex);
    this.scene.add(this.solarSystem.group);

    // Hero composite Meghna-Sat 1 & spent rocket debris fragment
    this.sat = createSatelliteModel(maxAniso, 1.0);
    this.deb = createDebrisModel(maxAniso);
    this.scene.add(this.sat.group, this.deb.group);

    // Crisp orbital trajectory lines
    this.satTrail = this.createOrbitLine(180, 0x7fd1bd, 0.92);
    this.burnTrail = this.createOrbitLine(180, 0xe8b15a, 0.85);
    this.debTrail = this.createOrbitLine(180, 0xf2805c, 0.88);
    this.scene.add(this.satTrail, this.burnTrail, this.debTrail);

    // Thruster burn exhaust particle stream
    this.fireParticles = this.createParticlePoints(110, 0xffc26b, 0.036, glowTex);
    this.scene.add(this.fireParticles);

    // Conjunction pulse ring & radial line above Bangladesh / Meghna delta
    const waveGeo = new THREE.RingGeometry(0.044, 0.052, 64);
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xf2805c,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.conjunctionWave = new THREE.Mesh(waveGeo, waveMat);
    const pAnchor = new THREE.Vector3(...CONJUNCTION_POINT).multiplyScalar(BASE_ORBIT_RADIUS);
    this.conjunctionWave.position.copy(pAnchor);
    this.conjunctionWave.lookAt(0, 0, 0);
    this.scene.add(this.conjunctionWave);
    this.disposables.push(waveGeo, waveMat);

    const nadirGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...CONJUNCTION_POINT).multiplyScalar(1.005),
      pAnchor,
    ]);
    const nadirMat = new THREE.LineBasicMaterial({
      color: 0xe8b15a,
      transparent: true,
      opacity: 0.45,
    });
    this.conjunctionLine = new THREE.Line(nadirGeo, nadirMat);
    this.scene.add(this.conjunctionLine);
    this.disposables.push(nadirGeo, nadirMat);

    // Section 1 dedicated Encounter & Uncertainty scene (offset at x = 36)
    const encGroup = new THREE.Group();
    encGroup.position.set(36, 0, 0);
    this.scene.add(encGroup);

    this.encounterSat = createSatelliteModel(maxAniso, 3.2);
    encGroup.add(this.encounterSat.group);

    this.riskGroup = new THREE.Group();
    encGroup.add(this.riskGroup);
    this.encounterDeb = createDebrisModel(maxAniso);
    this.encounterDeb.group.scale.setScalar(2.4);
    this.riskGroup.add(this.encounterDeb.group);

    // 1σ, 2σ, 3σ concentric uncertainty shells
    for (const n of [1, 2, 3]) {
      const sGeo = new THREE.SphereGeometry(1, 28, 18);
      const sMat = new THREE.MeshBasicMaterial({
        color: 0xf2805c,
        transparent: true,
        opacity: n === 1 ? 0.19 : 0.1 / n,
        wireframe: n > 1,
        depthWrite: false,
      });
      const shell = new THREE.Mesh(sGeo, sMat);
      shell.userData.sigmaMul = n;
      this.riskGroup.add(shell);
      this.uncertaintyShells.push(shell);
      this.disposables.push(sGeo, sMat);
    }

    // 10,000-pass reference plane
    const gridPos = new Float32Array(3000);
    for (let i = 0; i < 1000; i++) {
      const ix = i % 40;
      const iz = Math.floor(i / 40);
      gridPos[i * 3] = (ix - 20) * 0.068;
      gridPos[i * 3 + 1] = -0.82;
      gridPos[i * 3 + 2] = (iz - 12.5) * 0.095;
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.BufferAttribute(gridPos, 3));
    const gridMat = new THREE.PointsMaterial({
      color: 0x9e7556,
      size: 0.028,
      map: glowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const gridPts = new THREE.Points(gridGeo, gridMat);
    encGroup.add(gridPts);
    this.disposables.push(gridGeo, gridMat);

    // Highlighted collision trajectories inside the Monte Carlo cloud
    this.hitPoints = this.createParticlePoints(200, 0xff5e3a, 0.11, glowTex);
    this.hitPoints.frustumCulled = false;
    encGroup.add(this.hitPoints);

    // Wire events
    this.bindEvents();
    this.resize();
    this.updateSceneDataAttributes();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Render initial frame immediately and start paced loop
    this.stepFrame(0.016);
    this.scheduleNext();
  }

  private createStarfield(glowTex: THREE.Texture): THREE.Points {
    const count = 2200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cWarm = new THREE.Color(0xffe9c7);
    const cCool = new THREE.Color(0xcce2ff);
    const cWhite = new THREE.Color(0xf4eee6);
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random distribution so screenshots are consistent
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const u = s1 - Math.floor(s1);
      const v = s2 - Math.floor(s2);
      const w = s3 - Math.floor(s3);

      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 42 + w * 46;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      if (w < 0.28) tmp.copy(cWarm);
      else if (w > 0.72) tmp.copy(cCool);
      else tmp.copy(cWhite);
      const dim = 0.45 + 0.55 * (1 - w * 0.5);
      colors[i * 3] = tmp.r * dim;
      colors[i * 3 + 1] = tmp.g * dim;
      colors[i * 3 + 2] = tmp.b * dim;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.34,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposables.push(geo, mat);
    return new THREE.Points(geo, mat);
  }

  private createOrbitLine(segments: number, color: number, opacity: number): THREE.Line {
    const arr = new Float32Array(segments * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
    });
    this.disposables.push(geo, mat);
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    return line;
  }

  private createParticlePoints(
    count: number,
    color: number,
    size: number,
    map: THREE.Texture
  ): THREE.Points {
    const arr = new Float32Array(count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size,
      map,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(geo, mat);
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  private loadEarthTextures(maxAniso: number): void {
    const loader = new THREE.TextureLoader();
    let dayMap: THREE.Texture | null = null;
    let nightMap: THREE.Texture | null = null;
    let oceanMask: THREE.Texture | null = null;
    let cloudMap: THREE.Texture | null = null;
    let loadedCount = 0;

    const tryApply = () => {
      loadedCount += 1;
      if (loadedCount === 3 && !this.disposed && dayMap && nightMap && oceanMask && cloudMap) {
        this.earth.setTextures({ dayMap, nightMap, oceanMask, cloudMap });
        this.onTextureReady?.();
      }
    };

    loader.load(
      DAY_MAP_URL,
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        dayMap = tex;
        oceanMask = createOceanMaskTexture(tex.image as HTMLImageElement);
        this.disposables.push(tex, oceanMask);
        tryApply();
      },
      undefined,
      () => tryApply()
    );

    loader.load(
      NIGHT_MAP_URL,
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        nightMap = tex;
        this.disposables.push(tex);
        tryApply();
      },
      undefined,
      () => tryApply()
    );

    loader.load(
      CLOUD_MAP_URL,
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        const cleaned = createCleanedCloudTexture(tex.image as HTMLImageElement);
        cleaned.anisotropy = maxAniso;
        cloudMap = cleaned;
        this.disposables.push(cleaned);
        tex.dispose();
        tryApply();
      },
      undefined,
      () => tryApply()
    );
  }

  public updateState(next: Partial<SceneState>): void {
    const prevMode = this.state.mode;
    this.state = { ...this.state, ...next };
    if (next.mode && next.mode !== prevMode) {
      this.updateSceneDataAttributes();
    }
  }

  public resetCamera(): void {
    this.orbitYaw = 0.24;
    this.orbitPitch = 0.2;
    this.orbitZoom = 1.0;
    this.satYaw = 0.72;
    this.satPitch = 0.42;
    this.satZoom = 1.18;
    this.updateSceneDataAttributes();
  }

  public zoomBy(deltaFactor: number): void {
    if (this.state.mode === 'satellite') {
      this.satZoom = clampZoom(this.satZoom * deltaFactor, 0.45, 2.2);
    } else {
      this.orbitZoom = clampZoom(this.orbitZoom * deltaFactor, 0.58, 1.9);
    }
    this.updateSceneDataAttributes();
  }

  public rotateEarthBy(dx: number, dy: number): void {
    this.orbitYaw -= dx;
    this.orbitPitch = clampPitch(this.orbitPitch + dy, -1.25, 1.25);
    this.updateSceneDataAttributes();
  }

  public rotateSatelliteBy(dx: number, dy: number): void {
    this.satYaw -= dx;
    this.satPitch = clampPitch(this.satPitch + dy, -1.35, 1.35);
    this.updateSceneDataAttributes();
  }

  private updateSceneDataAttributes(): void {
    this.container.dataset.cameraMode = this.state.mode;
    this.container.dataset.orbitYaw = this.orbitYaw.toFixed(2);
    this.container.dataset.orbitPitch = this.orbitPitch.toFixed(2);
    this.container.dataset.satYaw = this.satYaw.toFixed(2);
    this.container.dataset.satPitch = this.satPitch.toFixed(2);
    this.container.dataset.zoom = (
      this.state.mode === 'satellite' ? this.satZoom : this.orbitZoom
    ).toFixed(2);
  }

  private shouldIgnorePointerTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('button, input, label, select, textarea, a, [data-ui-panel]'));
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.shouldIgnorePointerTarget(e.target)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.pointerDrag = { x: e.clientX, y: e.clientY };
      this.renderer.domElement.style.cursor = 'grabbing';
    } else if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (this.lastPinchDist > 8 && dist > 8) {
        this.zoomBy(this.lastPinchDist / dist);
      }
      this.lastPinchDist = dist;
      return;
    }

    if (!this.pointerDrag) return;
    const dx = e.clientX - this.pointerDrag.x;
    const dy = e.clientY - this.pointerDrag.y;
    this.pointerDrag = { x: e.clientX, y: e.clientY };

    const sens = 0.0068;
    if (this.state.mode === 'satellite') {
      // Full 360° free horizontal orbit & generous vertical pitch around Meghna-Sat 1
      this.satYaw -= dx * sens * 1.15;
      this.satPitch = clampPitch(this.satPitch + dy * sens, -1.35, 1.35);
    } else {
      this.orbitYaw -= dx * sens;
      this.orbitPitch = clampPitch(this.orbitPitch + dy * sens, -1.25, 1.25);
    }
    this.updateSceneDataAttributes();
  };

  private handlePointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.pointerDrag = null;
      this.lastPinchDist = 0;
      this.renderer.domElement.style.cursor = 'grab';
    } else {
      const remaining = [...this.activePointers.values()][0];
      this.pointerDrag = { x: remaining.x, y: remaining.y };
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.state.sectionIndex > 0) return; // Allow normal page scrolling on lower sections
    if (this.shouldIgnorePointerTarget(e.target)) return;
    if (Math.abs(e.deltaY) < 1) return;
    if (this.state.mode === 'satellite' || e.ctrlKey || e.metaKey) {
      e.preventDefault();
      this.zoomBy(e.deltaY > 0 ? 1.08 : 0.92);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const step = 0.14;
    if (e.key === 'ArrowLeft') {
      if (this.state.mode === 'satellite') this.satYaw += step;
      else this.orbitYaw += step;
      this.updateSceneDataAttributes();
    } else if (e.key === 'ArrowRight') {
      if (this.state.mode === 'satellite') this.satYaw -= step;
      else this.orbitYaw -= step;
      this.updateSceneDataAttributes();
    } else if (e.key === 'ArrowUp') {
      if (this.state.mode === 'satellite') this.satPitch = clampPitch(this.satPitch + step);
      else this.orbitPitch = clampPitch(this.orbitPitch + step);
      this.updateSceneDataAttributes();
    } else if (e.key === 'ArrowDown') {
      if (this.state.mode === 'satellite') this.satPitch = clampPitch(this.satPitch - step);
      else this.orbitPitch = clampPitch(this.orbitPitch - step);
      this.updateSceneDataAttributes();
    }
  };

  private handleResize = () => this.resize();

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
  };

  private bindEvents(): void {
    const c = this.renderer.domElement;
    window.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    c.addEventListener('wheel', this.handleWheel, { passive: false });
    c.addEventListener('webglcontextlost', this.handleContextLost);
    c.addEventListener('webglcontextrestored', this.handleContextRestored);
    c.style.cursor = 'grab';
  }

  public resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 6);
          } else {
            gl.deleteSync(sync);
            this.frameId = window.setTimeout(() => this.tick(), 75);
          }
        };
        this.frameId = window.setTimeout(poll, 6);
      } else {
        this.frameId = window.setTimeout(() => this.tick(), 80);
      }
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastPerfMs) / 1000));
    this.lastPerfMs = now;
    this.elapsedSec += dt;

    if (!this.contextLost) {
      this.stepFrame(dt);
    }
    this.scheduleNext();
  }

  private stepFrame(dt: number): void {
    const s = this.elapsedSec;
    const st = this.state;
    const calm = st.reducedMotion;
    const t = st.timeHours;
    const burning = st.burnPreview && t >= st.deadlineHour;
    const satRadius = burning ? BURN_ORBIT_RADIUS : BASE_ORBIT_RADIUS;

    // Gentle realistic Earth rotation (at t=0 South Asia/Bangladesh faces our default camera)
    this.earth.earthMesh.rotation.y = t * (Math.PI / 18);
    this.earth.cloudMesh.rotation.y = t * (Math.PI / 16) + (calm ? 0 : s * 0.006);
    this.stars.rotation.y = calm ? 0 : s * 0.003;
    this.solarSystem.update(s, dt, calm, this.camera.position);

    // Meghna-Sat 1 & debris orbital positions
    const satPosArr = computeOrbitPoint(t, SAT_TANGENT, SAT_PERIOD_HOURS, satRadius);
    const satNextArr = computeOrbitPoint(t + 0.015, SAT_TANGENT, SAT_PERIOD_HOURS, satRadius);
    const debPosArr = computeOrbitPoint(t, DEB_TANGENT, DEB_PERIOD_HOURS, BASE_ORBIT_RADIUS);

    _vA.set(satPosArr[0], satPosArr[1], satPosArr[2]);
    _vNext.set(satNextArr[0], satNextArr[1], satNextArr[2]);
    _vB.set(debPosArr[0], debPosArr[1], debPosArr[2]);

    // Build orthonormal satellite frame: +Z forward, +Y radial zenith, +X cross right
    _vUp.copy(_vA).normalize();
    _vForward.copy(_vNext).sub(_vA).normalize();
    _vRight.crossVectors(_vUp, _vForward).normalize();
    _vUp.crossVectors(_vForward, _vRight).normalize();

    this.sat.group.position.copy(_vA);
    this.sat.group.up.copy(_vUp);
    this.sat.group.lookAt(_vNext);

    // Subtle burn plume animation
    this.sat.plumeGroup.visible = burning;
    if (burning) {
      const flick = calm ? 1 : 0.88 + Math.sin(s * 34) * 0.14;
      this.sat.plumeGroup.scale.set(1, 1, flick);
    }

    // Subtle navigation beacon brightness modulation
    const beaconMat = this.sat.beacon.material as THREE.MeshBasicMaterial;
    beaconMat.color.setHex(burning ? 0xffc26b : 0x7fd1bd);

    // Debris tumbling rotation (slows cleanly down with satellite speed)
    this.deb.group.position.copy(_vB);
    if (!calm) {
      const rate = Math.max(0, Math.min(2, st.satelliteSpeed));
      this.deb.group.rotation.set(s * 0.85 * rate, s * 1.15 * rate, s * 0.4 * rate);
    }

    // Update orbital trajectory arcs
    const satAttr = this.satTrail.geometry.attributes.position as THREE.BufferAttribute;
    const debAttr = this.debTrail.geometry.attributes.position as THREE.BufferAttribute;
    const burnAttr = this.burnTrail.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 180; i++) {
      const dtArc = (i - 105) * 0.0085;
      const pSat = computeOrbitPoint(t + dtArc, SAT_TANGENT, SAT_PERIOD_HOURS, BASE_ORBIT_RADIUS);
      const pBurn = computeOrbitPoint(t + dtArc, SAT_TANGENT, SAT_PERIOD_HOURS, BURN_ORBIT_RADIUS);
      const pDeb = computeOrbitPoint(t + dtArc, DEB_TANGENT, DEB_PERIOD_HOURS, BASE_ORBIT_RADIUS);
      satAttr.setXYZ(i, pSat[0], pSat[1], pSat[2]);
      burnAttr.setXYZ(i, pBurn[0], pBurn[1], pBurn[2]);
      debAttr.setXYZ(i, pDeb[0], pDeb[1], pDeb[2]);
    }
    satAttr.needsUpdate = true;
    burnAttr.needsUpdate = true;
    debAttr.needsUpdate = true;
    this.burnTrail.visible = st.burnPreview;

    // Burn exhaust particle wake (smooth trailing plume along thrust vector)
    this.fireParticles.visible = burning;
    if (burning) {
      const fAttr = this.fireParticles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < 110; i++) {
        const k = calm ? (i / 110) * 0.055 : ((i / 110 + s * 1.45) % 1) * 0.075;
        const p = computeOrbitPoint(t - k, SAT_TANGENT, SAT_PERIOD_HOURS, satRadius);
        const spread = k * 0.16;
        const jx = calm ? 0 : Math.sin(i * 17.1 + s * 5) * spread;
        const jy = calm ? 0 : Math.cos(i * 13.7 + s * 4) * spread;
        fAttr.setXYZ(i, p[0] + jx, p[1] + jy, p[2] + jx * 0.5);
      }
      fAttr.needsUpdate = true;
    }

    // Conjunction wave pulse ring & surface marker pulse
    const wavePhase = calm ? 0.45 : (s * 0.5) % 1;
    this.conjunctionWave.scale.setScalar(1 + wavePhase * 2.1);
    (this.conjunctionWave.material as THREE.MeshBasicMaterial).opacity = (1 - wavePhase) * 0.52;
    this.earth.markerPulse.scale.setScalar(1 + wavePhase * 1.9);
    (this.earth.markerPulse.material as THREE.MeshBasicMaterial).opacity = (1 - wavePhase) * 0.62;

    // Update Section 1 Encounter & Uncertainty shells scene (keep both sat & shells framed)
    const effMiss = st.missDistanceM + (st.burnPreview ? 650 : 0);
    const effSigma = st.sigmaM * (t < st.radarHour ? 1 : 0.6);
    _vRiskTarget.set(Math.min(1.65, effMiss / 720), Math.min(0.65, effMiss / 1900), 0);
    this.riskGroup.position.lerp(_vRiskTarget, calm ? 1 : Math.min(1, dt * 6));
    for (const shell of this.uncertaintyShells) {
      const mul = shell.userData.sigmaMul as number;
      shell.scale.setScalar(Math.max(0.08, (effSigma * mul) / 860));
    }
    if (!calm) {
      this.encounterSat.group.rotation.y = s * 0.28;
      this.encounterDeb.group.rotation.set(s * 0.9, s * 1.1, s * 0.35);
      this.riskGroup.rotation.y = s * 0.2;
    }

    const est = estimateCollisionProbability(effMiss, effSigma);
    const hits = Math.min(200, est.hitsPerTenThousand);
    const hAttr = this.hitPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 200; i++) {
      if (i < hits) {
        const j = (i * 7919 + 4242) % 1000;
        const ix = j % 40;
        const iz = Math.floor(j / 40);
        const k = calm ? 0.5 : (s * 0.45 + i * 0.137) % 1;
        hAttr.setXYZ(i, (ix - 20) * 0.068, -0.82 + k * 0.85, (iz - 12.5) * 0.095);
      } else {
        hAttr.setXYZ(i, 0, -25, 0);
      }
    }
    hAttr.needsUpdate = true;

    // Camera choreography across sections & modes
    const aspectScale = Math.max(1, 1.28 / this.camera.aspect);
    _vDesiredUp.set(0, 1, 0);
    _vDesiredLook.set(0, 0, 0);

    if (st.sectionIndex === 1) {
      // Section 1: 3D Uncertainty Encounter view framed clearly to the right of the left-edge panel
      const midX = 36 + _vRiskTarget.x * 0.48;
      _vDesiredLook.set(midX, 0.05, 0);
      const q = calm ? 0.1 : Math.sin(s * 0.2) * 0.3;
      _vDesiredPos.set(midX + Math.sin(q) * 5.65 * aspectScale, 1.4, Math.cos(q) * 5.65 * aspectScale);
    } else if (st.mode === 'topdown') {
      // 2D Top-Down overhead view directly above Bangladesh / Meghna conjunction point
      _vDesiredPos
        .set(CONJUNCTION_POINT[0], CONJUNCTION_POINT[1], CONJUNCTION_POINT[2])
        .multiplyScalar(4.45 * aspectScale * this.orbitZoom);
      _vDesiredUp.set(SAT_TANGENT[0], SAT_TANGENT[1], SAT_TANGENT[2]).normalize();
    } else if (st.mode === 'satellite') {
      // FREE-ROTATING SATELLITE PERSPECTIVE locked to Meghna-Sat 1's orbital frame
      _vDesiredLook.copy(_vA);
      const dist = 0.62 * this.satZoom;
      const cosP = Math.cos(this.satPitch);
      _vLocalOff.set(
        Math.sin(this.satYaw) * cosP * dist,
        Math.sin(this.satPitch) * dist,
        -Math.cos(this.satYaw) * cosP * dist
      );
      _vWorldOff
        .set(0, 0, 0)
        .addScaledVector(_vRight, _vLocalOff.x)
        .addScaledVector(_vUp, _vLocalOff.y)
        .addScaledVector(_vForward, _vLocalOff.z);
      _vDesiredPos.copy(_vA).add(_vWorldOff);
      _vDesiredUp.copy(_vUp);
    } else {
      // 3D Earth Orbit view centered on Asia / Bangladesh (-Z hemisphere at t=0)
      const baseAz = Math.PI + this.orbitYaw + (calm || st.sectionIndex > 0 ? 0 : s * 0.018);
      const baseEl = this.orbitPitch;
      const baseDist =
        (st.sectionIndex === 2 ? 5.25 : st.sectionIndex === 3 ? 4.85 : 4.95) *
        aspectScale *
        this.orbitZoom;
      _vDesiredPos.set(
        Math.sin(baseAz) * Math.cos(baseEl) * baseDist,
        Math.sin(baseEl) * baseDist,
        Math.cos(baseAz) * Math.cos(baseEl) * baseDist
      );
    }

    if (!this.camInitialized || calm) {
      this.camera.position.copy(_vDesiredPos);
      this.currentLook.copy(_vDesiredLook);
      this.currentUp.copy(_vDesiredUp);
      this.camInitialized = true;
    } else {
      // Faster snappy tracking in Satellite View so user drag feels instantaneous
      const lambda = st.mode === 'satellite' && st.sectionIndex === 0 ? 11 : 4.2;
      const k = 1 - Math.exp(-lambda * dt);
      this.camera.position.lerp(_vDesiredPos, k);
      this.currentLook.lerp(_vDesiredLook, k);
      this.currentUp.lerp(_vDesiredUp, k).normalize();
    }

    this.camera.up.copy(this.currentUp);
    this.camera.lookAt(this.currentLook);

    // Keep Earth and orbital rings strictly in open corridors away from outer-edge UI panels
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw > 1024 && (st.sectionIndex === 1 || st.sectionIndex === 3)) {
      this.camera.setViewOffset(vw, vh, -vw * 0.145, 0, vw, vh);
    } else if (vw > 1024 && st.sectionIndex === 2) {
      // Section 2 places alert card on far left & checks card on far right -> keep globe strictly centered
      this.camera.clearViewOffset();
    } else if (st.mode === 'orbit' && st.sectionIndex === 0) {
      // Lift Earth gently upward so it floats clearly above the bottom dock and clear of the right joystick
      this.camera.setViewOffset(vw, vh, 0, vh * 0.145, vw, vh);
    } else {
      this.camera.clearViewOffset();
    }

    // Keep Earth shader Sun direction slightly leading camera for rich sunlit ocean glint
    _vTmp.copy(_sunPos).normalize();
    this.earth.updateSunDirection(_vTmp);

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const c = this.renderer.domElement;
    window.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    c.removeEventListener('wheel', this.handleWheel);
    c.removeEventListener('webglcontextlost', this.handleContextLost);
    c.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.earth.dispose();
    this.solarSystem.dispose();
    this.sat.dispose();
    this.deb.dispose();
    this.encounterSat.dispose();
    this.encounterDeb.dispose();
    for (const d of this.disposables) d.dispose();

    this.renderer.dispose();
    if (c.parentElement === this.container) {
      this.container.removeChild(c);
    }
  }
}
