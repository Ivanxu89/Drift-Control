import { useEffect, useRef } from 'react';
import { soundFX } from '../game/audio';
import { DriftEngine, InputState } from '../game/engine';
import { TouchInput } from '../game/touch';
import { renderWorld25D } from '../game/renderer';
import { CarBodyId, CarCustomization, FreeRoamDifficulty, GameMode, HudSnapshot, RaceResult, TrackData } from '../game/types';

interface GameCanvasProps {
  track: TrackData;
  carId: CarBodyId;
  custom: CarCustomization;
  mode: GameMode;
  difficulty: FreeRoamDifficulty;
  attractMode: boolean;
  paused: boolean;
  sessionKey: number;
  externalTurboRef: React.MutableRefObject<boolean>;
  touchInputRef?: React.MutableRefObject<TouchInput>;
  finishFreeRoamRef?: React.MutableRefObject<(() => void) | null>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onFinish: (result: RaceResult) => void;
  onRequestPause?: () => void;
}

export function GameCanvas({
  track,
  carId,
  custom,
  mode,
  difficulty,
  attractMode,
  paused,
  sessionKey,
  externalTurboRef,
  touchInputRef,
  finishFreeRoamRef,
  onHudUpdate,
  onFinish,
  onRequestPause,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DriftEngine | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const callbacksRef = useRef({ onHudUpdate, onFinish, onRequestPause });
  callbacksRef.current = { onHudUpdate, onFinish, onRequestPause };

  // Recreate simulation when track/car/mode/sessionKey changes
  useEffect(() => {
    const engine = new DriftEngine(
      track,
      carId,
      custom,
      mode,
      attractMode,
      {
        onHudUpdate: (hud) => callbacksRef.current.onHudUpdate(hud),
        onFinish: (res) => callbacksRef.current.onFinish(res),
      },
      difficulty
    );
    engineRef.current = engine;
    if (finishFreeRoamRef) {
      finishFreeRoamRef.current = () => engine.finishFreeRoam();
    }
    return () => {
      if (finishFreeRoamRef) finishFreeRoamRef.current = null;
    };
  }, [track, carId, custom, mode, difficulty, attractMode, sessionKey, finishFreeRoamRef]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const heldKeys = new Set<string>();
    const activePointers = new Map<number, number>();

    const clearInputs = () => {
      heldKeys.clear();
      activePointers.clear();
      externalTurboRef.current = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (attractMode) return;
      const code = e.code;
      if (code === 'Escape' && !e.repeat) {
        callbacksRef.current.onRequestPause?.();
        return;
      }
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'KeyA' ||
        code === 'KeyD' ||
        code === 'KeyW' ||
        code === 'KeyS' ||
        code === 'Space' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        soundFX.unlock();
        heldKeys.add(code);
        if (code === 'Space' || code.startsWith('Arrow')) {
          e.preventDefault();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.code);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (attractMode || touchInputRef?.current.active) return;
      soundFX.unlock();
      activePointers.set(e.pointerId, e.clientX);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture error
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, e.clientX);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current;
      if (engine) {
        if (!pausedRef.current) {
          const rect = canvas.getBoundingClientRect();
          const midX = rect.left + rect.width / 2;
          let touchLeft = false;
          let touchRight = false;
          for (const px of activePointers.values()) {
            if (px < midX) touchLeft = true;
            else touchRight = true;
          }

          const input: InputState = {
            left: heldKeys.has('ArrowLeft') || heldKeys.has('KeyA') || touchLeft,
            right: heldKeys.has('ArrowRight') || heldKeys.has('KeyD') || touchRight,
            turbo:
              heldKeys.has('Space') ||
              heldKeys.has('ShiftLeft') ||
              heldKeys.has('ShiftRight') ||
              heldKeys.has('KeyW') ||
              heldKeys.has('ArrowUp') ||
              externalTurboRef.current,
            brake: heldKeys.has('KeyS') || heldKeys.has('ArrowDown'),
          };
          const touch = touchInputRef?.current;
          if (touch?.active) {
            const keySteer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
            input.steerAxis = touch.steer !== 0 ? touch.steer : keySteer;
            input.throttle = touch.gas || heldKeys.has('KeyW') || heldKeys.has('ArrowUp') ? 1 : 0;
            input.brake = input.brake || touch.brake;
          }
          engine.update(rawDt, input);
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderWorld25D(ctx, width, height, track, engine.getRenderState());
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, [attractMode, track, externalTurboRef, touchInputRef]);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />
    </div>
  );
}
