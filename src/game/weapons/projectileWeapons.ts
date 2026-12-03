// Doodle District: Ultimate — the five weapons added on top of the original roster.
// SMG, rocket launcher, grenade launcher, energy weapon and crossbow. The first, fourth and
// fifth fire hitscan through the shared Gun.fireRay; the two launchers spawn arcing/straight
// blast projectiles through the enemy projectile system, which handles detonation, blast damage
// to enemies, breakables and player knockback.
import * as THREE from 'three';
import { Gun, bx, cyl, sph, hand, makeFlash } from './weapons.js';
import { INK } from '../../render.js';
import { rand, TAU } from '../../util.js';

const _v = new THREE.Vector3();

// The slice of the game context these weapons touch.
export interface WeaponCtx {
  player: { eye: THREE.Vector3; aimDir(spread?: number): THREE.Vector3; recoil(p: number, y: number): void; kickFov(v: number): void; center: THREE.Vector3 };
  enemies: { projectiles: { fire(pos: THREE.Vector3, dir: THREE.Vector3, speed: number, dmg: number, owner: unknown, ink: number, thick: number, blast: number, id: null, radius: number, fromPlayer: boolean): { noGrav?: boolean } } };
  effects: { strokeBurst(pos: THREE.Vector3, ink: number, n: number, scale: number, o?: Record<string, number>): void; smoke(pos: THREE.Vector3, dir: THREE.Vector3, n: number): void; tracer(a: THREE.Vector3, b: THREE.Vector3, ink: number, thick: number, life: number): void; shakeAmt: number };
  input: { rumble(strong: number, weak: number, ms: number): void };
  onProjectileFire?: (kind: string, pos: number[], dir: number[], params: Record<string, number>) => void;
}

// ---------------- SMG ----------------
// A compact doodle SMG: boxy receiver, folded stock, forward grip. Full-auto hitscan with a
// lively spread that recovers quickly when you stop moving.
export class SMG extends Gun {
  constructor(ctx: WeaponCtx) { super(ctx as never, 'smg'); }
  build() {
    const g = this.root, mat = this.mat, dark = this.dark;
    bx(0.075, 0.1, 0.34, 0, 0, 0, mat, g);
    bx(0.06, 0.08, 0.22, 0, 0, -0.3, mat, g);
    cyl(0.017, 0.4, 0, 0.01, -0.52, dark, g);
    this.magMesh = bx(0.05, 0.18, 0.1, 0, -0.14, -0.04, mat, g); this.magMesh.rotation.x = 0.2; this.magY = -0.14;
    const grip = bx(0.045, 0.12, 0.055, 0, -0.1, 0.1, mat, g); grip.rotation.x = 0.4;
    const stock = bx(0.05, 0.09, 0.22, 0, -0.03, 0.3, mat, g); stock.rotation.x = 0.25;
    bx(0.05, 0.05, 0.1, 0, 0.05, 0.02, dark, g);
    sph(0.0012, 0, 0.075, -0.02, this.red, g, 5);
    hand(mat, 0.02, -0.12, 0.14, g, [0.5, -0.6, 1]);
    this.handL = hand(mat, -0.04, -0.06, -0.34, g, [-0.35, -0.9, 0.9]); this.handLPos = this.handL.position.clone();
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.01, -0.62); g.add(this.muzzle);
    this.ejectPt = new THREE.Object3D(); this.ejectPt.position.set(0.05, 0.02, 0.0); g.add(this.ejectPt);
    this.flash = makeFlash(g, 0, 0.01, -0.62, 0.85);
  }
}

