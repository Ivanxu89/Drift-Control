import { PointerEvent as ReactPointerEvent, MutableRefObject, useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import { buzz, TouchInput } from '../game/touch';

interface TouchControlsProps {
  inputRef: MutableRefObject<TouchInput>;
  turbo: number;
  turboActive: boolean;
  onTurboPress: (pressed: boolean) => void;
}

const WHEEL_MAX_DEG = 110;
const DEADZONE = 0.1;

/** Sport steering wheel: touch anywhere on it and slide sideways (or around the rim) to steer */
function SteeringWheel({ inputRef }: { inputRef: MutableRefObject<TouchInput> }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const pointerId = useRef<number | null>(null);
  const [steer, setSteer] = useState(0);
  const [held, setHeld] = useState(false);

  const update = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    let v = (clientX - cx) / (r.width * 0.38);
    v = Math.max(-1, Math.min(1, v));
    if (Math.abs(v) < DEADZONE) v = 0;
    else v = Math.sign(v) * ((Math.abs(v) - DEADZONE) / (1 - DEADZONE));
    inputRef.current.steer = v;
    setSteer(v);
  };

  const release = () => {
    pointerId.current = null;
    inputRef.current.steer = 0;
    setSteer(0);
    setHeld(false);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerId.current !== null) return;
    pointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setHeld(true);
    buzz(8);
    update(e.clientX);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId === pointerId.current) update(e.clientX);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId === pointerId.current) release();
  };

  const deg = steer * WHEEL_MAX_DEG;

  return (
    <div
      ref={ref}
      role="slider"
      aria-label="Volante"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round(steer * 100)}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      className="pointer-events-auto relative touch-none select-none w-[min(42vh,190px)] h-[min(42vh,190px)]"
      style={{ WebkitTouchCallout: 'none' }}
    >
      {/* glow under the wheel */}
      <div
        className="absolute inset-[8%] rounded-full transition-opacity duration-150"
        style={{
          background: 'radial-gradient(circle, rgba(46,230,214,0.28), rgba(46,230,214,0) 70%)',
          opacity: held ? 1 : 0.35,
        }}
      />
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
        style={{
          transform: `rotate(${deg}deg)`,
          transition: held ? 'transform 40ms linear' : 'transform 260ms cubic-bezier(.2,1.4,.4,1)',
        }}
      >
        <defs>
          <linearGradient id="dc-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3A3946" />
            <stop offset="0.5" stopColor="#17161F" />
            <stop offset="1" stopColor="#0B0A11" />
          </linearGradient>
          <linearGradient id="dc-spoke" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4B4A58" />
            <stop offset="1" stopColor="#1C1B25" />
          </linearGradient>
          <radialGradient id="dc-hub" cx="0.4" cy="0.35" r="0.8">
            <stop offset="0" stopColor="#2B2A36" />
            <stop offset="1" stopColor="#0E0D14" />
          </radialGradient>
        </defs>
        {/* Rim: flat-bottom sport wheel */}
        <path
          d="M100 14 A86 86 0 0 1 178 140 L160 166 Q100 184 40 166 L22 140 A86 86 0 0 1 100 14 Z"
          fill="none"
          stroke="url(#dc-rim)"
          strokeWidth="22"
          strokeLinejoin="round"
        />
        {/* Alcantara grip zones */}
        <path d="M30 70 A80 80 0 0 1 58 30" fill="none" stroke="#FF2E88" strokeOpacity="0.55" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 5" />
        <path d="M170 70 A80 80 0 0 0 142 30" fill="none" stroke="#FF2E88" strokeOpacity="0.55" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 5" />
        {/* Rim highlight */}
        <path d="M34 72 A72 72 0 0 1 166 72" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="3" strokeLinecap="round" />
        {/* 12 o'clock marker */}
        <rect x="93" y="3" width="14" height="22" rx="3" fill="#2EE6D6" />
        {/* Spokes */}
        <path d="M24 104 L76 92 L76 114 L28 124 Z" fill="url(#dc-spoke)" stroke="rgba(255,255,255,0.08)" />
        <path d="M176 104 L124 92 L124 114 L172 124 Z" fill="url(#dc-spoke)" stroke="rgba(255,255,255,0.08)" />
        <path d="M86 128 L114 128 L120 170 L80 170 Z" fill="url(#dc-spoke)" stroke="rgba(255,255,255,0.08)" />
        {/* Paddle buttons */}
        <circle cx="48" cy="108" r="5" fill="#2EE6D6" opacity="0.8" />
        <circle cx="152" cy="108" r="5" fill="#FF2E88" opacity="0.8" />
        {/* Hub */}
        <circle cx="100" cy="104" r="30" fill="url(#dc-hub)" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
        <circle cx="100" cy="104" r="22" fill="none" stroke="#2EE6D6" strokeOpacity="0.35" strokeWidth="1.5" />
        <text
          x="100"
          y="111"
          textAnchor="middle"
          fontFamily="'Chakra Petch', sans-serif"
          fontWeight="700"
          fontStyle="italic"
          fontSize="20"
          fill="#FFFFFF"
        >
          DC
        </text>
      </svg>
    </div>
  );
}

