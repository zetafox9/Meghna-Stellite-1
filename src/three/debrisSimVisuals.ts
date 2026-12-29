import * as THREE from 'three';
import {
  DEBRIS_SIM_ITEMS,
  DebrisSimItem,
  SIM_EARTH_RADIUS,
  evaluateDebrisSnapshot,
  getDebrisPositionAt,
  getSimSatellitePos,
} from '../lib/debrisSimulation';
import { createDebrisModel } from './models';

function seededUnit(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates an organic, turbulent radial fire-puff canvas texture so atmospheric
 * reentry streaks and Earth surface detonations look like real billowing fire.
 */
function createFireCloudTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Hot white-yellow core glow
  const core = ctx.createRadialGradient(half, half, 2, half, half, half);
  core.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
  core.addColorStop(0.22, 'rgba(255, 224, 130, 0.92)');
  core.addColorStop(0.5, 'rgba(255, 118, 32, 0.56)');
  core.addColorStop(0.78, 'rgba(170, 32, 12, 0.22)');
  core.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Turbulent off-center flame lobes for organic billowing silhouette
  for (let i = 0; i < 16; i++) {
    const a = seededUnit(i * 4.7 + 1.1) * Math.PI * 2;
    const d = (0.08 + seededUnit(i * 9.3 + 2.4) * 0.24) * size;
    const x = half + Math.cos(a) * d;
    const y = half + Math.sin(a) * d;
    const r = (0.14 + seededUnit(i * 13.9 + 5.7) * 0.16) * size;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const bright = i % 3 === 0 ? '255, 232, 160' : '255, 132, 42';
    g.addColorStop(0, `rgba(${bright}, 0.42)`);
    g.addColorStop(0.55, 'rgba(235, 76, 20, 0.24)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface VacuumBurst {
  hitSec: number;
  flash: THREE.Sprite;
  flashMat: THREE.SpriteMaterial;
  halo: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  sparks: THREE.Points;
  sparkMat: THREE.PointsMaterial;
  sparkPos: Float32Array;
  sparkVel: Float32Array;
  origin: THREE.Vector3;
}

interface FirePuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  offset: THREE.Vector3;
  baseScale: number;
  delay: number;
  spin: number;
}

interface SurfaceExplosion {
  normal: THREE.Vector3;
  flash: THREE.Sprite;
  flashMat: THREE.SpriteMaterial;
  shockOuter: THREE.Mesh;
  shockOuterMat: THREE.MeshBasicMaterial;
  shockInner: THREE.Mesh;
  shockInnerMat: THREE.MeshBasicMaterial;
  firePuffs: FirePuff[];
  hotspot: THREE.Mesh;
  hotspotMat: THREE.MeshBasicMaterial;
  embers: THREE.Points;
  emberMat: THREE.PointsMaterial;
  emberPos: Float32Array;
  emberVel: Float32Array;
}

interface DebrisRuntime {
  item: DebrisSimItem;
  model: ReturnType<typeof createDebrisModel>;
  plasmaSprites: THREE.Sprite[];
  plasmaSpriteMats: THREE.SpriteMaterial[];
  bowGlow: THREE.Sprite;
  bowGlowMat: THREE.SpriteMaterial;
  impact: SurfaceExplosion;
  vacuumBurst: VacuumBurst | null;
}

export interface DebrisSimAssembly {
  group: THREE.Group;
  update: (simSec: number, reducedMotion: boolean, cameraPos?: THREE.Vector3) => void;
  dispose: () => void;
}

const _p = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _tangentA = new THREE.Vector3();
const _tangentB = new THREE.Vector3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _cWhite = new THREE.Color(0xfff9ea);
const _cYellow = new THREE.Color(0xffc95c);
const _cOrange = new THREE.Color(0xff6b26);
const _cCrimson = new THREE.Color(0x8e1f0e);
const _cAsh = new THREE.Color(0x3a140c);
const _cTmp = new THREE.Color();

const PLASMA_SPRITES = 16;
const FIRE_PUFFS = 5;
const EMBER_COUNT = 72;
const SHRAPNEL_COUNT = 84;

/**
 * Builds the dedicated 3D Debris Simulation visuals with ZERO orbit/guide lines:
 * - 7 incoming de-orbiting debris objects emerging from empty black space
 * - Turbulent fiery plasma ablation streaks during atmospheric entry (r < 1.13 R⊕)
 * - Vacuum hypervelocity satellite collision flash, ionization ring & zero-g shrapnel (no smoke)
 * - Multi-layered realistic Earth surface fire explosions, dual shockwaves & ballistic embers
 */
export function createDebrisSimAssembly(
  maxAnisotropy: number,
  glowTex: THREE.Texture
): DebrisSimAssembly {
  const group = new THREE.Group();
  group.name = 'debris-simulation-group';
  group.visible = false;

  const fireTex = createFireCloudTexture();
  const disposables: Array<{ dispose: () => void }> = [fireTex];
  const runtimes: DebrisRuntime[] = [];

  const shockGeo = new THREE.RingGeometry(0.76, 1.0, 48);
  const shockInnerGeo = new THREE.RingGeometry(0.62, 0.92, 48);
  const hotspotGeo = new THREE.CircleGeometry(0.044, 24);
  disposables.push(shockGeo, shockInnerGeo, hotspotGeo);

  DEBRIS_SIM_ITEMS.forEach((item, idx) => {
    const model = createDebrisModel(maxAnisotropy);
    model.group.scale.setScalar(0.86);
    group.add(model.group);

    // Bow-shock blazing plasma head during atmospheric entry
    const bowGlowMat = new THREE.SpriteMaterial({
      map: fireTex,
      color: 0xffebb0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bowGlow = new THREE.Sprite(bowGlowMat);
    bowGlow.visible = false;
    group.add(bowGlow);
    disposables.push(bowGlowMat);

    // Volumetric tapering fiery ablation trail sprites along atmospheric reentry
    const plasmaSprites: THREE.Sprite[] = [];
    const plasmaSpriteMats: THREE.SpriteMaterial[] = [];
    for (let s = 0; s < PLASMA_SPRITES; s++) {
      const spMat = new THREE.SpriteMaterial({
        map: fireTex,
        color: 0xff9b38,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        rotation: seededUnit(idx * 91 + s * 13.7) * Math.PI * 2,
      });
      const sp = new THREE.Sprite(spMat);
      sp.visible = false;
      group.add(sp);
      plasmaSprites.push(sp);
      plasmaSpriteMats.push(spMat);
      disposables.push(spMat);
    }

    // Earth surface fiery kinetic explosion anchored strictly at item.impactPos
    const normal = new THREE.Vector3(...item.impactPos).normalize();
    const surfacePos = normal.clone().multiplyScalar(SIM_EARTH_RADIUS + 0.005);
    _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

    // Local tangent basis for radial fire puffs & ember ejection
    const refAxis = Math.abs(normal.y) < 0.9 ? _up : new THREE.Vector3(1, 0, 0);
    _tangentA.crossVectors(refAxis, normal).normalize();
    _tangentB.crossVectors(normal, _tangentA).normalize();

    const flashMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfff9ea,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flash = new THREE.Sprite(flashMat);
    flash.position.copy(surfacePos);
    flash.visible = false;
    group.add(flash);
    disposables.push(flashMat);

    const shockOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffe4b8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockOuter = new THREE.Mesh(shockGeo, shockOuterMat);
    shockOuter.position.copy(normal).multiplyScalar(SIM_EARTH_RADIUS + 0.011);
    shockOuter.quaternion.copy(_q);
    shockOuter.visible = false;
    group.add(shockOuter);
    disposables.push(shockOuterMat);

    const shockInnerMat = new THREE.MeshBasicMaterial({
      color: 0xff7b28,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockInner = new THREE.Mesh(shockInnerGeo, shockInnerMat);
    shockInner.position.copy(normal).multiplyScalar(SIM_EARTH_RADIUS + 0.014);
    shockInner.quaternion.copy(_q);
    shockInner.visible = false;
    group.add(shockInner);
    disposables.push(shockInnerMat);

    // Multi-layered billowing turbulent fire puffs rising along the local vertical
    const firePuffs: FirePuff[] = [];
    for (let f = 0; f < FIRE_PUFFS; f++) {
      const puffMat = new THREE.SpriteMaterial({
        map: fireTex,
        color: 0xffb85c,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        rotation: seededUnit(idx * 53 + f * 17.3) * Math.PI * 2,
      });
      const puffSprite = new THREE.Sprite(puffMat);
      puffSprite.visible = false;
      group.add(puffSprite);
      disposables.push(puffMat);

      const az = (f / FIRE_PUFFS) * Math.PI * 2 + seededUnit(idx * 19 + f) * 0.6;
      const lateral = f === 0 ? 0 : 0.045 + seededUnit(idx * 29 + f * 3.1) * 0.04;
      const offset = new THREE.Vector3()
        .addScaledVector(_tangentA, Math.cos(az) * lateral)
        .addScaledVector(_tangentB, Math.sin(az) * lateral);

      firePuffs.push({
        sprite: puffSprite,
        mat: puffMat,
        offset,
        baseScale: f === 0 ? 0.56 : 0.34 + seededUnit(idx * 71 + f * 5.2) * 0.16,
        delay: f === 0 ? 0 : 0.06 + f * 0.055,
        spin: (f % 2 === 0 ? 1 : -1) * (0.45 + seededUnit(idx * 37 + f) * 0.4),
      });
    }

    const hotspotMat = new THREE.MeshBasicMaterial({
      color: 0xff611c,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hotspot = new THREE.Mesh(hotspotGeo, hotspotMat);
    hotspot.position.copy(normal).multiplyScalar(SIM_EARTH_RADIUS + 0.008);
    hotspot.quaternion.copy(_q);
    hotspot.visible = false;
    group.add(hotspot);
    disposables.push(hotspotMat);

    // Dense spray of ballistic fiery embers & incandescent ejecta arcing under gravity
    const emberPos = new Float32Array(EMBER_COUNT * 3);
    const emberVel = new Float32Array(EMBER_COUNT * 3);
    for (let i = 0; i < EMBER_COUNT; i++) {
      const seed = idx * 1000 + i * 7.3;
      const az = seededUnit(seed + 1) * Math.PI * 2;
      const elev = 0.24 + seededUnit(seed + 2) * 1.18;
      const speed = 0.16 + seededUnit(seed + 3) * 0.34;
      const radial = Math.cos(elev) * speed;
      const vertical = Math.sin(elev) * speed;
      _v.set(0, 0, 0)
        .addScaledVector(normal, vertical)
        .addScaledVector(_tangentA, Math.cos(az) * radial)
        .addScaledVector(_tangentB, Math.sin(az) * radial);
      emberVel[i * 3] = _v.x;
      emberVel[i * 3 + 1] = _v.y;
      emberVel[i * 3 + 2] = _v.z;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      map: fireTex,
      color: 0xffb354,
      size: 0.088,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const embers = new THREE.Points(emberGeo, emberMat);
    embers.frustumCulled = false;
    embers.visible = false;
    group.add(embers);
    disposables.push(emberGeo, emberMat);

    // Vacuum hypervelocity collision burst for debris hitting Meghna-Sat 1
    let vacuumBurst: VacuumBurst | null = null;
    if (item.hitsSatellite && item.satHitSec !== null) {
      const originArr = getSimSatellitePos(item.satHitSec);
      const origin = new THREE.Vector3(...originArr);

      const vFlashMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xf4fbff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const vFlash = new THREE.Sprite(vFlashMat);
      vFlash.position.copy(origin);
      vFlash.visible = false;
      group.add(vFlash);
      disposables.push(vFlashMat);

      const vHaloMat = new THREE.MeshBasicMaterial({
        color: 0x8ad8ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const vHalo = new THREE.Mesh(shockGeo, vHaloMat);
      vHalo.position.copy(origin);
      vHalo.visible = false;
      group.add(vHalo);
      disposables.push(vHaloMat);

      // Zero-gravity isotropic shrapnel cloud dispersing straight outward (no smoke)
      const sparkPos = new Float32Array(SHRAPNEL_COUNT * 3);
      const sparkVel = new Float32Array(SHRAPNEL_COUNT * 3);
      for (let i = 0; i < SHRAPNEL_COUNT; i++) {
        const seed = idx * 3000 + i * 11.9;
        const theta = seededUnit(seed + 1) * Math.PI * 2;
        const cosPhi = seededUnit(seed + 2) * 2 - 1;
        const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
        const spd = 0.18 + seededUnit(seed + 3) * 0.48;
        sparkVel[i * 3] = sinPhi * Math.cos(theta) * spd;
        sparkVel[i * 3 + 1] = cosPhi * spd;
        sparkVel[i * 3 + 2] = sinPhi * Math.sin(theta) * spd;
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      const sparkMat = new THREE.PointsMaterial({
        map: fireTex,
        color: 0xe6f6ff,
        size: 0.074,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sparks = new THREE.Points(sparkGeo, sparkMat);
      sparks.frustumCulled = false;
      sparks.visible = false;
      group.add(sparks);
      disposables.push(sparkGeo, sparkMat);

      vacuumBurst = {
        hitSec: item.satHitSec,
        flash: vFlash,
        flashMat: vFlashMat,
        halo: vHalo,
        haloMat: vHaloMat,
        sparks,
        sparkMat,
        sparkPos,
        sparkVel,
        origin,
      };
    }

    runtimes.push({
      item,
      model,
      plasmaSprites,
      plasmaSpriteMats,
      bowGlow,
      bowGlowMat,
      impact: {
        normal,
        flash,
        flashMat,
        shockOuter,
        shockOuterMat,
        shockInner,
        shockInnerMat,
        firePuffs,
        hotspot,
        hotspotMat,
        embers,
        emberMat,
        emberPos,
        emberVel,
      },
      vacuumBurst,
    });
  });

  const update = (simSec: number, reducedMotion: boolean, cameraPos?: THREE.Vector3) => {
    for (let idx = 0; idx < runtimes.length; idx++) {
      const rt = runtimes[idx];
      const snap = evaluateDebrisSnapshot(rt.item, simSec);

      // 1. Debris body visibility & realistic tumbling
      const showDebris = snap.phase !== 'impacted';
      rt.model.group.visible = showDebris;
      if (showDebris) {
        rt.model.group.position.set(snap.pos[0], snap.pos[1], snap.pos[2]);
        if (!reducedMotion) {
          rt.model.group.rotation.set(
            simSec * (1.2 + idx * 0.14),
            simSec * (1.6 - idx * 0.08),
            simSec * 0.75
          );
        }
      }

      // 2. Atmospheric entry blazing fiery ablation streak
      if (snap.inAtmosphere) {
        const entrySpan = Math.max(0.15, rt.item.impactSec - snap.entrySec);
        const entryDepth = Math.min(1, Math.max(0, (simSec - snap.entrySec) / entrySpan));
        const trailDur = Math.min(simSec - snap.entrySec + 0.08, 0.85);

        rt.bowGlow.visible = true;
        rt.bowGlow.position.set(snap.pos[0], snap.pos[1], snap.pos[2]);
        rt.bowGlow.scale.setScalar(0.24 + entryDepth * 0.28);
        rt.bowGlowMat.opacity = 0.84 + entryDepth * 0.16;

        for (let s = 0; s < PLASMA_SPRITES; s++) {
          const frac = (s + 0.4) / PLASMA_SPRITES;
          const sampleT = Math.max(snap.entrySec * 0.96, simSec - frac * trailDur);
          const tp = getDebrisPositionAt(rt.item, sampleT);
          const sp = rt.plasmaSprites[s];
          const sm = rt.plasmaSpriteMats[s];
          sp.visible = true;
          sp.position.set(tp[0], tp[1], tp[2]);
          const sc = (0.19 - frac * 0.11) * (0.72 + entryDepth * 0.56);
          sp.scale.setScalar(Math.max(0.045, sc));
          if (!reducedMotion) {
            sm.rotation += 0.02 * (s % 2 === 0 ? 1 : -1);
          }
          if (frac < 0.2) {
            _cTmp.copy(_cWhite).lerp(_cYellow, frac / 0.2);
          } else if (frac < 0.55) {
            _cTmp.copy(_cYellow).lerp(_cOrange, (frac - 0.2) / 0.35);
          } else {
            _cTmp.copy(_cOrange).lerp(_cCrimson, (frac - 0.55) / 0.45);
          }
          sm.color.copy(_cTmp);
          sm.opacity = Math.pow(1 - frac, 1.3) * (0.48 + entryDepth * 0.46);
        }
      } else {
        rt.bowGlow.visible = false;
        for (let s = 0; s < PLASMA_SPRITES; s++) {
          rt.plasmaSprites[s].visible = false;
        }
      }

      // 3. Vacuum hypervelocity collision burst on Meghna-Sat 1 (flash + ionization ring + zero-g shrapnel, NO smoke)
      if (rt.vacuumBurst) {
        const vb = rt.vacuumBurst;
        const age = simSec - vb.hitSec;
        if (age >= 0 && age < 2.4) {
          if (age < 0.44) {
            const k = age / 0.44;
            vb.flash.visible = true;
            vb.flash.scale.setScalar(0.24 + k * 0.62);
            vb.flashMat.opacity = Math.pow(1 - k, 1.9);
          } else {
            vb.flash.visible = false;
          }

          if (age < 0.68) {
            const k = age / 0.68;
            vb.halo.visible = true;
            if (cameraPos) {
              vb.halo.lookAt(cameraPos);
            } else {
              vb.halo.lookAt(0, 0, 8);
            }
            vb.halo.scale.setScalar(0.06 + Math.pow(k, 0.72) * 0.38);
            vb.haloMat.opacity = (1 - k) * 0.72;
          } else {
            vb.halo.visible = false;
          }

          const sk = age / 2.35;
          const sAttr = vb.sparks.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < SHRAPNEL_COUNT; i++) {
            sAttr.setXYZ(
              i,
              vb.origin.x + vb.sparkVel[i * 3] * age,
              vb.origin.y + vb.sparkVel[i * 3 + 1] * age,
              vb.origin.z + vb.sparkVel[i * 3 + 2] * age
            );
          }
          sAttr.needsUpdate = true;
          vb.sparks.visible = true;
          _cTmp.setHex(0xedf8ff).lerp(_cOrange, Math.min(1, sk * 1.45));
          vb.sparkMat.color.copy(_cTmp);
          vb.sparkMat.opacity = Math.max(0, Math.pow(1 - sk, 1.4));
        } else {
          vb.flash.visible = false;
          vb.halo.visible = false;
          vb.sparks.visible = false;
        }
      }

      // 4. Realistic Earth surface fiery kinetic impact explosion
      const imp = rt.impact;
      if (snap.phase === 'impacted' && snap.impactAge >= 0) {
        const age = snap.impactAge;

        // Intense white-hot kinetic flash
        if (age < 0.95) {
          const k = age / 0.95;
          imp.flash.visible = true;
          imp.flash.scale.setScalar(0.3 + k * 0.85);
          imp.flashMat.opacity = Math.pow(1 - k, 1.85);
        } else {
          imp.flash.visible = false;
        }

        // Expanding outer atmospheric shockwave ring
        if (age < 2.3) {
          const k = age / 2.3;
          imp.shockOuter.visible = true;
          imp.shockOuter.scale.setScalar(0.04 + Math.pow(k, 0.72) * 0.48);
          imp.shockOuterMat.opacity = (1 - k) * 0.86;
        } else {
          imp.shockOuter.visible = false;
        }

        // Delayed inner thermal shock ring
        if (age > 0.14 && age < 2.0) {
          const k = (age - 0.14) / 1.86;
          imp.shockInner.visible = true;
          imp.shockInner.scale.setScalar(0.03 + Math.pow(k, 0.74) * 0.34);
          imp.shockInnerMat.opacity = (1 - k) * 0.78;
        } else {
          imp.shockInner.visible = false;
        }

        // Multi-layered turbulent billowing fireball puffs
        for (let f = 0; f < imp.firePuffs.length; f++) {
          const puff = imp.firePuffs[f];
          const pAge = age - puff.delay;
          if (pAge >= 0 && pAge < 3.0) {
            const k = pAge / 3.0;
            const rise = Math.pow(k, 0.62) * (f === 0 ? 0.19 : 0.15 + f * 0.018);
            _p.copy(imp.normal)
              .multiplyScalar(SIM_EARTH_RADIUS + rise)
              .addScaledVector(puff.offset, 0.6 + k * 1.4);
            puff.sprite.visible = true;
            puff.sprite.position.copy(_p);
            const sc = puff.baseScale * (0.28 + Math.pow(k, 0.56) * 0.96);
            puff.sprite.scale.setScalar(sc);
            if (!reducedMotion) {
              puff.mat.rotation = puff.spin * pAge + f * 1.1;
            }
            if (k < 0.18) {
              puff.mat.color.copy(_cWhite).lerp(_cYellow, k / 0.18);
            } else if (k < 0.48) {
              puff.mat.color.copy(_cYellow).lerp(_cOrange, (k - 0.18) / 0.3);
            } else if (k < 0.76) {
              puff.mat.color.copy(_cOrange).lerp(_cCrimson, (k - 0.48) / 0.28);
            } else {
              puff.mat.color.copy(_cCrimson).lerp(_cAsh, (k - 0.76) / 0.24);
            }
            puff.mat.opacity = Math.pow(1 - k, 1.25) * (f === 0 ? 0.95 : 0.78);
          } else {
            puff.sprite.visible = false;
          }
        }

        // Glowing molten crater hotspot persisting on the impact point
        imp.hotspot.visible = true;
        imp.hotspotMat.opacity = Math.max(0.28, 0.95 - age * 0.12);

        // Dense ballistic fiery embers radiating outward under Earth surface gravity
        if (age < 3.6) {
          const ek = age / 3.6;
          const eAttr = imp.embers.geometry.attributes.position as THREE.BufferAttribute;
          const grav = 0.11;
          for (let i = 0; i < EMBER_COUNT; i++) {
            const bx = imp.normal.x * SIM_EARTH_RADIUS + imp.emberVel[i * 3] * age - 0.5 * grav * imp.normal.x * age * age;
            const by = imp.normal.y * SIM_EARTH_RADIUS + imp.emberVel[i * 3 + 1] * age - 0.5 * grav * imp.normal.y * age * age;
            const bz = imp.normal.z * SIM_EARTH_RADIUS + imp.emberVel[i * 3 + 2] * age - 0.5 * grav * imp.normal.z * age * age;
            const r = Math.hypot(bx, by, bz) || 1;
            if (r < SIM_EARTH_RADIUS + 0.006) {
              const s = (SIM_EARTH_RADIUS + 0.006) / r;
              eAttr.setXYZ(i, bx * s, by * s, bz * s);
            } else {
              eAttr.setXYZ(i, bx, by, bz);
            }
          }
          eAttr.needsUpdate = true;
          imp.embers.visible = true;
          imp.emberMat.opacity = Math.pow(1 - ek, 1.3) * 0.98;
        } else {
          imp.embers.visible = false;
        }
      } else {
        imp.flash.visible = false;
        imp.shockOuter.visible = false;
        imp.shockInner.visible = false;
        for (let f = 0; f < imp.firePuffs.length; f++) {
          imp.firePuffs[f].sprite.visible = false;
        }
        imp.hotspot.visible = false;
        imp.embers.visible = false;
      }
    }
  };

  return {
    group,
    update,
    dispose: () => {
      for (const rt of runtimes) rt.model.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