// ---------------- Crossbow ----------------
// A hand-drawn crossbow: a bow body with a horizontal limb pair and a bolt loaded on the rail.
// Bolt fires hitscan with a heavy headshot multiplier — a precise headshot erases a grunt.
export class Crossbow extends Gun {
  constructor(ctx: WeaponCtx) { super(ctx as never, 'crossbow'); }
  build() {
    const g = this.root, mat = this.mat, dark = this.dark;
    bx(0.05, 0.07, 0.5, 0, 0, 0.05, mat, g);                       // bow body / rail
    const limb = (sx: number) => {
      const l = bx(0.022, 0.03, 0.5, sx * 0.22, 0, -0.06, mat, g);
      l.rotation.z = sx * 0.5; l.rotation.x = -0.15;
      const tip = bx(0.02, 0.026, 0.05, sx * 0.4, 0, -0.3, dark, g); tip.rotation.z = sx * 0.5;
    };
    limb(-1); limb(1);
    cyl(0.006, 0.4, 0, 0, -0.12, dark, g);                          // bowstring
    bx(0.03, 0.03, 0.34, 0, 0.01, -0.14, dark, g);                  // bolt on the rail
    sph(0.01, 0, 0.01, -0.32, this.red, g, 5);                      // bolt tip
    const stock = bx(0.05, 0.09, 0.3, 0, -0.02, 0.24, mat, g); stock.rotation.x = 0.12;
    const grip = bx(0.042, 0.11, 0.05, 0, -0.09, 0.1, mat, g); grip.rotation.x = 0.35;
    // a small red dot sight
    bx(0.02, 0.02, 0.02, 0, 0.075, -0.02, dark, g);
    sph(0.0012, 0, 0.078, -0.02, this.red, g, 5);
    hand(mat, 0.02, -0.1, 0.15, g, [0.5, -0.6, 1]);
    this.handL = hand(mat, -0.03, -0.05, -0.2, g, [-0.35, -0.9, 0.9]); this.handLPos = this.handL.position.clone();
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.01, -0.56); g.add(this.muzzle);
    this.ejectPt = new THREE.Object3D(); this.ejectPt.position.set(0, 0.02, 0.0); g.add(this.ejectPt);
    this.flash = makeFlash(g, 0, 0.01, -0.56, 0.9);
  }
}

// ---------------- Energy weapon ----------------
// A doodle ray-gun: a glowing barrel with a crystal node. Fires a green pulse bolt (hitscan)
// with a tight spread and a steady rate. The green tracer is the signature look.
export class EnergyWeapon extends Gun {
  constructor(ctx: WeaponCtx) { super(ctx as never, 'energy'); }
  build() {
    const g = this.root, mat = this.mat, dark = this.dark;
    bx(0.07, 0.1, 0.4, 0, 0, 0.03, mat, g);
    cyl(0.03, 0.22, 0, 0.02, -0.34, dark, g);                       // glowing barrel
    sph(0.035, 0, 0.02, -0.47, this.red, g, 8);                      // crystal muzzle node
    const node = bx(0.05, 0.05, 0.05, 0, 0.02, -0.47, this.red, g); node.scale.setScalar(1);
    this.magMesh = bx(0.05, 0.14, 0.1, 0, -0.13, -0.02, mat, g); this.magMesh.rotation.x = 0.2; this.magY = -0.13;
    const grip = bx(0.045, 0.12, 0.055, 0, -0.1, 0.12, mat, g); grip.rotation.x = 0.4;
    bx(0.04, 0.04, 0.14, 0, 0.06, 0.06, dark, g);
    sph(0.0012, 0, 0.075, -0.02, this.red, g, 5);
    hand(mat, 0.02, -0.12, 0.16, g, [0.5, -0.6, 1]);
    this.handL = hand(mat, -0.04, -0.06, -0.32, g, [-0.35, -0.9, 0.9]); this.handLPos = this.handL.position.clone();
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.02, -0.56); g.add(this.muzzle);
    this.ejectPt = new THREE.Object3D(); this.ejectPt.position.set(0.05, 0.02, 0.0); g.add(this.ejectPt);
    this.flash = makeFlash(g, 0, 0.02, -0.56, 1.4);
  }
}

