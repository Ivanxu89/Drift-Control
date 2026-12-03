import { PointerEvent as ReactPointerEvent, MutableRefObject, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { buzz, TouchInput } from '../game/touch';

type Side = 'left' | 'right';

/** Which arrows are held right now; steer = right - left */
const held = { left: false, right: false };

function applySteer(inputRef: MutableRefObject<TouchInput>) {
  inputRef.current.steer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
}

/** Big arrow button: hold to turn that way. The car accelerates on its own. */
export function TouchArrow({ side, inputRef }: { side: Side; inputRef: MutableRefObject<TouchInput> }) {
  const [pressed, setPressed] = useState(false);
  const ids = useRef(new Set<number>());
  const isLeft = side === 'left';
  const color = isLeft ? '#2EE6D6' : '#FF2E88';
  const Icon = isLeft ? ChevronLeft : ChevronRight;

  const set = (v: boolean) => {
    held[side] = v;
    applySteer(inputRef);
    setPressed(v);
  };

  // Release on unmount (leaving the race / pause)
  useEffect(
    () => () => {
      held[side] = false;
      applySteer(inputRef);
    },
    [side, inputRef]
  );

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    ids.current.add(e.pointerId);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (!pressed) buzz(10);
    set(true);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    ids.current.delete(e.pointerId);
    if (ids.current.size === 0) set(false);
  };

  return (
    <div
      role="button"
      aria-label={isLeft ? 'Girar a la izquierda' : 'Girar a la derecha'}
      aria-pressed={pressed}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      className="pointer-events-auto touch-none select-none relative grid place-items-center w-[min(34vh,128px)] h-[min(34vh,128px)] rounded-full transition-transform duration-75"
      style={{
        WebkitTouchCallout: 'none',
        transform: pressed ? 'scale(0.93)' : 'scale(1)',
        background: pressed
          ? `radial-gradient(circle at 50% 40%, ${color}55, ${color}22 60%, rgba(6,5,11,0.75))`
          : 'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.10), rgba(6,5,11,0.72) 70%)',
        border: `2px solid ${pressed ? color : 'rgba(255,255,255,0.18)'}`,
        boxShadow: pressed
          ? `0 0 28px ${color}AA, inset 0 0 22px ${color}44`
          : '0 10px 22px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.15)',
        backdropFilter: 'blur(6px)',
      }}
    >
      <Icon
        className="w-[55%] h-[55%]"
        strokeWidth={2.6}
        style={{ color: pressed ? '#FFFFFF' : color, filter: `drop-shadow(0 0 8px ${color}99)` }}
      />
    </div>
  );
}

interface NitroProps {
  inputRef: MutableRefObject<TouchInput>;
  turbo: number;
  turboActive: boolean;
  onTurboPress: (pressed: boolean) => void;
}

/** Nitro button; also marks touch control as active while the race HUD is mounted */
export function TouchNitro({ inputRef, turbo, turboActive, onTurboPress }: NitroProps) {
  const turboRef = useRef(onTurboPress);
  turboRef.current = onTurboPress;
  useEffect(() => {
    const input = inputRef.current;
    input.active = true;
    return () => {
      input.active = false;
      input.steer = 0;
      input.gas = false;
      input.brake = false;
      turboRef.current(false);
    };
  }, [inputRef]);

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        buzz(14);
        onTurboPress(true);
      }}
      onPointerUp={() => onTurboPress(false)}
      onPointerLeave={() => onTurboPress(false)}
      onPointerCancel={() => onTurboPress(false)}
      aria-label="Nitro"
      className={`pointer-events-auto touch-none grid place-items-center w-[min(19vh,72px)] h-[min(19vh,72px)] rounded-full font-display font-bold italic select-none transition-all duration-100 ${
        turboActive
          ? 'bg-gradient-to-br from-[#FFC83D] to-[#FF8A3D] text-[#1A1200] scale-95 shadow-[0_0_28px_rgba(255,200,61,0.7)]'
          : turbo > 8
          ? 'btn-primary text-white'
          : 'glass text-slate-500'
      }`}
    >
      <span className="flex flex-col items-center leading-none">
        <Zap className="w-5 h-5 fill-current mb-0.5" />
        <span className="text-[10px] tracking-wider">NITRO</span>
      </span>
    </button>
  );
}
