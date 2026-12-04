import { CAR_CATALOG } from './catalog';
import { CarBodyId, CarCustomization, GameMode, RankingEntry, SaveState, TrackId } from './types';

const STORAGE_KEY = 'asfalto_neon_save_v2';

function createDefaultCustomizations(): Record<CarBodyId, CarCustomization> {
  const map = {} as Record<CarBodyId, CarCustomization>;
  for (const car of CAR_CATALOG) {
    map[car.id] = {
      paintColor: car.defaultPaint,
      vinyl: car.id === 'vipera' ? 'twin' : car.id === 'kitsune' ? 'side' : 'stripe',
      vinylColor: car.defaultVinylColor,
      neonColor: car.defaultNeon,
      spoiler: car.id === 'kitsune' || car.id === 'titan' ? 'gt' : 'stock',
      rims: 'classic',
      upgrades: { engine: 0, tires: 0, turbo: 0, chassis: 0 },
    };
  }
  return map;
}

function createSeedRankings(): RankingEntry[] {
  const now = Date.now();
  return [
    // Pursuit survival benchmarks (ms)
    { id: 'seed-p1', pilotName: 'Mateo R.', mode: 'pursuit', trackId: 'centro', carId: 'kitsune', value: 68400, wantedLevel: 3, isPlayer: false, createdAt: now - 86400000 },
    { id: 'seed-p2', pilotName: 'Sofía V.', mode: 'pursuit', trackId: 'puerto', carId: 'vipera', value: 52800, wantedLevel: 3, isPlayer: false, createdAt: now - 76400000 },
    { id: 'seed-p3', pilotName: 'Lucas K.', mode: 'pursuit', trackId: 'mercado', carId: 'sombra', value: 44200, wantedLevel: 2, isPlayer: false, createdAt: now - 66400000 },
    { id: 'seed-p4', pilotName: 'Elena M.', mode: 'pursuit', trackId: 'metropoli', carId: 'titan', value: 82100, wantedLevel: 4, isPlayer: false, createdAt: now - 56400000 },
    { id: 'seed-p5', pilotName: 'Diego N.', mode: 'pursuit', trackId: 'centro', carId: 'relampago', value: 36500, wantedLevel: 2, isPlayer: false, createdAt: now - 46400000 },

    // Race benchmarks (ms, lower is faster)
    { id: 'seed-r1', pilotName: 'Elena M.', mode: 'race', trackId: 'centro', carId: 'titan', value: 56200, position: 1, isPlayer: false, createdAt: now - 86400000 },
    { id: 'seed-r2', pilotName: 'Mateo R.', mode: 'race', trackId: 'puerto', carId: 'vipera', value: 61400, position: 1, isPlayer: false, createdAt: now - 76400000 },
    { id: 'seed-r3', pilotName: 'Lucas K.', mode: 'race', trackId: 'mercado', carId: 'kitsune', value: 64900, position: 1, isPlayer: false, createdAt: now - 66400000 },
    { id: 'seed-r4', pilotName: 'Sofía V.', mode: 'race', trackId: 'metropoli', carId: 'relampago', value: 68500, position: 1, isPlayer: false, createdAt: now - 56400000 },

    // Drift benchmarks (points)
    { id: 'seed-d1', pilotName: 'Kira T.', mode: 'drift', trackId: 'centro', carId: 'kitsune', value: 3850, isPlayer: false, createdAt: now - 86400000 },
    { id: 'seed-d2', pilotName: 'Mateo R.', mode: 'drift', trackId: 'puerto', carId: 'vipera', value: 3420, isPlayer: false, createdAt: now - 76400000 },
    { id: 'seed-d3', pilotName: 'Sofía V.', mode: 'drift', trackId: 'mercado', carId: 'sombra', value: 3190, isPlayer: false, createdAt: now - 66400000 },
    { id: 'seed-d4', pilotName: 'Elena M.', mode: 'drift', trackId: 'metropoli', carId: 'titan', value: 4120, isPlayer: false, createdAt: now - 56400000 },

    // Free roam benchmarks (points)
    { id: 'seed-f1', pilotName: 'Mateo R.', mode: 'freeroam', trackId: 'centro', carId: 'vipera', value: 4200, isPlayer: false, createdAt: now - 86400000 },
    { id: 'seed-f2', pilotName: 'Elena M.', mode: 'freeroam', trackId: 'puerto', carId: 'titan', value: 5100, isPlayer: false, createdAt: now - 76400000 },
  ];
}

export function sortRankings(entries: RankingEntry[], mode: GameMode): RankingEntry[] {
  return [...entries].sort((a, b) => {
    if (mode === 'race') return a.value - b.value; // lower time wins
    return b.value - a.value; // higher survival or drift score wins
  });
}