// Shared launcher fire: muzzle effects, recoil, sound, then spawn the blast projectile.
function launcherFire(self: Gun & { ctx: WeaponCtx }, st: unknown) {
  const ctx = self.ctx as WeaponCtx;
  const P = ctx.player;
  self.fireT = self.interval;
  self.mag--;
  const spreadNow = (self as unknown as { spreadCur: number }).spreadCur;
  const spreadKick = (self as unknown as { spreadKick: number }).spreadKick;
  const spreadMax = (self as unknown as { spreadMax: number }).spreadMax;
  (self as unknown as { spreadCur: number }).spreadCur = Math.min(spreadNow + spreadKick, spreadMax);
  const dir = P.aimDir(spreadNow);
  // muzzle + launch effects
  const flashT = (self as unknown as { flashT: number; flash: THREE.Object3D; flashScale: number });
  flashT.flash.visible = true; flashT.flashT = 0.07;
  flashT.flash.rotation.z = rand(0, TAU);
  flashT.flash.scale.setScalar(flashT.flashScale * rand(0.8, 1.4));
  self.muzzle.getWorldPosition(_v);
  ctx.effects.strokeBurst(_v, INK.ORANGE, 16, 9, { life: 0.1, size: 0.04, gravity: 0, drag: 6 });
  ctx.effects.smoke(_v, dir, 7);
  ctx.effects.tracer(_v, _v.clone().addScaledVector(dir, 40), INK.ORANGE, 0.05, 0.09);
  const k = (self as unknown as { modelKick: number[] }).modelKick;
  (self as unknown as { recoil: { kick(x: number, y: number, z: number): void } }).recoil.kick(rand(-k[0], k[0]), rand(k[1] * 0.4, k[1]), k[2]);
  (self as unknown as { recoilRot: { kick(x: number, y: number, z: number): void } }).recoilRot.kick(k[3], rand(-k[4], k[4]), rand(-k[5], k[5]));
  const camKick = (self as unknown as { camKick: number[] }).camKick;
  P.recoil(camKick[0] * ((st as { aim?: boolean })?.aim ? 0.7 : 1) + rand(0, camKick[0] * 0.3), rand(-camKick[1], camKick[1]));
  P.kickFov((self as unknown as { fovKick: number }).fovKick);
  const audio = (self as unknown as { ctx: { audio?: { [k: string]: (pos?: THREE.Vector3) => void } } }).ctx.audio;
  if (audio) (audio[(self as unknown as { sound: string }).sound] as (pos?: THREE.Vector3) => void)?.();
  ctx.input.rumble(0.35 + (self as unknown as { fovKick: number }).fovKick * 0.08, 0.6, 60 + (self as unknown as { fovKick: number }).fovKick * 12);
  ctx.effects.shakeAmt += 0.05 + (self as unknown as { fovKick: number }).fovKick * 0.03;
  const proj = (self as unknown as { projectile: { speed: number; blast: number; radius: number; ink: number; thick: number; arc?: boolean } }).projectile;
  const launched = ctx.enemies.projectiles.fire(_v.clone(), dir, proj.speed, self.damage, P, proj.ink, proj.thick, 1, null, proj.radius, true);
  launched.noGrav = !proj.arc; // rockets fly straight, grenades arc
  if (ctx.onProjectileFire) ctx.onProjectileFire(self.kind, _v.toArray(), dir.toArray(), { speed: proj.speed, dmg: self.damage, ink: proj.ink, thick: proj.thick, blast: 1, radius: proj.radius, arc: proj.arc ? 1 : 0 });
  if (self.mag === 0 && (self as unknown as { reloadType: string }).reloadType === 'mag') {
    setTimeout(() => { if ((self as unknown as { mag: number }).mag === 0 && !(self as unknown as { reloading: boolean }).reloading) self.startReload(); }, 250);
  }
}

// ---------------- Rocket launcher ----------------
// A shoulder-fired doodle rocket tube. Each shot is a straight-flying orange rocket that
// detonates on impact with a big blast radius — devastating against clusters and heavies.
export class RocketLauncher extends Gun {
  constructor(ctx: WeaponCtx) { super(ctx as never, 'rocket'); }
  build() {
    const g = this.root, mat = this.mat, dark = this.dark;
    bx(0.12, 0.14, 0.5, 0, 0, 0.02, mat, g);
    cyl(0.075, 0.56, 0, 0.02, -0.36, dark, g, 'z', 12);              // launch tube
    cyl(0.085, 0.08, 0, 0.02, -0.66, dark, g, 'z', 12);              // muzzle ring
    bx(0.09, 0.1, 0.14, 0, -0.02, 0.2, mat, g);                      // breech / receiver
    const stock = bx(0.07, 0.13, 0.3, 0, -0.06, 0.34, mat, g); stock.rotation.x = 0.1;
    const grip = bx(0.05, 0.13, 0.06, 0, -0.13, 0.18, mat, g); grip.rotation.x = 0.35;
    bx(0.05, 0.05, 0.12, 0, 0.07, 0.02, dark, g);
    sph(0.0012, 0, 0.075, -0.02, this.red, g, 5);
    hand(mat, 0.02, -0.13, 0.22, g, [0.5, -0.6, 1]);
    this.handL = hand(mat, -0.05, -0.07, -0.2, g, [-0.35, -0.9, 0.9]); this.handLPos = this.handL.position.clone();
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.02, -0.66); g.add(this.muzzle);
    this.ejectPt = new THREE.Object3D(); this.ejectPt.position.set(0.06, 0.03, 0.0); g.add(this.ejectPt);
    this.flash = makeFlash(g, 0, 0.02, -0.66, 2.2);
  }
  fire(st: unknown) { launcherFire(this as never, st); }
}

