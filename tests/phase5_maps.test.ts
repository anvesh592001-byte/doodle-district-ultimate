// Smoke test: build every map at runtime and confirm no errors.
// Catches scope/ReferenceError issues that Vite build cannot (plain JS isn't type-checked).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/physics.js';
import { buildLevel, LEVELS } from '../src/level.js';

function makeScene() {
  const scene = new THREE.Scene();
  return scene;
}

describe('all maps build at runtime', () => {
  for (const lvl of LEVELS) {
    it(`builds map "${lvl.key}" without throwing`, () => {
      const scene = makeScene();
      const world = new World();
      const level = buildLevel(scene, world, lvl.key, { arena: true });
      expect(level).toBeTruthy();
      expect(level.bounds).toBeTruthy();
      // every breakable (if the map has any) has a live collider + group
      for (const br of level.breakables) {
        expect(br.alive).toBe(true);
        expect(br.group).toBeTruthy();
        expect(br.box).toBeTruthy();
      }
      expect(level.spawns.length).toBeGreaterThan(0);
    });
  }
});
