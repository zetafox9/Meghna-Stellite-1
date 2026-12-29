import * as THREE from 'three';
import {
  createDebrisMetalTexture,
  createFallbackEarthTexture,
  createGoldMliTextures,
  createSolarPanelTextures,
} from './proceduralTextures';
import { CONJUNCTION_POINT, EARTH_RADIUS } from '../lib/orbital';

export interface SatelliteAssembly {
  group: THREE.Group;
  plumeGroup: THREE.Group;
  solarLeft: THREE.Group;
  solarRight: THREE.Group;
  beacon: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds Meghna-Sat 1 as a detailed composite 12+ part procedural spacecraft
 * oriented with +Z forward (velocity vector), +Y zenith (away from Earth),
 * and -Y nadir (optical payload looking down at Earth).
 */
export function createSatelliteModel(maxAnisotropy: number, scale = 1): SatelliteAssembly {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const mli = createGoldMliTextures(maxAnisotropy);
  const solar = createSolarPanelTextures(maxAnisotropy);
  disposables.push(mli.map, mli.bumpMap, mli.roughnessMap, solar.map, solar.roughnessMap);

  const goldFoilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mli.map,
    bumpMap: mli.bumpMap,
    bumpScale: 0.008,
    roughnessMap: mli.roughnessMap,
    metalness: 0.9,
    roughness: 0.34,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x8e99a4,
    metalness: 0.78,
    roughness: 0.44,
  });

  const darkCompositeMat = new THREE.MeshStandardMaterial({
    color: 0x1b2127,
    metalness: 0.32,
    roughness: 0.74,
  });

  const radiatorMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2dc,
    metalness: 0.38,
    roughness: 0.5,
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b6ea8,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const solarFrontMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: solar.map,
    roughnessMap: solar.roughnessMap,
    metalness: 0.58,
    roughness: 0.26,
  });

  const solarBackMat = new THREE.MeshStandardMaterial({
    color: 0x2b3136,
    metalness: 0.35,
    roughness: 0.78,
  });

  const nozzleMat = new THREE.MeshStandardMaterial({
    color: 0x4b4a50,
    metalness: 0.88,
    roughness: 0.38,
    side: THREE.DoubleSide,
  });

  disposables.push(
    goldFoilMat,
    titaniumMat,
    darkCompositeMat,
    radiatorMat,
    lensMat,
    solarFrontMat,
    solarBackMat,
    nozzleMat
  );

  // 1. Primary octagonal gold MLI spacecraft bus
  const busGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.1, 8);
  busGeo.rotateX(Math.PI / 2);
  const bus = new THREE.Mesh(busGeo, goldFoilMat);
  group.add(bus);
  disposables.push(busGeo);

  // 1b. Clearly visible Bangladesh flag decals flush on the open octagonal flanks of the bus
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 256;
  flagCanvas.height = 154;
  const fctx = flagCanvas.getContext('2d');
  if (fctx) {
    // Bottle green field (#006A4E)
    fctx.fillStyle = '#006A4E';
    fctx.fillRect(0, 0, flagCanvas.width, flagCanvas.height);
    // Subtle crisp edge trim so decal reads cleanly on gold MLI foil
    fctx.strokeStyle = 'rgba(220, 240, 232, 0.72)';
    fctx.lineWidth = 6;
    fctx.strokeRect(3, 3, flagCanvas.width - 6, flagCanvas.height - 6);
    // Red circle (#F42A41) positioned slightly left of centre (official 9:20 hoist offset)
    fctx.fillStyle = '#F42A41';
    fctx.beginPath();
    fctx.arc(flagCanvas.width * 0.45, flagCanvas.height * 0.5, flagCanvas.height * 0.3, 0, Math.PI * 2);
    fctx.fill();
  }
  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  flagTex.anisotropy = maxAnisotropy;
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    emissive: 0xffffff,
    emissiveMap: flagTex,
    emissiveIntensity: 0.34,
    metalness: 0.05,
    roughness: 0.56,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const flagGeo = new THREE.PlaneGeometry(0.045, 0.025);
  const flagApothem = 0.044 * Math.cos(Math.PI / 8) + 0.0009;
  // Mount on all 4 unobstructed diagonal octagon flanks so flag is clear from every angle
  const flankAnglesDeg = [67.5, 112.5, 247.5, 292.5];
  const basisMat = new THREE.Matrix4();
  for (const deg of flankAnglesDeg) {
    const rad = (deg * Math.PI) / 180;
    const nx = Math.sin(rad);
    const ny = -Math.cos(rad);
    const normal = new THREE.Vector3(nx, ny, 0);
    // Tangent pointing upward along the octagon flank (so the flag reads right-side-up)
    const up = nx >= 0 ? new THREE.Vector3(-ny, nx, 0) : new THREE.Vector3(ny, -nx, 0);
    const right = new THREE.Vector3().crossVectors(up, normal);
    // Shift slightly away from the solar wing gimbal at y=0 while staying inside the face width
    const awayFromGimbal = ny >= 0 ? 0.0028 : -0.0028;
    const decal = new THREE.Mesh(flagGeo, flagMat);
    decal.name = `bd-flag-${deg}`;
    decal.position.copy(normal).multiplyScalar(flagApothem).addScaledVector(up, awayFromGimbal);
    basisMat.makeBasis(right, up, normal);
    decal.quaternion.setFromRotationMatrix(basisMat);
    group.add(decal);
  }
  disposables.push(flagTex, flagMat, flagGeo);

  // 2. Fore & aft titanium structural end-rings + recessed thruster collar
  const ringGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.011, 8);
  ringGeo.rotateX(Math.PI / 2);
  const foreRing = new THREE.Mesh(ringGeo, titaniumMat);
  foreRing.position.z = 0.049;
  const aftRing = new THREE.Mesh(ringGeo, titaniumMat);
  aftRing.position.z = -0.049;
  const aftCollarGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.008, 12);
  aftCollarGeo.rotateX(Math.PI / 2);
  const aftCollar = new THREE.Mesh(aftCollarGeo, darkCompositeMat);
  aftCollar.position.z = -0.056;
  const foreCapGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.006, 8);
  foreCapGeo.rotateX(Math.PI / 2);
  const foreCap = new THREE.Mesh(foreCapGeo, darkCompositeMat);
  foreCap.position.z = 0.056;
  group.add(foreRing, aftRing, aftCollar, foreCap);
  disposables.push(ringGeo, aftCollarGeo, foreCapGeo);

  // 3. Forward thermal radiator panels
  const radGeo = new THREE.BoxGeometry(0.046, 0.004, 0.068);
  const topRad = new THREE.Mesh(radGeo, radiatorMat);
  topRad.position.y = 0.043;
  group.add(topRad);
  disposables.push(radGeo);

  // 4. Nadir optical flood-mapping payload bay (-Y facing Earth)
  const bayGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.036, 16);
  const payloadBay = new THREE.Mesh(bayGeo, darkCompositeMat);
  payloadBay.position.set(0, -0.048, 0.012);
  group.add(payloadBay);
  disposables.push(bayGeo);

  const lensGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.006, 20);
  const lens = new THREE.Mesh(lensGeo, lensMat);
  lens.position.set(0, -0.064, 0.012);
  group.add(lens);
  disposables.push(lensGeo);

  const trimGeo = new THREE.TorusGeometry(0.02, 0.003, 10, 24);
  trimGeo.rotateX(Math.PI / 2);
  const lensTrim = new THREE.Mesh(trimGeo, titaniumMat);
  lensTrim.position.set(0, -0.065, 0.012);
  group.add(lensTrim);
  disposables.push(trimGeo);

  // 5. High-gain parabolic communication dish (LatheGeometry) raised cleanly on mounting mast
  const mastGeo = new THREE.CylinderGeometry(0.0045, 0.006, 0.032, 10);
  const mast = new THREE.Mesh(mastGeo, titaniumMat);
  mast.position.set(0, 0.056, -0.016);
  group.add(mast);
  disposables.push(mastGeo);

  const dishPoints = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.012, 0.002),
    new THREE.Vector2(0.024, 0.009),
    new THREE.Vector2(0.034, 0.02),
  ];
  const dishGeo = new THREE.LatheGeometry(dishPoints, 24);
  const dishMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd4,
    metalness: 0.35,
    roughness: 0.44,
    side: THREE.DoubleSide,
  });
  const dish = new THREE.Mesh(dishGeo, dishMat);
  dish.position.set(0, 0.072, -0.016);
  dish.rotation.x = Math.PI * 0.72;
  group.add(dish);
  disposables.push(dishGeo, dishMat);

  const feedGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 0.028, 8);
  const feed = new THREE.Mesh(feedGeo, titaniumMat);
  feed.position.set(0, 0.082, -0.028);
  feed.rotation.x = Math.PI * 0.72;
  const feedTip = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 10, 10), titaniumMat);
  feedTip.position.set(0, 0.09, -0.038);
  group.add(feed, feedTip);
  disposables.push(feedGeo, feedTip.geometry);

  // 6. Twin angled star-tracker optical baffles
  const baffleGeo = new THREE.CylinderGeometry(0.006, 0.0045, 0.022, 12);
  const stLeft = new THREE.Mesh(baffleGeo, darkCompositeMat);
  stLeft.position.set(-0.024, 0.044, 0.024);
  stLeft.rotation.set(0.35, 0, 0.45);
  const stRight = new THREE.Mesh(baffleGeo, darkCompositeMat);
  stRight.position.set(0.024, 0.044, 0.024);
  stRight.rotation.set(0.35, 0, -0.45);
  group.add(stLeft, stRight);
  disposables.push(baffleGeo);

  // 7. Forward S-band omni whip antennas
  const whipGeo = new THREE.CylinderGeometry(0.0016, 0.0022, 0.048, 8);
  const whipTop = new THREE.Mesh(whipGeo, titaniumMat);
  whipTop.position.set(0.018, 0.022, 0.064);
  whipTop.rotation.x = Math.PI / 2 - 0.35;
  const whipBot = new THREE.Mesh(whipGeo, titaniumMat);
  whipBot.position.set(-0.018, -0.018, 0.062);
  whipBot.rotation.x = Math.PI / 2 + 0.35;
  group.add(whipTop, whipBot);
  disposables.push(whipGeo);

  // 8. Articulated Left & Right Solar Array Wings
  const yokeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.042, 10);
  yokeGeo.rotateZ(Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(0.18, 0.004, 0.072);
  const ribGeo = new THREE.BoxGeometry(0.176, 0.003, 0.005);
  const hingeGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.014, 12);
  hingeGeo.rotateZ(Math.PI / 2);
  disposables.push(yokeGeo, wingGeo, ribGeo, hingeGeo);

  const wingMaterials = [
    titaniumMat, // +x
    titaniumMat, // -x
    solarFrontMat, // +y (sun-facing photovoltaic cells)
    solarBackMat, // -y (carbon stiffening backing)
    titaniumMat, // +z
    titaniumMat, // -z
  ];

  const buildWing = (side: -1 | 1): THREE.Group => {
    const wg = new THREE.Group();
    const gimbal = new THREE.Mesh(hingeGeo, darkCompositeMat);
    gimbal.position.x = side * 0.045;
    wg.add(gimbal);

    const yoke = new THREE.Mesh(yokeGeo, titaniumMat);
    yoke.position.x = side * 0.062;
    wg.add(yoke);

    const panel = new THREE.Mesh(wingGeo, wingMaterials);
    panel.position.x = side * 0.165;
    wg.add(panel);

    const ribA = new THREE.Mesh(ribGeo, titaniumMat);
    ribA.position.set(side * 0.165, -0.0035, 0.022);
    const ribB = new THREE.Mesh(ribGeo, titaniumMat);
    ribB.position.set(side * 0.165, -0.0035, -0.022);
    wg.add(ribA, ribB);

    // Subtle hinge seam across panel midpoint
    const midSeam = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.074), titaniumMat);
    midSeam.position.x = side * 0.165;
    wg.add(midSeam);
    disposables.push(midSeam.geometry);

    // Tilt panels slightly for dramatic solar specular glints
    wg.rotation.x = 0.25;
    return wg;
  };

  const solarLeft = buildWing(-1);
  const solarRight = buildWing(1);
  group.add(solarLeft, solarRight);

  // 9. Aft thruster bell nozzle (LatheGeometry)
  const nozzlePoints = [
    new THREE.Vector2(0.006, 0),
    new THREE.Vector2(0.009, -0.008),
    new THREE.Vector2(0.015, -0.022),
    new THREE.Vector2(0.02, -0.036),
  ];
  const nozzleGeo = new THREE.LatheGeometry(nozzlePoints, 20);
  nozzleGeo.rotateX(Math.PI / 2);
  const nozzle = new THREE.Mesh(nozzleGeo, nozzleMat);
  nozzle.position.z = -0.052;
  group.add(nozzle);
  disposables.push(nozzleGeo);

  // 10. Volumetric soft-fading GLSL burn plume (no hard polygon edges)
  const plumeGroup = new THREE.Group();
  plumeGroup.position.z = -0.086;
  plumeGroup.visible = false;

  const makePlumeMat = (coreColor: number, tipColor: number, intensity: number) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uCore: { value: new THREE.Color(coreColor) },
        uTip: { value: new THREE.Color(tipColor) },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uCore;
        uniform vec3 uTip;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          // vUv.y = 1.0 at nozzle exit (radius = rStart), 0.0 at feather tail
          float t = clamp(1.0 - vUv.y, 0.0, 1.0);
          float axial = smoothstep(0.0, 0.14, t) * pow(1.0 - t, 1.85);
          float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.45);
          vec3 col = mix(uCore, uTip, smoothstep(0.08, 0.72, t));
          float alpha = axial * edge * uIntensity;
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

  const coreGeo = new THREE.CylinderGeometry(0.012, 0.002, 0.14, 24, 1, true);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, -0.07);
  const coreMat = makePlumeMat(0xfff5db, 0xffaa4c, 1.15);
  plumeGroup.add(new THREE.Mesh(coreGeo, coreMat));

  const outerGeo = new THREE.CylinderGeometry(0.017, 0.042, 0.24, 24, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, -0.12);
  const outerMat = makePlumeMat(0xffbe6b, 0xf27042, 0.65);
  plumeGroup.add(new THREE.Mesh(outerGeo, outerMat));
  group.add(plumeGroup);
  disposables.push(coreGeo, coreMat, outerGeo, outerMat);

  // 11. Subtle teal navigation beacon LED on forward top corner
  const beaconGeo = new THREE.SphereGeometry(0.0055, 12, 12);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x7fd1bd });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(-0.028, 0.044, -0.032);
  group.add(beacon);
  disposables.push(beaconGeo, beaconMat);

  group.scale.setScalar(scale);

  return {
    group,
    plumeGroup,
    solarLeft,
    solarRight,
    beacon,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Builds the spent rocket upper-stage debris fragment as a 5-part composite mesh.
 */
export function createDebrisModel(maxAnisotropy: number): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const metalMap = createDebrisMetalTexture(maxAnisotropy);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: metalMap,
    metalness: 0.68,
    roughness: 0.58,
  });
  const charMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a24,
    metalness: 0.52,
    roughness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf2805c,
    metalness: 0.45,
    roughness: 0.48,
    emissive: 0x45150a,
    emissiveIntensity: 0.5,
  });
  disposables.push(metalMap, bodyMat, charMat, accentMat);

  // 1. Main scorched cylindrical upper-stage adapter fragment
  const shellGeo = new THREE.CylinderGeometry(0.028, 0.036, 0.072, 10, 1, false);
  const shell = new THREE.Mesh(shellGeo, bodyMat);
  group.add(shell);

  // 2. Torn flange ring
  const flangeGeo = new THREE.TorusGeometry(0.035, 0.005, 8, 12, Math.PI * 1.65);
  flangeGeo.rotateX(Math.PI / 2);
  const flange = new THREE.Mesh(flangeGeo, charMat);
  flange.position.y = -0.035;
  group.add(flange);

  // 3. Protruding bent propellant pipe
  const pipeGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.068, 8);
  const pipe = new THREE.Mesh(pipeGeo, accentMat);
  pipe.position.set(0.022, 0.02, 0.015);
  pipe.rotation.set(0.5, 0, -0.7);
  group.add(pipe);

  // 4. Jagged winglet bracket
  const finGeo = new THREE.BoxGeometry(0.038, 0.024, 0.005);
  const fin = new THREE.Mesh(finGeo, charMat);
  fin.position.set(-0.028, 0.012, -0.012);
  fin.rotation.set(0.25, 0.4, 0.35);
  group.add(fin);

  // 5. Thermal shard remnant
  const shardGeo = new THREE.OctahedronGeometry(0.018, 0);
  const shard = new THREE.Mesh(shardGeo, accentMat);
  shard.position.set(0.012, -0.028, -0.022);
  shard.scale.set(1.2, 0.5, 0.8);
  group.add(shard);

  disposables.push(shellGeo, flangeGeo, pipeGeo, finGeo, shardGeo);

  return {
    group,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface EarthAssembly {
  group: THREE.Group;
  earthMesh: THREE.Mesh;
  cloudMesh: THREE.Mesh;
  earthMaterial: THREE.ShaderMaterial;
  cloudMaterial: THREE.ShaderMaterial;
  markerPulse: THREE.Mesh;
  updateSunDirection: (dir: THREE.Vector3) => void;
  setTextures: (opts: {
    dayMap: THREE.Texture;
    nightMap: THREE.Texture;
    oceanMask: THREE.Texture;
    cloudMap: THREE.Texture;
  }) => void;
  dispose: () => void;
}

/**
 * Builds the realistic 3D Earth model using generated equirectangular NASA-style maps:
 * - Custom GLSL day/night shader blending sunlit Blue Marble, specular ocean glints,
 *   golden twilight scattering, and NASA Black Marble city lights on the night side.
 * - Independent drifting cloud sphere lit by the Sun.
 * - Outer Rayleigh Fresnel atmospheric scattering shell.
 * - Ground-track marker at Bangladesh / Meghna delta (90°E, 24°N).
 */
export function createEarthAssembly(initialSunDir: THREE.Vector3): EarthAssembly {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const fallbackDay = createFallbackEarthTexture();
  const blackTexData = new Uint8Array([0, 0, 0, 255]);
  const fallbackBlack = new THREE.DataTexture(blackTexData, 1, 1);
  fallbackBlack.needsUpdate = true;
  disposables.push(fallbackDay, fallbackBlack);

  const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 96, 64);
  const earthMaterial = new THREE.ShaderMaterial({
    uniforms: {
      dayMap: { value: fallbackDay },
      nightMap: { value: fallbackBlack },
      oceanMask: { value: fallbackBlack },
      sunDir: { value: initialSunDir.clone().normalize() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D dayMap;
      uniform sampler2D nightMap;
      uniform sampler2D oceanMask;
      uniform vec3 sunDir;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(sunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float ndotl = dot(N, L);
        // Smooth realistic twilight terminator band
        float dayFactor = smoothstep(-0.14, 0.22, ndotl);
        float nightFactor = 1.0 - smoothstep(-0.22, 0.08, ndotl);
        float twilightBand = exp(-pow((ndotl + 0.02) * 7.0, 2.0));

        vec3 dayCol = texture2D(dayMap, vUv).rgb;
        vec3 nightCol = texture2D(nightMap, vUv).rgb;
        float ocean = texture2D(oceanMask, vUv).r;

        // Sunlit diffuse + subtle ambient starlight/earthshine bounce on dark side
        float diffuse = max(ndotl, 0.0);
        vec3 litDay = dayCol * (0.12 + 1.08 * pow(diffuse, 0.85));

        // Specular sunlight glint strictly over oceans
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0) * ocean * dayFactor;
        vec3 specCol = vec3(1.0, 0.94, 0.82) * spec * 0.52;

        // Atmospheric blue limb scatter on the day edge
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 limbBlue = vec3(0.32, 0.62, 1.0) * fresnel * (0.28 + 0.72 * dayFactor) * 0.55;

        // Golden-amber twilight scattering strictly along the terminator
        vec3 twilightGlow = vec3(0.94, 0.52, 0.24) * twilightBand * (0.14 + 0.22 * fresnel);

        // Warm golden city lights visible across the dark hemisphere
        vec3 cityLights = nightCol * vec3(1.25, 0.92, 0.55) * nightFactor * 1.15;
        vec3 darkSideBase = dayCol * vec3(0.06, 0.08, 0.14) * (1.0 - dayFactor);

        vec3 color = mix(darkSideBase + cityLights, litDay + specCol, dayFactor) + limbBlue + twilightGlow;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  const earthMesh = new THREE.Mesh(earthGeo, earthMaterial);
  group.add(earthMesh);
  disposables.push(earthGeo, earthMaterial);

  // Drifting global clouds sphere
  const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.012, 64, 48);
  const cloudMaterial = new THREE.ShaderMaterial({
    uniforms: {
      cloudMap: { value: fallbackBlack },
      sunDir: { value: initialSunDir.clone().normalize() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D cloudMap;
      uniform vec3 sunDir;
      varying vec2 vUv;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        float ndotl = dot(N, normalize(sunDir));
        float c = texture2D(cloudMap, vUv).r;
        float alpha = smoothstep(0.08, 0.72, c) * 0.78;
        float light = smoothstep(-0.18, 0.35, ndotl);
        vec3 cloudCol = mix(vec3(0.08, 0.11, 0.18), vec3(0.98, 0.96, 0.93), light);
        gl_FragColor = vec4(cloudCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMaterial);
  group.add(cloudMesh);
  disposables.push(cloudGeo, cloudMaterial);

  // Outer Rayleigh Fresnel atmosphere shell (back-facing soft limb halo)
  const atmoGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.095, 64, 48);
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      sunDir: { value: initialSunDir.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 sunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotl = dot(N, normalize(sunDir));
        float dayWeight = smoothstep(-0.35, 0.55, ndotl);
        float limb = pow(clamp(0.62 - dot(N, V), 0.0, 1.0), 3.4);
        vec3 blueAtmo = vec3(0.28, 0.62, 1.0);
        vec3 warmLimb = vec3(0.96, 0.65, 0.34);
        float twilight = exp(-pow((ndotl + 0.04) * 5.0, 2.0));
        vec3 col = mix(blueAtmo, warmLimb, twilight * 0.45);
        float alpha = limb * (0.22 + 0.85 * dayWeight) * 0.85;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  group.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  // Subtle surface marker directly at Bangladesh / Meghna delta (90°E, 24°N)
  const anchorPos = new THREE.Vector3(...CONJUNCTION_POINT).multiplyScalar(EARTH_RADIUS * 1.005);
  const markerRingGeo = new THREE.RingGeometry(0.022, 0.032, 32);
  const markerRingMat = new THREE.MeshBasicMaterial({
    color: 0xe8b15a,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const markerRing = new THREE.Mesh(markerRingGeo, markerRingMat);
  markerRing.position.copy(anchorPos);
  markerRing.lookAt(0, 0, 0);
  earthMesh.add(markerRing);

  const markerPulseGeo = new THREE.RingGeometry(0.032, 0.038, 32);
  const markerPulseMat = new THREE.MeshBasicMaterial({
    color: 0x7fd1bd,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const markerPulse = new THREE.Mesh(markerPulseGeo, markerPulseMat);
  markerPulse.position.copy(anchorPos);
  markerPulse.lookAt(0, 0, 0);
  earthMesh.add(markerPulse);

  disposables.push(markerRingGeo, markerRingMat, markerPulseGeo, markerPulseMat);

  return {
    group,
    earthMesh,
    cloudMesh,
    earthMaterial,
    cloudMaterial,
    markerPulse,
    updateSunDirection: (dir: THREE.Vector3) => {
      earthMaterial.uniforms.sunDir.value.copy(dir).normalize();
      cloudMaterial.uniforms.sunDir.value.copy(dir).normalize();
      atmoMat.uniforms.sunDir.value.copy(dir).normalize();
    },
    setTextures: ({ dayMap, nightMap, oceanMask, cloudMap }) => {
      earthMaterial.uniforms.dayMap.value = dayMap;
      earthMaterial.uniforms.nightMap.value = nightMap;
      earthMaterial.uniforms.oceanMask.value = oceanMask;
      cloudMaterial.uniforms.cloudMap.value = cloudMap;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
