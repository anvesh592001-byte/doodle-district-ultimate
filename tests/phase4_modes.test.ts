// Tests for the Phase 4 progression and campaign systems.
// localStorage is mocked so the SaveSystem works in the node test environment.

class LocalStorageMock {
  private store: Record<string, string> = {};
  getItem(key: string): string | null { return key in this.store ? this.store[key] : null; }
  setItem(key: string, value: string): void { this.store[key] = String(value); }
  removeItem(key: string): void { delete this.store[key]; }
  clear(): void { this.store = {}; }
}

const mockStorage = new LocalStorageMock();
Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, writable: true });

import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultSave, SaveSystem, save, WEAPON_ORDER, UNLOCK_LEVELS, WEAPON_XP_CURVE, SAVE_KEY,
} from '../src/game/progression/save';
import {
  MISSIONS, missionById, isMissionUnlocked, missionStars, totalStars, maxStars,
  gradeMission, campaignComplete,
} from '../src/game/modes/campaign';

// The campaign helper functions (missionStars, isMissionUnlocked, totalStars) read from the
// shared `save` singleton, so tests must record results on that same instance and reset it
// between tests. The singleton is constructed at import time; reset() restores fresh state.
beforeEach(() => { mockStorage.clear(); save.reset(); });

describe('SaveSystem', () => {
  it('creates a fresh save with the four starter weapons unlocked', () => {
    const s = new SaveSystem();
    const d = s.get();
    expect(d.level).toBe(1);
    expect(d.xp).toBe(0);
    // rifle, shotgun, sniper, katana start unlocked (UNLOCK_LEVELS <= 1)
    expect(d.weapons['rifle'].unlocked).toBe(true);
    expect(d.weapons['shotgun'].unlocked).toBe(true);
    expect(d.weapons['sniper'].unlocked).toBe(true);
    expect(d.weapons['katana'].unlocked).toBe(true);
    // the rest are locked until their level requirement
    expect(d.weapons['smg'].unlocked).toBe(false);
    expect(d.weapons['rocket'].unlocked).toBe(false);
  });

  it('gains XP and levels up, then unlocks weapons at the right level', () => {
    const s = new SaveSystem();
    // jump straight to the smg unlock level by feeding XP
    let lvl = s.get().level;
    // each level needs xpToNext; accumulate until we cross UNLOCK_LEVELS.smg (2)
    while (s.get().level < UNLOCK_LEVELS.smg) {
      const r = s.addXp(s.get().xpToNext);
      lvl = r.level;
    }
    expect(s.get().level).toBeGreaterThanOrEqual(UNLOCK_LEVELS.smg);
    const newly = s.applyUnlocks();
    expect(newly).toContain('smg');
    expect(s.isUnlocked('smg')).toBe(true);
  });

  it('persists to and reloads from localStorage', () => {
    const s1 = new SaveSystem();
    s1.addXp(500);
    s1.recordStat('kills', 7);
    s1.unlockAchievement('first_blood');
    s1.save();
    // a second instance reads the same storage
    const s2 = new SaveSystem();
    expect(s2.get().level).toBeGreaterThanOrEqual(2);
    expect(s2.get().stats.kills).toBe(7);
    expect(s2.hasAchievement('first_blood')).toBe(true);
  });

  it('records weapon XP and levels weapons independently', () => {
    const s = new SaveSystem();
    const before = s.get().weapons['rifle'].level;
    // feed enough weapon XP to cross the first curve
    let total = 0;
    let r = { leveled: false, level: before };
    while (!r.leveled && total < 100000) {
      r = s.addWeaponXp('rifle', WEAPON_XP_CURVE(before) + 1);
      total += WEAPON_XP_CURVE(before) + 1;
    }
    expect(s.get().weapons['rifle'].level).toBeGreaterThan(before);
  });

  it('records mission stars and survival bests', () => {
    save.recordMissionResult('m1_district', 2);
    save.recordMissionResult('m1_district', 3); // best is kept
    save.recordSurvival(5, 1500);
    save.recordSurvival(3, 900); // best wave kept, best score kept
    expect(missionStars('m1_district')).toBe(3);
    expect(save.get().stats.survivalBestWave).toBe(5);
    expect(save.get().stats.survivalBestScore).toBe(1500);
  });

  it('reset clears progress but keeps the name', () => {
    const s = new SaveSystem();
    s.setName('tester');
    s.addXp(9999);
    s.reset();
    expect(s.get().name).toBe('tester');
    expect(s.get().level).toBe(1);
  });
});

describe('Campaign missions', () => {
  it('defines 9 missions across the campaign maps', () => {
    expect(MISSIONS.length).toBe(9);
    const maps = new Set(MISSIONS.map((m) => m.map));
    expect(maps.has('district')).toBe(true);
    expect(maps.has('rooftop')).toBe(true);
    expect(maps.has('demolition')).toBe(true);
    expect(maps.has('canyon')).toBe(true);
    expect(maps.has('mill')).toBe(true);
  });

  it('mission 1 is always unlocked; others require the previous mission cleared', () => {
    expect(isMissionUnlocked(MISSIONS[0].id)).toBe(true);
    expect(isMissionUnlocked(MISSIONS[1].id)).toBe(false);
    // clear mission 1
    save.recordMissionResult(MISSIONS[0].id, 1);
    expect(isMissionUnlocked(MISSIONS[1].id)).toBe(true);
    expect(isMissionUnlocked(MISSIONS[2].id)).toBe(false);
  });

  it('gradeMission awards stars for time, health and accuracy', () => {
    const mission = missionById('m1_district')!;
    // a fast, healthy, accurate run earns 3 stars
    const perfect = gradeMission(mission, { time: 30, hpFrac: 0.9, kills: 8, shotsFired: 10, shotsHit: 8 });
    expect(perfect.stars).toBe(3);
    // a slow, hurt run earns only 1 star
    const poor = gradeMission(mission, { time: 200, hpFrac: 0.1, kills: 8, shotsFired: 10, shotsHit: 1 });
    expect(poor.stars).toBeLessThanOrEqual(1);
  });

  it('gradeMission handles survive missions with the early-completion bonus', () => {
    const mission = MISSIONS.find((m) => m.objective === 'survive')!;
    const good = gradeMission(mission, { time: mission.parTime * 0.7, hpFrac: 0.8, kills: 5, shotsFired: 0, shotsHit: 0 });
    expect(good.stars).toBeGreaterThanOrEqual(2);
  });

  it('totalStars and campaignComplete track progress', () => {
    expect(totalStars()).toBe(0);
    expect(campaignComplete()).toBe(false);
    for (const m of MISSIONS) save.recordMissionResult(m.id, 3);
    expect(totalStars()).toBe(maxStars());
    expect(campaignComplete()).toBe(true);
  });
});

describe('weapon roster', () => {
  it('WEAPON_ORDER has all 10 weapons with correct unlock levels', () => {
    expect(WEAPON_ORDER.length).toBe(10);
    for (const id of WEAPON_ORDER) {
      expect(UNLOCK_LEVELS[id]).toBeGreaterThanOrEqual(1);
    }
  });
});
