// Type declarations for the ported weapons module (weapons.js).
// The runtime class is plain JS; this file gives TypeScript the shape of the Gun base
// class so the TS weapon subclasses in projectileWeapons.ts can extend it with typed members.
import * as THREE from 'three';

export interface GunCtx {
  player: any;
  enemies: any;
  world: any;
  effects: any;
  input: any;
  audio: any;
  game: any;
  raycastPlayers?: (o: THREE.Vector3, d: THREE.Vector3, max: number) => any;
  hitPlayer?: (t: any, dmg: number, info: any) => void;
  breakHit?: (b: any, dmg: number, point: THREE.Vector3, dir: THREE.Vector3) => void;
  onShot?: (end: THREE.Vector3) => void;
  recordShots?: (fired: number, hit: number) => void;
}

export declare class ViewModel {
  ctx: GunCtx;
  root: THREE.Group;
  scale: number;
  basePos: THREE.Vector3;
  baseRot: THREE.Vector3;
  aimPos: THREE.Vector3;
  adsFov: number;
  isGun: boolean;
  recoil: any;
  recoilRot: any;
  swayPos: THREE.Vector3;
  swayRot: THREE.Vector3;
  aimAmt: number;
  sprintAmt: number;
  equipT: number;
  animate(dt: number, st: any): void;
  equip(): void;
  unequip(): void;
  setSight(x: number, y: number, z: number, dist: number): void;
}

export declare class Gun extends ViewModel {
  constructor(ctx: GunCtx, type: string);
  kind: string;
  mag: number;
  magSize: number;
  reserve: number;
  maxReserve: number;
  fireT: number;
  reloading: boolean;
  reloadT: number;
  spread: number;
  spreadCur: number;
  pellets: number;
  damage: number;
  headMul: number;
  falloff: [number, number, number] | null;
  interval: number;
  auto: boolean;
  sound: string;
  tracer: number;
  tracerInk: number;
  flashScale: number;
  modelKick: [number, number, number, number, number, number];
  camKick: [number, number];
  fovKick: number;
  moveSpread: number;
  adsSpread: number;
  scope: boolean;
  reloadType: string;
  reloadDur: number;
  sight: [number, number, number, number];
  mat: THREE.Material;
  dark: THREE.Material;
  red: THREE.Material;
  muzzle: THREE.Object3D;
  ejectPt: THREE.Object3D;
  flash: THREE.Group;
  handL: THREE.Object3D | null;
  handLPos: THREE.Vector3 | null;
  magMesh: THREE.Object3D | null;
  magY: number;
  shell: [number, number] | null;
  cylGroup: THREE.Group | null;
  foreEnd: THREE.Object3D | null;
  foreEndZ: number;
  boltH: THREE.Object3D | null;
  boltZ: number;
  pumpT: number;
  pumped: boolean;
  needPump: boolean;
  racked: boolean;
  ctx: GunCtx;
  build(): void;
  fire(st: any): void;
  fireRay(origin: THREE.Vector3, dir: THREE.Vector3): boolean;
  startReload(): void;
  _ejectShell(spread?: number): void;
  addAmmo(n: number): void;
  addBlood(n: number): void;
  update(dt: number, st: any): void;
}

export declare function bx(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, parent: THREE.Object3D): THREE.Mesh;
export declare function cyl(r: number, h: number, x: number, y: number, z: number, mat: THREE.Material, parent: THREE.Object3D, axis?: string, seg?: number): THREE.Mesh;
export declare function sph(r: number, x: number, y: number, z: number, mat: THREE.Material, parent: THREE.Object3D, seg?: number): THREE.Mesh;
export declare function star(n?: number, r1?: number, r2?: number): THREE.ShapeGeometry;
export declare function frame(w: number, h: number, t: number, d: number, x: number, y: number, z: number, mat: THREE.Material, parent: THREE.Object3D): THREE.Group;
export declare function hand(mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D, dir?: number[], len?: number): THREE.Mesh;
export declare function makeFlash(parent: THREE.Object3D, x: number, y: number, z: number, scale: number): THREE.Group;
