// Persistent player progression: XP, levels, weapon unlocks, weapon upgrades, achievements,
// statistics and settings. Everything lives in localStorage so the game is fully playable
// offline. The same schema is mirrored server-side for online competitive statistics when a
// backend is configured (see MULTIPLAYER_SETUP.md); no secrets ever live in the frontend.

export const SAVE_KEY = 'doodle_district_ultimate_save';
export const SAVE_VERSION = 1;

// The ten weapons of Doodle District: Ultimate, in slot order. The first four are unlocked
// from the start; the rest gate behind levels so progression has a real arc.
export const WEAPON_ORDER = ['rifle', 'shotgun', 'sniper', 'smg', 'rocket', 'gl', 'energy', 'crossbow', 'revolver', 'katana'] as const;
export type WeaponId = (typeof WEAPON_ORDER)[number];

// weapon id -> level required to unlock it
export const UNLOCK_LEVELS: Record<WeaponId, number> = {
  rifle: 1, shotgun: 1, sniper: 1, katana: 1,
  smg: 2, rocket: 4, gl: 5, energy: 6, crossbow: 7, revolver: 3,
};

// per-weapon XP curve: xp needed to go from level L to L+1
export const WEAPON_XP_CURVE = (lvl: number) => Math.round(400 * Math.pow(1.28, lvl - 1));

export interface WeaponProgress {
  unlocked: boolean;
  level: number;
  xp: number;
}

export interface Stats {
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  katanaKills: number;
  bossesKilled: number;
  missionsCompleted: number;
  missionStars: Record<string, number>; // mission id -> best star rating
  survivalBestWave: number;
  survivalBestScore: number;
  mpKills: number;
  mpDeaths: number;
  mpWins: number;
  playtimeSec: number;
}

export interface Settings {
  sens: number;          // mouse sensitivity %
  invert: boolean;       // invert Y axis
  fov: number;           // field of view
  renderScale: number;   // resolution scaling %
  graphics: 'low' | 'medium' | 'high' | 'ultra';
  shadows: boolean;
  antialias: boolean;
  volumes: { master: number; music: number; effects: number; ambient: number };
  keybinds: Record<string, string>;
}

export interface SaveData {
  version: number;
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  weapons: Record<string, WeaponProgress>;
  achievements: string[];
  stats: Stats;
  settings: Settings;
}

export const DEFAULT_SETTINGS: Settings = {
  sens: 100,
  invert: false,
  fov: 82,
  renderScale: 100,
  graphics: 'high',
  shadows: true,
  antialias: false,
  volumes: { master: 0.8, music: 0.6, effects: 0.9, ambient: 0.7 },
  keybinds: {},
};

function defaultStats(): Stats {
  return {
    kills: 0, deaths: 0, headshots: 0, shotsFired: 0, shotsHit: 0, katanaKills: 0,
    bossesKilled: 0, missionsCompleted: 0, missionStars: {}, survivalBestWave: 0,
    survivalBestScore: 0, mpKills: 0, mpDeaths: 0, mpWins: 0, playtimeSec: 0,
  };
}

export function defaultSave(name = 'doodle'): SaveData {
  const weapons: Record<string, WeaponProgress> = {};
  for (const id of WEAPON_ORDER) {
    weapons[id] = { unlocked: UNLOCK_LEVELS[id] <= 1, level: 1, xp: 0 };
  }
  return {
    version: SAVE_VERSION,
    name,
    level: 1,
    xp: 0,
    xpToNext: 500,
    weapons,
    achievements: [],
    stats: defaultStats(),
    settings: { ...DEFAULT_SETTINGS, volumes: { ...DEFAULT_SETTINGS.volumes } },
  };
}

function mergeSave(base: SaveData, raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  const out = { ...base, ...r };
  out.stats = { ...base.stats, ...(r.stats || {}) };
  out.settings = { ...base.settings, ...(r.settings || {}) };
  out.settings.volumes = { ...base.settings.volumes, ...((r.settings || {}).volumes || {}) };
  out.weapons = { ...base.weapons };
  if (r.weapons && typeof r.weapons === 'object') {
    for (const id of WEAPON_ORDER) {
      const w = (r.weapons as Record<string, WeaponProgress>)[id];
      if (w) out.weapons[id] = { ...base.weapons[id], ...w };
    }
  }
  out.achievements = Array.isArray(r.achievements) ? r.achievements : [];
  out.stats.missionStars = out.stats.missionStars || {};
  return out;
}

