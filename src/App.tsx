import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GarageModal } from './components/GarageModal';
import { MainMenu } from './components/MainMenu';
import { PauseModal, ResultsModal } from './components/PauseAndResultsModal';
import { RaceHud } from './components/RaceHud';
import { RankingModal } from './components/RankingModal';
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import { createTouchInput, detectTouchDevice, enterMobileFullscreen, TouchInput } from './game/touch';
import { TrackSelectModal } from './components/TrackSelectModal';
import { music, soundFX } from './game/audio';
import { loadSaveState, persistSaveState } from './game/storage';
import { FREE_ROAM_ZONES, getFreeRoamTrack, getTrackById } from './game/tracks';
import {
  CarBodyId,
  CarCustomization,
  FreeRoamDifficulty, FreeRoamZoneId,
  GameMode,
  GameScreen,
  HudSnapshot,
  RaceResult,
  RankingEntry,
  SaveState,
  TrackId,
} from './game/types';

const DEFAULT_HUD: HudSnapshot = {
  phase: 'countdown',
  countdownVal: 3,
  mode: 'pursuit',
  timeLeft: 45,
  elapsedMs: 0,
  currentLap: 1,
  totalLaps: 3,
  currentLapMs: 0,
  bestLapMs: null,
  position: 1,
  totalRacers: 4,
  wantedLevel: 1,
  wantedState: 'calm',
  evadeProgress: 0,
  evadedCount: 0,
  arrestProgress: 0,
  policeCount: 1,
  score: 0,
  driftCombo: 0,
  driftMultiplier: 1,
  isDrifting: false,
  coinsEarned: 0,
  speedKmh: 0,
  turbo: 70,
  turboActive: false,
  lives: 3,
  maxLives: 3,
  bannerText: null,
  bannerColor: '#F5B82E',
  playerNormPos: { x: 0.5, y: 0.5 },
  npcDots: [],
  progressRatio: 0,
};