export function createInitialSaveState(): SaveState {
  const unlockedCosmetics: Record<string, boolean> = {};
  for (const car of CAR_CATALOG) {
    unlockedCosmetics[`${car.id}:paint:${car.defaultPaint}`] = true;
    unlockedCosmetics[`${car.id}:paint:#2563EB`] = true;
    unlockedCosmetics[`${car.id}:paint:#F59E0B`] = true;
    unlockedCosmetics[`${car.id}:neon:none`] = true;
    unlockedCosmetics[`${car.id}:neon:${car.defaultNeon}`] = true;
    unlockedCosmetics[`${car.id}:vinyl:none`] = true;
    unlockedCosmetics[`${car.id}:vinyl:stripe`] = true;
    unlockedCosmetics[`${car.id}:spoiler:stock`] = true;
    unlockedCosmetics[`${car.id}:rims:classic`] = true;
    if (car.id === 'vipera') unlockedCosmetics[`${car.id}:vinyl:twin`] = true;
    if (car.id === 'kitsune') {
      unlockedCosmetics[`${car.id}:vinyl:side`] = true;
      unlockedCosmetics[`${car.id}:spoiler:gt`] = true;
    }
    if (car.id === 'titan') unlockedCosmetics[`${car.id}:spoiler:gt`] = true;
  }

  return {
    pilotName: 'Piloto',
    coins: 140,
    selectedCar: 'relampago',
    selectedTrack: 'centro',
    selectedMode: 'pursuit',
    freeroamDifficulty: 'medium',
    freeroamZone: 'ciudad',
    unlockedCars: ['relampago'],
    unlockedCosmetics,
    customizations: createDefaultCustomizations(),
    records: {
      centro: { bestDriftScore: 0, bestRaceTimeMs: null, bestLapTimeMs: null, bestPursuitMs: 0 },
      puerto: { bestDriftScore: 0, bestRaceTimeMs: null, bestLapTimeMs: null, bestPursuitMs: 0 },
      mercado: { bestDriftScore: 0, bestRaceTimeMs: null, bestLapTimeMs: null, bestPursuitMs: 0 },
      metropoli: { bestDriftScore: 0, bestRaceTimeMs: null, bestLapTimeMs: null, bestPursuitMs: 0 },
      bahia: { bestDriftScore: 0, bestRaceTimeMs: null, bestLapTimeMs: null, bestPursuitMs: 0 },
      montana: { bestDriftScore: 0, bestRaceTimeMs: null, bestLapTimeMs: null, bestPursuitMs: 0 },
      aeropuerto: { bestDriftScore: 0, bestRaceTimeMs: null, bestLapTimeMs: null, bestPursuitMs: 0 },
    },
    rankings: createSeedRankings(),
    muted: false,
  };
}

export function loadSaveState(): SaveState {
  const fallback = createInitialSaveState();
  try {
    // Also migrate from v1 if present
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('asfalto_neon_save_v1');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const mergedCustomizations = createDefaultCustomizations();
    if (parsed.customizations) {
      for (const car of CAR_CATALOG) {
        if (parsed.customizations[car.id]) {
          mergedCustomizations[car.id] = {
            ...mergedCustomizations[car.id],
            ...parsed.customizations[car.id],
            upgrades: {
              ...mergedCustomizations[car.id].upgrades,
              ...(parsed.customizations[car.id].upgrades || {}),
            },
          };
        }
      }
    }

    const trackIds: TrackId[] = ['centro', 'puerto', 'mercado', 'metropoli', 'bahia', 'montana', 'aeropuerto'];
    const mergedRecords = { ...fallback.records };
    if (parsed.records) {
      for (const tid of trackIds) {
        if (parsed.records[tid]) {
          mergedRecords[tid] = { ...fallback.records[tid], ...parsed.records[tid] };
        }
      }
    }

    return {
      ...fallback,
      ...parsed,
      pilotName: parsed.pilotName?.trim() ? parsed.pilotName : fallback.pilotName,
      unlockedCars:
        Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
          ? parsed.unlockedCars
          : fallback.unlockedCars,
      unlockedCosmetics: {
        ...fallback.unlockedCosmetics,
        ...(parsed.unlockedCosmetics || {}),
      },
      customizations: mergedCustomizations,
      records: mergedRecords,
      rankings:
        Array.isArray(parsed.rankings) && parsed.rankings.length > 0
          ? parsed.rankings
          : fallback.rankings,
    };
  } catch {
    return fallback;
  }
}

export function persistSaveState(state: SaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