export class SaveSystem {
  private data: SaveData;
  private listeners = new Set<(d: SaveData) => void>();

  constructor() {
    this.data = this.load();
  }

  load(): SaveData {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVE_KEY) : null;
      if (raw) return mergeSave(defaultSave(this.data?.name || 'doodle'), JSON.parse(raw));
    } catch {
      /* corrupt save: start fresh */
    }
    return defaultSave();
  }

  get(): SaveData {
    return this.data;
  }

  save() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or blocked: progression simply does not persist this tick */
    }
  }

  onChange(fn: (d: SaveData) => void): void {
    this.listeners.add(fn);
  }

  private commit() {
    this.save();
    for (const fn of this.listeners) fn(this.data);
  }

  // ---- progression ----
  addXp(amount: number): { leveled: boolean; level: number } {
    if (amount <= 0) return { leveled: false, level: this.data.level };
    this.data.xp += amount;
    let leveled = false;
    while (this.data.xp >= this.data.xpToNext) {
      this.data.xp -= this.data.xpToNext;
      this.data.level++;
      this.data.xpToNext = Math.round(this.data.xpToNext * 1.35);
      leveled = true;
    }
    if (leveled) this.commit();
    return { leveled, level: this.data.level };
  }

  addWeaponXp(id: WeaponId, amount: number): { leveled: boolean; level: number } {
    const w = this.data.weapons[id];
    if (!w) return { leveled: false, level: 1 };
    w.xp += amount;
    let leveled = false;
    while (w.xp >= WEAPON_XP_CURVE(w.level)) {
      w.xp -= WEAPON_XP_CURVE(w.level);
      w.level++;
      leveled = true;
    }
    if (leveled) this.commit();
    return { leveled, level: w.level };
  }

  isUnlocked(id: WeaponId): boolean {
    return this.data.weapons[id]?.unlocked ?? UNLOCK_LEVELS[id] <= 1;
  }

  // after a level-up, unlock every weapon whose requirement is now met
  applyUnlocks(): string[] {
    const newly: string[] = [];
    for (const id of WEAPON_ORDER) {
      const w = this.data.weapons[id];
      if (w && !w.unlocked && UNLOCK_LEVELS[id] <= this.data.level) {
        w.unlocked = true;
        newly.push(id);
      }
    }
    if (newly.length) this.commit();
    return newly;
  }

  unlockAll(): void {
    for (const id of WEAPON_ORDER) this.data.weapons[id].unlocked = true;
    this.commit();
  }

  // ---- achievements ----
  unlockAchievement(id: string): boolean {
    if (this.data.achievements.includes(id)) return false;
    this.data.achievements.push(id);
    this.commit();
    return true;
  }

  hasAchievement(id: string): boolean {
    return this.data.achievements.includes(id);
  }

  // ---- stats ----
  recordStat<K extends keyof Stats>(key: K, amount: number): void {
    if (key === 'missionStars') return;
    (this.data.stats[key] as number) += amount;
  }

  setStat<K extends keyof Stats>(key: K, value: Stats[K]): void {
    this.data.stats[key] = value;
  }

  recordMissionResult(missionId: string, stars: number): void {
    const cur = this.data.stats.missionStars[missionId] || 0;
    if (stars > cur) this.data.stats.missionStars[missionId] = stars;
    this.data.stats.missionsCompleted = Math.max(this.data.stats.missionsCompleted, this.data.stats.missionsCompleted);
    this.commit();
  }

  recordSurvival(wave: number, score: number): void {
    if (wave > this.data.stats.survivalBestWave) this.data.stats.survivalBestWave = wave;
    if (score > this.data.stats.survivalBestScore) this.data.stats.survivalBestScore = score;
    this.commit();
  }

  // ---- settings ----
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.data.settings[key] = value;
    this.commit();
  }

  setVolume(channel: keyof Settings['volumes'], value: number): void {
    this.data.settings.volumes[channel] = value;
    this.commit();
  }

  setKeybind(action: string, key: string): void {
    this.data.settings.keybinds[action] = key;
    this.commit();
  }

  reset(): void {
    this.data = defaultSave(this.data.name);
    this.commit();
  }

  setName(name: string): void {
    this.data.name = name.slice(0, 14);
    this.commit();
  }
}

// A single shared instance for the whole game.
export const save = new SaveSystem();