export default function App() {
  const [save, setSave] = useState<SaveState>(() => {
    const loaded = loadSaveState();
    soundFX.setMuted(loaded.muted);
    music.setMuted(loaded.muted);
    return loaded;
  });

  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [overlayModal, setOverlayModal] = useState<'none' | 'garage' | 'tracks' | 'ranking'>('none');
  const [sessionKey, setSessionKey] = useState(1);
  const [hud, setHud] = useState<HudSnapshot>(DEFAULT_HUD);
  const [lastResult, setLastResult] = useState<RaceResult | null>(null);
  const externalTurboRef = useRef(false);
  const [isTouch] = useState(detectTouchDevice);
  const touchInputRef = useRef<TouchInput>(createTouchInput());
  const handleTurboPress = useCallback((pressed: boolean) => {
    externalTurboRef.current = pressed;
  }, []);
  const finishFreeRoamRef = useRef<(() => void) | null>(null);

  const updateSave = useCallback((updater: (prev: SaveState) => SaveState) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveState(next);
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    updateSave((prev) => {
      const muted = !prev.muted;
      soundFX.setMuted(muted);
      music.unlock();
      music.setMuted(muted);
      if (!muted) soundFX.click();
      return { ...prev, muted };
    });
  }, [updateSave]);

  const startRace = useCallback(() => {
    if (isTouch) void enterMobileFullscreen();
    soundFX.unlock();
    soundFX.click();
    externalTurboRef.current = false;
    setOverlayModal('none');
    setLastResult(null);
    setSessionKey((k) => k + 1);
    setScreen('PLAYING');
  }, [isTouch]);

  const handleFinish = useCallback(
    (rawResult: RaceResult) => {
      let isNewRecord = false;
      updateSave((prev) => {
        const rec = prev.records[rawResult.trackId];
        let bestDriftScore = rec.bestDriftScore;
        let bestRaceTimeMs = rec.bestRaceTimeMs;
        let bestLapTimeMs = rec.bestLapTimeMs;
        let bestPursuitMs = rec.bestPursuitMs;

        if (rawResult.mode === 'drift' || rawResult.mode === 'freeroam') {
          if (rawResult.score > bestDriftScore) {
            bestDriftScore = rawResult.score;
            isNewRecord = true;
          }
        } else if (rawResult.mode === 'pursuit') {
          if (rawResult.totalTimeMs > bestPursuitMs) {
            bestPursuitMs = rawResult.totalTimeMs;
            isNewRecord = true;
          }
        } else if (rawResult.victory) {
          if (bestRaceTimeMs === null || rawResult.totalTimeMs < bestRaceTimeMs) {
            bestRaceTimeMs = rawResult.totalTimeMs;
            isNewRecord = true;
          }
          if (
            rawResult.bestLapMs !== null &&
            (bestLapTimeMs === null || rawResult.bestLapMs < bestLapTimeMs)
          ) {
            bestLapTimeMs = rawResult.bestLapMs;
          }
        }

        const newRanking: RankingEntry = {
          id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          pilotName: prev.pilotName || 'Piloto',
          mode: rawResult.mode,
          trackId: rawResult.trackId,
          carId: rawResult.carId,
          value: rawResult.mode === 'drift' || rawResult.mode === 'freeroam' ? rawResult.score : rawResult.totalTimeMs,
          wantedLevel: rawResult.wantedLevel,
          position: rawResult.position,
          isPlayer: true,
          createdAt: Date.now(),
        };

        return {
          ...prev,
          coins: prev.coins + rawResult.totalCoinsEarned,
          records: {
            ...prev.records,
            [rawResult.trackId]: {
              bestDriftScore,
              bestRaceTimeMs,
              bestLapTimeMs,
              bestPursuitMs,
            },
          },
          rankings: [newRanking, ...prev.rankings].slice(0, 80),
        };
      });

      setLastResult({ ...rawResult, isNewRecord });
      setScreen('RESULTS');
    },
    [updateSave]
  );

  const handleRequestPause = useCallback(() => {
    setScreen((curr) => {
      if (curr === 'PLAYING') return 'PAUSED';
      if (curr === 'PAUSED') return 'PLAYING';
      return curr;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && screen === 'PAUSED') {
        setScreen('PLAYING');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const handleSelectCar = useCallback(
    (carId: CarBodyId) => {
      soundFX.click();
      updateSave((prev) => ({ ...prev, selectedCar: carId }));
    },
    [updateSave]
  );

  const handleUnlockCar = useCallback(
    (carId: CarBodyId, price: number) => {
      updateSave((prev) => {
        if (prev.unlockedCars.includes(carId) || prev.coins < price) return prev;
        soundFX.buy();
        return {
          ...prev,
          coins: prev.coins - price,
          unlockedCars: [...prev.unlockedCars, carId],
          selectedCar: carId,
        };
      });
    },
    [updateSave]
  );

  const handleCosmetic = useCallback(
    (carId: CarBodyId, cosmeticKey: string, price: number, patch: Partial<CarCustomization>) => {
      updateSave((prev) => {
        if (!prev.unlockedCars.includes(carId)) return prev;
        if (price > 0 && prev.coins < price) return prev;
        if (price > 0) soundFX.buy();
        else soundFX.click();

        const nextUnlocked = { ...prev.unlockedCosmetics };
        if (cosmeticKey) nextUnlocked[cosmeticKey] = true;

        return {
          ...prev,
          coins: prev.coins - price,
          unlockedCosmetics: nextUnlocked,
          customizations: {
            ...prev.customizations,
            [carId]: {
              ...prev.customizations[carId],
              ...patch,
            },
          },
        };
      });
    },
    [updateSave]
  );

  const handleBuyUpgrade = useCallback(
    (carId: CarBodyId, upgradeKey: 'engine' | 'tires' | 'turbo' | 'chassis', price: number) => {
      updateSave((prev) => {
        if (!prev.unlockedCars.includes(carId) || prev.coins < price) return prev;
        const currLvl = prev.customizations[carId].upgrades[upgradeKey];
        if (currLvl >= 3) return prev;
        soundFX.buy();
        return {
          ...prev,
          coins: prev.coins - price,
          customizations: {
            ...prev.customizations,
            [carId]: {
              ...prev.customizations[carId],
              upgrades: {
                ...prev.customizations[carId].upgrades,
                [upgradeKey]: currLvl + 1,
              },
            },
          },
        };
      });
    },
    [updateSave]
  );

  const handleSelectTrack = useCallback(
    (trackId: TrackId) => {
      soundFX.click();
      updateSave((prev) => ({ ...prev, selectedTrack: trackId }));
    },
    [updateSave]
  );

  const handleSelectMode = useCallback(
    (mode: GameMode) => {
      soundFX.click();
      updateSave((prev) => ({ ...prev, selectedMode: mode }));
    },
    [updateSave]
  );

  const handleSelectZone = useCallback(
    (freeroamZone: FreeRoamZoneId) => {
      soundFX.click();
      updateSave((prev) => ({ ...prev, freeroamZone }));
    },
    [updateSave]
  );

  const handleSelectDifficulty = useCallback(
    (freeroamDifficulty: FreeRoamDifficulty) => {
      soundFX.click();
      updateSave((prev) => ({ ...prev, freeroamDifficulty }));
    },
    [updateSave]
  );

  const handleChangePilotName = useCallback(
    (pilotName: string) => {
      updateSave((prev) => ({ ...prev, pilotName }));
    },
    [updateSave]
  );

  // Soundtrack: menu loop outside races, race loop while driving, ducked on pause
  useEffect(() => {
    const unlock = () => {
      soundFX.unlock();
      music.unlock();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    const racing = screen === 'PLAYING' || screen === 'PAUSED';
    music.play(racing && overlayModal === 'none' ? 'race' : 'menu');
    music.setDucked(screen === 'PAUSED');
  }, [screen, overlayModal]);

  const activeTrack =
    save.selectedMode === 'freeroam' ? getFreeRoamTrack(save.freeroamZone) : getTrackById(save.selectedTrack);
  const activeCustom = save.customizations[save.selectedCar];

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#06050B]">
      {/* Isolated 60fps 2.5D Game World Canvas */}
      <GameCanvas
        track={activeTrack}
        carId={save.selectedCar}
        custom={activeCustom}
        mode={save.selectedMode}
        difficulty={save.freeroamDifficulty}
        attractMode={screen === 'TITLE_MENU'}
        paused={screen === 'PAUSED' || screen === 'RESULTS' || overlayModal !== 'none'}
        sessionKey={sessionKey}
        externalTurboRef={externalTurboRef}
        touchInputRef={isTouch ? touchInputRef : undefined}
        finishFreeRoamRef={finishFreeRoamRef}
        onHudUpdate={setHud}
        onFinish={handleFinish}
        onRequestPause={handleRequestPause}
      />

      {/* Title Screen / Main Menu */}
      {screen === 'TITLE_MENU' && overlayModal === 'none' && (
        <MainMenu
          coins={save.coins}
          selectedCar={save.selectedCar}
          custom={activeCustom}
          selectedTrack={save.selectedTrack}
          zoneName={save.selectedMode === 'freeroam' ? FREE_ROAM_ZONES.find((z) => z.id === save.freeroamZone)?.name : undefined}
          selectedMode={save.selectedMode}
          difficulty={save.freeroamDifficulty}
          muted={save.muted}
          onStartRace={startRace}
          onOpenGarage={() => {
            soundFX.click();
            setOverlayModal('garage');
          }}
          onOpenTracks={() => {
            soundFX.click();
            setOverlayModal('tracks');
          }}
          onOpenRanking={() => {
            soundFX.click();
            setOverlayModal('ranking');
          }}
          onToggleMute={toggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {(screen === 'PLAYING' || screen === 'PAUSED') && (
        <RaceHud
          track={activeTrack}
          hud={hud}
          muted={save.muted}
          onPause={() => {
            soundFX.click();
            setScreen('PAUSED');
          }}
          onToggleMute={toggleMute}
          onTurboPress={handleTurboPress}
          touchInputRef={isTouch ? touchInputRef : undefined}
        />
      )}

      {/* Pause Modal */}
      {screen === 'PAUSED' && overlayModal === 'none' && (
        <PauseModal
          isFreeRoam={save.selectedMode === 'freeroam'}
          onResume={() => {
            soundFX.click();
            setScreen('PLAYING');
          }}
          onFinishSession={() => {
            soundFX.click();
            finishFreeRoamRef.current?.();
          }}
          onRestart={startRace}
          onMainMenu={() => {
            soundFX.click();
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {/* Post-Race / Pursuit / Drift Results Modal */}
      {screen === 'RESULTS' && lastResult && overlayModal === 'none' && (
        <ResultsModal
          result={lastResult}
          totalBankCoins={save.coins}
          onPlayAgain={startRace}
          onOpenGarage={() => {
            soundFX.click();
            setOverlayModal('garage');
          }}
          onOpenTracks={() => {
            soundFX.click();
            setOverlayModal('tracks');
          }}
          onOpenRanking={() => {
            soundFX.click();
            setOverlayModal('ranking');
          }}
          onMainMenu={() => {
            soundFX.click();
            setLastResult(null);
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {/* 5-Car Garage & Customization Modal */}
      {overlayModal === 'garage' && (
        <GarageModal
          save={save}
          onClose={() => {
            soundFX.click();
            setOverlayModal('none');
          }}
          onSelectCar={handleSelectCar}
          onUnlockCar={handleUnlockCar}
          onPurchaseOrApplyCosmetic={handleCosmetic}
          onBuyUpgrade={handleBuyUpgrade}
          onRaceNow={startRace}
        />
      )}

      {/* 4-District Track & 3-Mode Select Modal */}
      {overlayModal === 'tracks' && (
        <TrackSelectModal
          save={save}
          onSelectTrack={handleSelectTrack}
          onSelectMode={handleSelectMode}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectZone={handleSelectZone}
          onClose={() => {
            soundFX.click();
            setOverlayModal('none');
          }}
          onStartRace={startRace}
        />
      )}

      {/* Persistent Leaderboard / Ranking Modal */}
      {overlayModal === 'ranking' && (
        <RankingModal
          save={save}
          initialMode={lastResult?.mode ?? save.selectedMode}
          onChangePilotName={handleChangePilotName}
          onClose={() => {
            soundFX.click();
            setOverlayModal('none');
          }}
        />
      )}
      {isTouch && <RotateDeviceOverlay />}
    </main>
  );
}
