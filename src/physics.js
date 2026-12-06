// Axis-aligned box world: static colliders, spatial hash, swept body movement with step-up, raycasts.
import * as THREE from 'three';

const EPS = 1e-4;
const AX = ['x', 'y', 'z'];
const _min = new THREE.Vector3(), _max = new THREE.Vector3(), _out = [];

export class World {
  constructor(cell = 8) {
    this.boxes = []; this.cell = cell; this.grid = new Map(); this._qid = 0;
    this.bounds = { min: new THREE.Vector3(-60, -20, -60), max: new THREE.Vector3(60, 80, 60) };
    // union AABB of every box: the ray walk clips to this before stepping through cells
    this.bmin = { x: Infinity, y: Infinity, z: Infinity };
    this.bmax = { x: -Infinity, y: -Infinity, z: -Infinity };
  }
  // wipe the world so a different map can be built into the same instance
  clear() {
    this.boxes.length = 0; this.grid.clear(); this._qid = 0;
    this.bmin = { x: Infinity, y: Infinity, z: Infinity };
    this.bmax = { x: -Infinity, y: -Infinity, z: -Infinity };
  }
  addBox(min, max, data = {}) {
    // a NaN collider is invisible to physics but still produces ghost raycast hits —
    // reject it loudly instead (a caller passed a bad argument, as slab() once did)
    if (!Number.isFinite(min.x) || !Number.isFinite(min.y) || !Number.isFinite(min.z) ||
        !Number.isFinite(max.x) || !Number.isFinite(max.y) || !Number.isFinite(max.z)) {
      console.warn('physics: rejected non-finite collider', min, max, data);
      return null;
    }
    const b = { min: { x: min.x, y: min.y, z: min.z }, max: { x: max.x, y: max.y, z: max.z }, data, id: this.boxes.length, _q: -1 };
    this.boxes.push(b);
    if (b.min.x < this.bmin.x) this.bmin.x = b.min.x;
    if (b.min.y < this.bmin.y) this.bmin.y = b.min.y;
    if (b.min.z < this.bmin.z) this.bmin.z = b.min.z;
    if (b.max.x > this.bmax.x) this.bmax.x = b.max.x;
    if (b.max.y > this.bmax.y) this.bmax.y = b.max.y;
    if (b.max.z > this.bmax.z) this.bmax.z = b.max.z;
    return b;
  }
  finalize() { this.grid.clear(); for (const b of this.boxes) this._insert(b); }
  removeBox(b) { const i = this.boxes.indexOf(b); if (i < 0) return; this.boxes.splice(i, 1); this.finalize(); }
  _key(ix, iz) { return (ix + 4096) * 8192 + (iz + 4096); }
  _insert(b) {
    const c = this.cell;
    const x0 = Math.floor(b.min.x / c), x1 = Math.floor(b.max.x / c), z0 = Math.floor(b.min.z / c), z1 = Math.floor(b.max.z / c);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const k = this._key(ix, iz); let arr = this.grid.get(k); if (!arr) { arr = []; this.grid.set(k, arr); } arr.push(b);
    }
  }
  // Boxes overlapping the AABB [min,max]
  query(min, max, out = []) {
    out.length = 0; const c = this.cell; const q = ++this._qid;
    const x0 = Math.floor(min.x / c), x1 = Math.floor(max.x / c), z0 = Math.floor(min.z / c), z1 = Math.floor(max.z / c);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const arr = this.grid.get(this._key(ix, iz)); if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const b = arr[i]; if (b._q === q) continue; b._q = q;
        if (b.min.x < max.x && b.max.x > min.x && b.min.y < max.y && b.max.y > min.y && b.min.z < max.z && b.max.z > min.z) out.push(b);
      }
    }
    return out;
  }
  overlapsAABB(min, max) { return this.query(min, max, _out).length > 0; }

  _bodyBox(body, min, max) {
    const p = body.pos, hw = body.halfW;
    min.set(p.x - hw + EPS, p.y + EPS, p.z - hw + EPS);
    max.set(p.x + hw - EPS, p.y + body.height - EPS, p.z + hw - EPS);
  }
  overlapsBody(body) { this._bodyBox(body, _min, _max); return this.query(_min, _max, _out).length > 0; }

  // Push the body out of any overlapping boxes along one axis. Returns sign of the push (0 = none).
  _resolveAxis(body, axis, move) {
    const ax = AX[axis]; const p = body.pos; let pushed = 0; const dir = Math.sign(move); const lim = Math.abs(move) + 0.03;
    for (let iter = 0; iter < 4; iter++) {
      this._bodyBox(body, _min, _max); this.query(_min, _max, _out);
      if (_out.length === 0) break;
      let best = 0;
      for (let i = 0; i < _out.length; i++) {
        const b = _out[i];
        const cNeg = b.min[ax] - _max[ax] - EPS; // move back (negative)
        const cPos = b.max[ax] - _min[ax] + EPS; // move forward (positive)
        let corr;
        if (dir > 0 && -cNeg <= lim) corr = cNeg;
        else if (dir < 0 && cPos <= lim) corr = cPos;
        else corr = Math.abs(cNeg) < Math.abs(cPos) ? cNeg : cPos;
        if (Math.abs(corr) > Math.abs(best)) best = corr;
      }
      if (best === 0) break;
      p[ax] += best; pushed = Math.sign(best);
    }
    return pushed;
  }

  _moveHoriz(body, dx, dz, canStep) {
    const p = body.pos; const ox = p.x, oz = p.z, oy = p.y;
    body._bx = 0; body._bz = 0;
    if (dx === 0 && dz === 0) return;
    p.x += dx; const rx = this._resolveAxis(body, 0, dx);
    p.z += dz; const rz = this._resolveAxis(body, 2, dz);
    if (rx === 0 && rz === 0) return;
    const nx = p.x, nz = p.z; let stepped = false;
    if (canStep && body.stepHeight > 0) {
      p.x = ox; p.z = oz; p.y = oy + body.stepHeight;
      if (!this.overlapsBody(body)) {
        p.x += dx; const rx2 = this._resolveAxis(body, 0, dx);
        p.z += dz; const rz2 = this._resolveAxis(body, 2, dz);
        p.y -= body.stepHeight; this._resolveAxis(body, 1, -body.stepHeight);
        const d1 = (nx - ox) ** 2 + (nz - oz) ** 2, d2 = (p.x - ox) ** 2 + (p.z - oz) ** 2;
        if (d2 > d1 + 1e-6 && p.y >= oy - 1e-3 && !this.overlapsBody(body)) {
          stepped = true; body._bx = rx2; body._bz = rz2;
          if (rx2 !== 0 || rz2 !== 0) { body.hitWall = true; body.wallNormal.set(rx2, 0, rz2).normalize(); }
        }
      }
      if (!stepped) { p.x = nx; p.z = nz; p.y = oy; }
    }
    if (!stepped) { body._bx = rx; body._bz = rz; body.hitWall = true; body.wallNormal.set(rx, 0, rz).normalize(); }
  }

  // Integrate movement for a body {pos, vel, halfW, height, stepHeight, onGround, ...}; sub-steps fast bodies so they never tunnel.
  moveBody(body, dt) {
    const sp = body.vel.length(); const maxStep = Math.max(0.2, body.halfW * 0.8);
    const n = Math.min(10, Math.max(1, Math.ceil((sp * dt) / maxStep)));
    if (n === 1) { this._moveBodyStep(body, dt); return; }
    let landVel = 0, hitWall = false, hitCeiling = false, wx = 0, wz = 0;
    for (let i = 0; i < n; i++) {
      this._moveBodyStep(body, dt / n);
      if (body.hitWall) { hitWall = true; wx = body.wallNormal.x; wz = body.wallNormal.z; }
      if (body.hitCeiling) hitCeiling = true; if (body.landVel) landVel = body.landVel;
    }
    body.hitWall = hitWall; body.wallNormal.set(wx, 0, wz); body.hitCeiling = hitCeiling; body.landVel = landVel;
  }
  _moveBodyStep(body, dt) {
    const p = body.pos, v = body.vel;
    body.hitWall = false; body.hitCeiling = false; body.wallNormal.set(0, 0, 0); body.landVel = 0;
    const wasGround = body.onGround;
    this._moveHoriz(body, v.x * dt, v.z * dt, wasGround || body.alwaysStep);
    if (body._bx !== 0) v.x = 0; if (body._bz !== 0) v.z = 0;
    const dy = v.y * dt; p.y += dy;
    const r = this._resolveAxis(body, 1, dy);
    body.onGround = false;
    if (r > 0) { body.onGround = true; body.landVel = v.y; if (v.y < 0) v.y = 0; }
    else if (r < 0) { body.hitCeiling = true; if (v.y > 0) v.y = 0; }
    if (!body.onGround && wasGround && v.y <= 0 && !body.noSnap) {
      const probe = body.stepHeight; p.y -= probe;
      const r2 = this._resolveAxis(body, 1, -probe);
      if (r2 > 0) { body.onGround = true; v.y = 0; } else p.y += probe;
    }
  }

  // Ray vs all boxes (slab test). Returns {dist, point, normal, box} or null.
  // Walks the 2D spatial-hash cells along the ray instead of testing every box in the
  // world: combat fires thousands of these a second (bullets, line-of-sight, blood drops,
  // debris), and the linear scan was the single biggest source of frame lag.
  raycast(o, d, maxDist = 1000, ignore = null) {
    const boxes = this.boxes;
    if (boxes.length === 0) return null;
    // clip the ray to the union bounds of all boxes; only cells inside that span can hold a hit
    let t0 = 0, t1 = maxDist;
    const bmin = this.bmin, bmax = this.bmax;
    for (let a = 0; a < 3; a++) {
      const ax = AX[a]; const da = d[ax], oa = o[ax];
      if (Math.abs(da) < 1e-9) { if (oa < bmin[ax] || oa > bmax[ax]) return null; continue; }
      const inv = 1 / da;
      let ta = (bmin[ax] - oa) * inv, tb = (bmax[ax] - oa) * inv;
      if (ta > tb) { const s = ta; ta = tb; tb = s; }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return null;
    }
    // march the cell grid in x/z (cells are full-height columns), testing only the boxes
    // registered in the cells the segment passes through; each box lives in every cell it
    // overlaps, so a hit point's cell always contains its box
    const c = this.cell;
    const p0x = o.x + d.x * t0, p0z = o.z + d.z * t0;
    let ix = Math.floor(p0x / c), iz = Math.floor(p0z / c);
    const stepX = Math.abs(d.x) < 1e-9 ? 0 : (d.x > 0 ? 1 : -1);
    const stepZ = Math.abs(d.z) < 1e-9 ? 0 : (d.z > 0 ? 1 : -1);
    let tMaxX = stepX !== 0 ? ((stepX > 0 ? ix + 1 : ix) * c - o.x) / d.x : Infinity;
    let tMaxZ = stepZ !== 0 ? ((stepZ > 0 ? iz + 1 : iz) * c - o.z) / d.z : Infinity;
    const tDeltaX = stepX !== 0 ? Math.abs(c / d.x) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(c / d.z) : Infinity;
    const q = ++this._qid;
    let best = null, bestT = maxDist, bAxis = -1, bSign = 0;
    for (let steps = 0; steps < 4096; steps++) {
      const arr = this.grid.get(this._key(ix, iz));
      if (arr) {
        for (let i = 0; i < arr.length; i++) {
          const b = arr[i]; if (b._q === q) continue; b._q = q;
          if (ignore && ignore(b)) continue;
          let tmin = 0, tmax = bestT, nAxis = -1, nSign = 0, ok = true;
          for (let a = 0; a < 3; a++) {
            const ax = AX[a]; const da = d[ax], oa = o[ax];
            if (Math.abs(da) < 1e-9) { if (oa < b.min[ax] || oa > b.max[ax]) { ok = false; break; } continue; }
            const inv = 1 / da; let t1a = (b.min[ax] - oa) * inv, t2a = (b.max[ax] - oa) * inv, sign = -1;
            if (t1a > t2a) { const t = t1a; t1a = t2a; t2a = t; sign = 1; }
            if (t1a > tmin) { tmin = t1a; nAxis = a; nSign = sign; }
            if (t2a < tmax) tmax = t2a;
            if (tmin > tmax) { ok = false; break; }
          }
          if (!ok || nAxis < 0) continue;
          if (tmin < bestT) { best = b; bestT = tmin; bAxis = nAxis; bSign = nSign; }
        }
      }
      // step to the next cell along the axis the ray crosses first; stop once the next
      // cell starts beyond the closest hit found so far (Infinity ends a axis-aligned ray)
      if (tMaxX <= tMaxZ) {
        if (!(tMaxX <= bestT) || stepX === 0) break;
        ix += stepX; tMaxX += tDeltaX;
      } else {
        if (!(tMaxZ <= bestT) || stepZ === 0) break;
        iz += stepZ; tMaxZ += tDeltaZ;
      }
    }
    if (!best) return null;
    const point = new THREE.Vector3(o.x + d.x * bestT, o.y + d.y * bestT, o.z + d.z * bestT);
    const normal = new THREE.Vector3(); normal[AX[bAxis]] = bSign;
    return { dist: bestT, point, normal, box: best };
  }
  // Reference implementation: tests every box. Used by tests to verify the grid walk.
  _raycastBrute(o, d, maxDist = 1000, ignore = null) {
    let best = null, bestT = maxDist, bAxis = -1, bSign = 0;
    const boxes = this.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]; if (ignore && ignore(b)) continue;
      let tmin = 0, tmax = bestT, nAxis = -1, nSign = 0, ok = true;
      for (let a = 0; a < 3; a++) {
        const ax = AX[a]; const da = d[ax], oa = o[ax];
        if (Math.abs(da) < 1e-9) { if (oa < b.min[ax] || oa > b.max[ax]) { ok = false; break; } continue; }
        const inv = 1 / da; let t1 = (b.min[ax] - oa) * inv, t2 = (b.max[ax] - oa) * inv, sign = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; sign = 1; }
        if (t1 > tmin) { tmin = t1; nAxis = a; nSign = sign; }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) { ok = false; break; }
      }
      if (!ok || nAxis < 0) continue;
      if (tmin < bestT) { best = b; bestT = tmin; bAxis = nAxis; bSign = nSign; }
    }
    if (!best) return null;
    const point = new THREE.Vector3(o.x + d.x * bestT, o.y + d.y * bestT, o.z + d.z * bestT);
    const normal = new THREE.Vector3(); normal[AX[bAxis]] = bSign;
    return { dist: bestT, point, normal, box: best };
  }
  // Highest walkable surface below a point
  groundBelow(x, y, z, maxDrop = 100) {
    const hit = this.raycast({ x, y, z }, { x: 0, y: -1, z: 0 }, maxDrop);
    return hit ? hit.point.y : y - maxDrop;
  }
  hasLineOfSight(a, b, ignore = null) {
    const d = _los.subVectors(b, a); const len = d.length(); if (len < 1e-4) return true; d.divideScalar(len);
    return this.raycast(a, d, len, ignore) === null;
  }
}

const _los = new THREE.Vector3();

export const SEE_THROUGH = (b) => b.data.noShoot === true;

export function makeBody(pos, halfW, height, stepHeight = 0.55) {
  return { pos: pos.clone(), vel: new THREE.Vector3(), halfW, height, stepHeight, onGround: false, hitWall: false, hitCeiling: false, wallNormal: new THREE.Vector3(), landVel: 0, noSnap: false, alwaysStep: false, _bx: 0, _bz: 0 };
}
