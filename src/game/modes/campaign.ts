// Campaign mission definitions and the objective/star logic for Doodle District: Ultimate.
// Campaign missions are objective-based (clear all, survive the clock, or kill the boss),
// distinct from the endless Survival mode. Each mission awards 1-3 stars based on a par
// time, remaining health and (for clear missions) a kill-accuracy bonus. Star ratings are
// stored in the local save via SaveSystem.recordMissionResult.

import { save } from '../progression/save';

export type ObjectiveType = 'clear' | 'survive' | 'boss';

export interface Mission {
  id: string;
  name: string;
  map: string;            // level key
  blurb: string;
  objective: ObjectiveType;
  // for 'clear': how many enemies to defeat; for 'survive': seconds to live; for 'boss': boss wave number
  target: number;
  parTime: number;        // seconds; beating it is one star criterion
  difficulty: 'easy' | 'normal' | 'hard';
  modifiers: string[];    // enemy modifier names applied to this mission
  tip: string;
}

// The campaign arc. Missions unlock sequentially; a mission is playable once the previous
// one has at least one star. District (tutorial) missions teach each weapon, then the arc
// climbs through each new map with a boss finale on the mill.
export const MISSIONS: Mission[] = [
  { id: 'm1_district', name: 'District Patrol', map: 'district', blurb: 'Clear the district, learn the Rifle', objective: 'clear', target: 8, parTime: 90, difficulty: 'easy', modifiers: [], tip: 'Rifle headshots do the most damage' },
  { id: 'm2_district', name: 'Rooftop Defense', map: 'district', blurb: 'Hold the rooftops with the Shotgun', objective: 'clear', target: 10, parTime: 110, difficulty: 'easy', modifiers: [], tip: 'Shotgun is devastating up close' },
  { id: 'm3_rooftop', name: 'Rooftop Rat', map: 'rooftop', blurb: 'Clear enemies across the staggered rooftops', objective: 'clear', target: 14, parTime: 130, difficulty: 'normal', modifiers: ['Swarm'], tip: 'Hook onto rings to swing and reposition fast' },
  { id: 'm4_rooftop', name: 'Sky Hunt', map: 'rooftop', blurb: 'Survive the clock, use the terrain to kite', objective: 'survive', target: 75, parTime: 75, difficulty: 'normal', modifiers: [], tip: 'Do not land — air kills score more' },
  { id: 'm5_demolition', name: 'Demolition Run', map: 'demolition', blurb: 'Blast through the containers with the rocket launcher', objective: 'clear', target: 16, parTime: 150, difficulty: 'normal', modifiers: [], tip: 'Rocket blasts can wipe entire groups' },
  { id: 'm6_canyon', name: 'Canyon Duel', map: 'canyon', blurb: 'Duel across long sightlines with the Sniper', objective: 'clear', target: 12, parTime: 140, difficulty: 'hard', modifiers: ['Heavy Ink'], tip: 'Sniper headshots one-shot enemies' },
  { id: 'm7_canyon', name: 'Bridge Brawl', map: 'canyon', blurb: 'Survive on the bridge until the timer ends', objective: 'survive', target: 90, parTime: 90, difficulty: 'hard', modifiers: ['Caffeine'], tip: 'The bridge is narrow — grenades and blasts work well' },
  { id: 'm8_mill', name: 'Mill Clearance', map: 'mill', blurb: 'Clear the mill between paper rolls and racks', objective: 'clear', target: 18, parTime: 160, difficulty: 'hard', modifiers: [], tip: 'The paper roll is a big grapple target' },
  { id: 'm9_mill', name: 'Paper Mill Lord', map: 'mill', blurb: 'Defeat the Doodle Demon of the Paper Mill', objective: 'boss', target: 1, parTime: 200, difficulty: 'hard', modifiers: [], tip: 'Keep moving, do not get pinned by the boss barrage' },
];

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}

// Is a mission unlocked? Mission 1 is always open; the rest need the previous mission cleared.
export function isMissionUnlocked(id: string): boolean {
  const idx = MISSIONS.findIndex((m) => m.id === id);
  if (idx <= 0) return true;
  const prev = MISSIONS[idx - 1];
  return (save.get().stats.missionStars[prev.id] || 0) > 0;
}

export function missionStars(id: string): number {
  return save.get().stats.missionStars[id] || 0;
}

export function totalStars(): number {
  return MISSIONS.reduce((a, m) => a + missionStars(m.id), 0);
}

export function maxStars(): number {
  return MISSIONS.length * 3;
}

// All missions are done when the last one has 3 stars (pure completion optional).
export function campaignComplete(): boolean {
  return MISSIONS.every((m) => missionStars(m.id) >= 3);
}

// Compute a 1-3 star rating for a finished mission from the run's stats.
export interface MissionResult {
  stars: number;
  reasons: string[];
}

export function gradeMission(mission: Mission, stats: { time: number; hpFrac: number; kills: number; shotsFired: number; shotsHit: number }): MissionResult {
  const reasons: string[] = [];
  let stars = 1;
  // base: completing the objective earns at least one star
  // star 2: meet the par time AND keep decent health
  if (stats.time <= mission.parTime) { stars++; reasons.push('On par time'); }
  if (stats.hpFrac >= 0.5) { stars++; reasons.push('Stayed healthy'); }
  // star 3: beat par time, stay healthy, and have good accuracy (for clear/boss)
  if (stats.time <= mission.parTime && stats.hpFrac >= 0.5) {
    if (mission.objective !== 'survive') {
      const acc = stats.shotsFired > 0 ? stats.shotsHit / stats.shotsFired : 0;
      if (acc >= 0.35) { stars++; reasons.push('Great accuracy'); }
    } else if (stats.time <= mission.parTime * 0.8) {
      stars++; reasons.push('Finished early');
    }
  }
  if (stars > 3) stars = 3;
  if (stars === 3 && reasons.length === 0) stars = 2;
  return { stars, reasons };
}