type PedalKind = 'gas' | 'brake';

function Pedal({ kind, inputRef }: { kind: PedalKind; inputRef: MutableRefObject<TouchInput> }) {
  const [pressed, setPressed] = useState(false);
  const ids = useRef(new Set<number>());
  const isGas = kind === 'gas';
  const color = isGas ? '#2EE6D6' : '#FF2E88';

  const set = (v: boolean) => {
    if (isGas) inputRef.current.gas = v;
    else inputRef.current.brake = v;
    setPressed(v);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    ids.current.add(e.pointerId);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (!pressed) buzz(isGas ? 10 : 18);
    set(true);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    ids.current.delete(e.pointerId);
    if (ids.current.size === 0) set(false);
  };

  const w = isGas ? 'w-[min(17vh,78px)]' : 'w-[min(21vh,96px)]';
  const h = isGas ? 'h-[min(38vh,150px)]' : 'h-[min(27vh,108px)]';

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        role="button"
        aria-label={isGas ? 'Acelerar' : 'Frenar'}
        aria-pressed={pressed}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onLostPointerCapture={onUp}
        className={`pointer-events-auto touch-none select-none relative ${w} ${h}`}
        style={{ perspective: '320px', WebkitTouchCallout: 'none' }}
      >
        <div
          className="absolute inset-0 rounded-[14px] transition-all duration-75"
          style={{
            transformOrigin: '50% 100%',
            transform: pressed ? 'rotateX(24deg) translateY(4px) scale(0.97)' : 'rotateX(6deg)',
            background:
              'linear-gradient(180deg, #4A4956 0%, #24232D 18%, #16151D 82%, #0C0B11 100%)',
            border: `2px solid ${pressed ? color : 'rgba(255,255,255,0.16)'}`,
            boxShadow: pressed
              ? `0 0 26px ${color}AA, inset 0 0 18px ${color}55`
              : '0 10px 18px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.18)',
          }}
        >
          {/* rubber grip ridges */}
          <div
            className="absolute inset-x-[14%] top-[12%] bottom-[22%] rounded-md"
            style={{
              background: `repeating-linear-gradient(180deg, rgba(0,0,0,0.55) 0 5px, rgba(255,255,255,0.07) 5px 8px)`,
              boxShadow: 'inset 0 0 6px rgba(0,0,0,0.8)',
            }}
          />
          {/* accent bar */}
          <div
            className="absolute inset-x-[14%] bottom-[9%] h-[5%] min-h-[4px] rounded-full transition-opacity"
            style={{ background: color, opacity: pressed ? 1 : 0.55, boxShadow: `0 0 10px ${color}` }}
          />
          {/* bolts */}
          {['top-[5%] left-[8%]', 'top-[5%] right-[8%]'].map((pos) => (
            <span key={pos} className={`absolute ${pos} w-1.5 h-1.5 rounded-full bg-white/30`} />
          ))}
        </div>
      </div>
      <div className="flex flex-col items-center leading-none pointer-events-none">
        <span className="font-display text-[10px] font-bold tracking-[0.18em]" style={{ color: pressed ? color : '#CBD5E1' }}>
          {isGas ? 'ACELERAR' : 'FRENAR'}
        </span>
        <span className="short:hidden font-jp text-[8px] tracking-widest text-slate-500 mt-0.5">{isGas ? 'アクセル' : 'ブレーキ'}</span>
      </div>
    </div>
  );
}

export function TouchSteering({ inputRef }: { inputRef: MutableRefObject<TouchInput> }) {
  return <SteeringWheel inputRef={inputRef} />;
}

export function TouchPedals({ inputRef, turbo, turboActive, onTurboPress }: TouchControlsProps) {
  const turboRef = useRef(onTurboPress);
  turboRef.current = onTurboPress;
  // Mark touch control as active while mounted; reset everything when leaving the race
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
    <div className="flex items-end gap-3">
      <div className="flex flex-col items-center gap-3">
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
          className={`pointer-events-auto touch-none grid place-items-center w-[min(17vh,66px)] h-[min(17vh,66px)] rounded-full font-display font-bold italic select-none transition-all duration-100 ${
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
        <Pedal kind="brake" inputRef={inputRef} />
      </div>
      <Pedal kind="gas" inputRef={inputRef} />
    </div>
  );
}