// ---------------- Grenade launcher ----------------
// A break-action doodle grenade launcher. Rounds fly in a visible arc and burst into a
// wide green blast — excellent for flushing enemies out of cover.
export class GrenadeLauncher extends Gun {
  constructor(ctx: WeaponCtx) { super(ctx as never, 'gl'); }
  build() {
    const g = this.root, mat = this.mat, dark = this.dark;
    bx(0.1, 0.12, 0.44, 0, 0, 0.03, mat, g);
    cyl(0.06, 0.5, 0, 0.02, -0.32, dark, g, 'z', 10);                // barrel
    cyl(0.068, 0.07, 0, 0.02, -0.6, dark, g, 'z', 10);               // muzzle ring
    const hinge = bx(0.08, 0.07, 0.12, 0, 0.05, 0.1, dark, g);
    const stock = bx(0.07, 0.13, 0.32, 0, -0.05, 0.36, mat, g); stock.rotation.x = 0.12;
    const grip = bx(0.05, 0.13, 0.06, 0, -0.12, 0.18, mat, g); grip.rotation.x = 0.35;
    bx(0.05, 0.05, 0.1, 0, 0.075, -0.02, dark, g);
    sph(0.0012, 0, 0.08, -0.02, this.red, g, 5);
    hand(mat, 0.02, -0.13, 0.23, g, [0.5, -0.6, 1]);
    this.handL = hand(mat, -0.05, -0.07, -0.22, g, [-0.35, -0.9, 0.9]); this.handLPos = this.handL.position.clone();
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.02, -0.6); g.add(this.muzzle);
    this.ejectPt = new THREE.Object3D(); this.ejectPt.position.set(0.06, 0.03, 0.0); g.add(this.ejectPt);
    this.flash = makeFlash(g, 0, 0.02, -0.6, 1.8);
  }
  fire(st: unknown) { launcherFire(this as never, st); }
}

// ---------------- Revolver (pistol) ----------------
// A snub-nosed doodle revolver with a swing-out cylinder. Hitscan, single action, heavy bullet —
// a headshot erases most enemies. The cylinder reload is animated by the shared Gun reload logic.
export class Revolver extends Gun {
  constructor(ctx: WeaponCtx) { super(ctx as never, 'revolver'); }
  build() {
    const g = this.root, mat = this.mat, dark = this.dark;
    bx(0.045, 0.09, 0.2, 0, 0, 0, mat, g);
    cyl(0.02, 0.3, 0, 0.035, -0.24, dark, g);
    bx(0.03, 0.03, 0.26, 0, 0.005, -0.22, mat, g);
    this.cylGroup = new THREE.Group(); this.cylGroup.position.set(0, 0, -0.02); g.add(this.cylGroup);
    const c = cyl(0.05, 0.11, 0, 0, 0, mat, this.cylGroup, 'z', 6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; cyl(0.012, 0.115, Math.cos(a) * 0.032, Math.sin(a) * 0.032, 0, dark, this.cylGroup, 'z', 5); }
    const grip = bx(0.045, 0.14, 0.055, 0, -0.1, 0.07, dark, g); grip.rotation.x = 0.4;
    bx(0.02, 0.045, 0.035, 0, 0.05, 0.1, mat, g).rotation.x = -0.4;
    bx(0.01, 0.03, 0.02, 0, 0.075, -0.34, this.red, g);
    bx(0.012, 0.025, 0.015, -0.014, 0.06, 0.08, mat, g);
    bx(0.012, 0.025, 0.015, 0.014, 0.06, 0.08, mat, g);
    hand(mat, 0, -0.13, 0.08, g, [0.45, -0.55, 1]);
    this.handL = hand(mat, -0.05, -0.17, 0.02, g, [-0.4, -0.7, 1]); this.handLPos = this.handL.position.clone();
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.035, -0.4); g.add(this.muzzle);
    this.ejectPt = new THREE.Object3D(); this.ejectPt.position.set(-0.05, 0.02, 0); g.add(this.ejectPt);
    this.flash = makeFlash(g, 0, 0.035, -0.4, 1.35);
  }
}

export const NEW_WEAPONS = { smg: SMG, rocket: RocketLauncher, gl: GrenadeLauncher, energy: EnergyWeapon, crossbow: Crossbow, revolver: Revolver };
