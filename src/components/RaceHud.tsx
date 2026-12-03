import { ReactNode } from 'react';
import { Coins, Pause, Shield, Siren, Volume2, VolumeX, Zap } from 'lucide-react';
import { HudSnapshot, TrackData } from '../game/types';
import { MutableRefObject } from 'react';
import { TouchInput } from '../game/touch';
import { TouchArrow, TouchNitro } from './TouchControls';

interface RaceHudProps {
  track: TrackData;
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onTurboPress: (pressed: boolean) => void;
  /** When set, the HUD shows the mobile steering wheel and pedals */
  touchInputRef?: MutableRefObject<TouchInput>;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((ms % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function Stat({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="hud-label">{label}</div>
      <div className="font-display font-bold leading-none tabular-nums mt-1">{children}</div>
    </div>
  );
}

const Divider = ({ className = '' }: { className?: string }) => (
  <div className={`h-9 w-px bg-gradient-to-b from-transparent via-white/20 to-transparent ${className}`} />
);

function Shields({ lives, maxLives, className = '' }: { lives: number; maxLives: number; className?: string }) {
  return (
    <div className={`flex items-center gap-1 ${className}`} aria-label={`Escudos ${lives} de ${maxLives}`}>
      {Array.from({ length: maxLives }).map((_, idx) => (
        <Shield
          key={idx}
          className={`w-4 h-4 transition-colors ${idx < lives ? 'text-[#2EE6D6] fill-[#2EE6D6]/30' : 'text-white/15'}`}
        />
      ))}
    </div>
  );
}

/** 240° arc speedometer with turbo ring */
function Speedometer({ speed, turbo, turboActive }: { speed: number; turbo: number; turboActive: boolean }) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const arc = C * (240 / 360);
  const speedFrac = Math.min(1, speed / 360);
  const turboFrac = Math.min(1, turbo / 100);
  const R2 = 44;
  const C2 = 2 * Math.PI * R2;
  const arc2 = C2 * (240 / 360);
  return (
    <div className="relative w-[136px] h-[136px]">
      <svg viewBox="0 0 136 136" className="absolute inset-0 w-full h-auto" style={{ transform: 'rotate(150deg)' }}>
        <defs>
          <linearGradient id="spdGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2EE6D6" />
            <stop offset="100%" stopColor="#FF2E88" />
          </linearGradient>
        </defs>
        <circle cx="68" cy="68" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" strokeDasharray={`${arc} ${C}`} strokeLinecap="round" />
        <circle
          cx="68"
          cy="68"
          r={R}
          fill="none"
          stroke="url(#spdGrad)"
          strokeWidth="7"
          strokeDasharray={`${arc * speedFrac} ${C}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 120ms linear', filter: 'drop-shadow(0 0 6px rgba(46,230,214,0.6))' }}
        />
        <circle cx="68" cy="68" r={R2} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3" strokeDasharray={`${arc2} ${C2}`} />
        <circle
          cx="68"
          cy="68"
          r={R2}
          fill="none"
          stroke={turboActive ? '#FFC83D' : '#7DF9EE'}
          strokeWidth="3"
          strokeDasharray={`${arc2 * turboFrac} ${C2}`}
          style={{ transition: 'stroke-dasharray 120ms linear' }}
        />
      </svg>
      <div className="absolute inset-x-0 top-[42px] text-center">
        <div className="font-display text-4xl font-bold italic text-white tabular-nums leading-none">{speed}</div>
        <div className="hud-label mt-1">km/h</div>
        <div className={`mt-1 text-[10px] font-display font-bold tabular-nums ${turboActive ? 'text-[#FFC83D]' : 'text-[#7DF9EE]'}`}>
          NITRO {turbo}%
        </div>
      </div>
    </div>
  );
}

export function RaceHud({ track, hud, muted, onPause, onToggleMute, onTurboPress, touchInputRef }: RaceHudProps) {
  const b = track.bounds;
  const bw = Math.max(1, b.maxX - b.minX);
  const bh = Math.max(1, b.maxY - b.minY);
  const miniPath = track.points
    .filter((_, idx) => idx % 5 === 0)
    .map((p) => {
      const nx = ((p.x - b.minX) / bw) * 76 + 7;
      const ny = ((p.y - b.minY) / bh) * 56 + 7;
      return `${nx.toFixed(1)},${ny.toFixed(1)}`;
    })
    .join(' ');

  const px = hud.playerNormPos.x * 76 + 7;
  const py = hud.playerNormPos.y * 56 + 7;
  const showCombo = hud.phase === 'active' && hud.isDrifting && hud.driftCombo > 0;

  return (
    <div
      className={`absolute inset-0 z-10 flex flex-col justify-between pointer-events-none ${touchInputRef ? 'p-2' : 'p-3 md:p-5'}`}
      style={
        touchInputRef
          ? {
              paddingLeft: 'max(10px, env(safe-area-inset-left))',
              paddingRight: 'max(10px, env(safe-area-inset-right))',
              paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
            }
          : undefined
      }
    >
      {/* Top bar */}
      <div className="flex items-start justify-between gap-3">
        <div className="glass cut flex items-center gap-4 pl-4 pr-5 py-2.5 text-white">
          {hud.mode === 'drift' && (
            <>
              <Stat label="Tiempo">
                <span className={`text-3xl ${hud.timeLeft <= 8 ? 'text-[#FF4D6D] glow-sakura' : ''}`}>{Math.ceil(hud.timeLeft)}s</span>
              </Stat>
              <Divider />
              <Shields lives={hud.lives} maxLives={hud.maxLives} />
            </>
          )}

          {hud.mode === 'race' && (
            <>
              <Stat label="Posición">
                <span className="text-4xl italic text-[#FF2E88] glow-sakura">{hud.position}</span>
                <span className="text-base text-slate-400">/{hud.totalRacers}</span>
              </Stat>
              <Divider />
              <Stat label="Vuelta">
                <span className="text-3xl">
                  {hud.currentLap}
                  <span className="text-base text-slate-400">/{hud.totalLaps}</span>
                </span>
              </Stat>
              <Divider className="hidden sm:block" />
              <Stat label="Crono" className="hidden sm:block">
                <span className="text-2xl text-[#2EE6D6]">{formatClock(hud.elapsedMs)}</span>
              </Stat>
            </>
          )}

          {hud.mode === 'pursuit' && (
            <>
              <Stat label="Supervivencia">
                <span className="text-3xl">{formatClock(hud.elapsedMs)}</span>
              </Stat>
              <Divider />
              <div>
                <div className="hud-label">Búsqueda</div>
                <div className="flex items-center gap-1 mt-1.5">
                  {[1, 2, 3, 4].map((lvl) => (
                    <Siren key={lvl} className={`w-4 h-4 ${lvl <= hud.wantedLevel ? 'text-[#FF4D6D]' : 'text-white/15'}`} />
                  ))}
                </div>
              </div>
              <Divider className="hidden sm:block" />
              <Shields lives={hud.lives} maxLives={hud.maxLives} className="hidden sm:flex" />
            </>
          )}

          {hud.mode === 'freeroam' && (
            <>
              <Stat label="Estado policial">
                <span
                  className={`text-xl ${
                    hud.wantedState === 'chased'
                      ? 'text-[#FF4D6D]'
                      : hud.wantedState === 'evading'
                      ? 'text-[#7CFFB2]'
                      : 'text-[#2EE6D6]'
                  }`}
                >
                  {hud.wantedState === 'chased'
                    ? '¡TE PERSIGUEN!'
                    : hud.wantedState === 'evading'
                    ? `DESPISTANDO ${hud.evadeProgress}%`
                    : 'PATRULLA'}
                </span>
              </Stat>
              <Divider />
              <Stat label="Evadidas">
                <span className="text-3xl text-[#7CFFB2]">{hud.evadedCount}</span>
              </Stat>
              <Divider className="hidden sm:block" />
              <Shields lives={hud.lives} maxLives={hud.maxLives} className="hidden sm:flex" />
            </>
          )}
        </div>

        <div className="flex items-start gap-2">
          <div className="glass cut flex items-center gap-4 pl-5 pr-4 py-2.5">
            <Stat label="Puntos" className="text-right">
              <span className="text-3xl text-white">{hud.score.toLocaleString('es-ES')}</span>
            </Stat>
            <Divider />
            <div className="flex items-center gap-1.5 font-display text-base font-bold text-[#FFC83D] tabular-nums">
              <Coins className="w-4 h-4" />+{hud.coinsEarned}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className="glass cut-sm pointer-events-auto grid place-items-center w-11 h-11 text-slate-200 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5 text-[#2EE6D6]" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar partida"
            className="glass cut-sm pointer-events-auto grid place-items-center w-11 h-11 text-slate-200 hover:text-white cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center: countdown / banner / drift combo / arrest bars */}
      <div className="flex flex-col items-center justify-center gap-3">
        {hud.phase === 'countdown' && (
          <div key={hud.countdownVal} className="relative grid place-items-center w-44 h-44 short:w-32 short:h-32">
            <div className="countdown-ring absolute inset-0 rounded-full border-4 border-[#FF2E88]" />
            <div className="absolute inset-4 rounded-full border border-white/15 glass" />
            <div className="relative font-display text-8xl short:text-6xl font-bold italic text-white glow-sakura tabular-nums anim-in">
              {hud.countdownVal}
            </div>
          </div>
        )}
        {hud.phase === 'active' && hud.bannerText && (
          <div
            className="anim-in font-display text-3xl md:text-5xl font-bold italic tracking-wide px-6 py-1"
            style={{ color: hud.bannerColor, textShadow: `0 0 24px ${hud.bannerColor}99, 0 4px 0 #040308` }}
          >
            {hud.bannerText}
          </div>
        )}
        {showCombo && (
          <div className="flex flex-col items-center">
            <div className="font-jp text-xs font-bold tracking-[0.4em] text-[#FF7AB5]">ドリフト</div>
            <div className="font-display text-4xl md:text-5xl font-bold italic text-white glow-sakura tabular-nums leading-none">
              +{hud.driftCombo.toLocaleString('es-ES')}
            </div>
            {hud.driftMultiplier > 1 && (
              <div className="mt-1 px-2.5 py-0.5 rounded-full bg-[#FFC83D] text-[#1A1200] font-display text-sm font-bold">
                x{Number.isInteger(hud.driftMultiplier) ? hud.driftMultiplier : hud.driftMultiplier.toFixed(1)}
              </div>
            )}
          </div>
        )}
        {(hud.mode === 'pursuit' || hud.mode === 'freeroam') && hud.arrestProgress > 8 && (
          <div className="glass cut-sm w-64 px-3 py-2 border-[#FF4D6D]/70 text-center">
            <div className="text-[11px] font-display font-bold tracking-widest text-[#FF4D6D] mb-1 tabular-nums">
              ¡DETENCIÓN EN CURSO! {hud.arrestProgress}%
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-[#FF4D6D] transition-all duration-100" style={{ width: `${hud.arrestProgress}%` }} />
            </div>
          </div>
        )}
        {hud.mode === 'freeroam' && hud.wantedState === 'evading' && hud.arrestProgress <= 8 && (
          <div className="glass cut-sm w-64 px-3 py-2 border-[#7CFFB2]/60 text-center">
            <div className="text-[11px] font-display font-bold tracking-widest text-[#7CFFB2] mb-1 tabular-nums">
              FUERA DE VISTA · {hud.evadeProgress}%
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-[#7CFFB2] transition-all duration-100" style={{ width: `${hud.evadeProgress}%` }} />
            </div>
          </div>
        )}
      </div>

      {!touchInputRef && (
      <div className="flex items-end justify-between gap-3">
        <div className="hidden sm:block glass cut p-2.5">
          <div className="hud-label mb-1 px-0.5">Mapa</div>
          <svg viewBox="0 0 90 70" className="w-[120px] h-[94px]">
            {hud.mode === 'freeroam' ? (
              track.cityGrid.streetCoords.map((c, idx) => {
                const gb = track.cityGrid.bounds;
                const gw = Math.max(1, gb.maxX - gb.minX);
                const gh = Math.max(1, gb.maxY - gb.minY);
                const nx = ((c - gb.minX) / gw) * 76 + 7;
                const ny = ((c - gb.minY) / gh) * 56 + 7;
                return (
                  <g key={idx}>
                    <line x1={7} y1={ny} x2={83} y2={ny} stroke="rgba(255,255,255,0.18)" strokeWidth="1.6" />
                    <line x1={nx} y1={7} x2={nx} y2={63} stroke="rgba(255,255,255,0.18)" strokeWidth="1.6" />
                  </g>
                );
              })
            ) : (
              <>
                <polygon points={miniPath} fill="none" stroke="rgba(46,230,214,0.18)" strokeWidth="7" strokeLinejoin="round" />
                <polygon points={miniPath} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" strokeLinejoin="round" />
              </>
            )}
            {hud.npcDots.map((dot, idx) => (
              <circle
                key={idx}
                cx={dot.x * 76 + 7}
                cy={dot.y * 56 + 7}
                r={dot.kind === 'police' ? 3.4 : dot.kind === 'rival' ? 3.1 : 2}
                fill={
                  dot.kind === 'police'
                    ? dot.alerted === false
                      ? '#38BDF8'
                      : '#FF4D6D'
                    : dot.kind === 'rival'
                    ? '#FFC83D'
                    : '#94A3B8'
                }
              />
            ))}
            <circle cx={px} cy={py} r="6" fill="#FF2E88" opacity="0.35" />
            <circle cx={px} cy={py} r="3.6" fill="#FF2E88" stroke="#fff" strokeWidth="1.2" />
          </svg>
        </div>

        <div className="ml-auto flex items-end gap-3">
          <div className="glass rounded-full p-1.5">
            <Speedometer speed={hud.speedKmh} turbo={hud.turbo} turboActive={hud.turboActive} />
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onTurboPress(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onTurboPress(false);
            }}
            onPointerLeave={() => onTurboPress(false)}
            onPointerCancel={() => onTurboPress(false)}
            aria-label="Turbo"
            className={`pointer-events-auto grid place-items-center w-[84px] h-[84px] rounded-full font-display font-bold italic cursor-pointer select-none transition-all duration-100 ${
              hud.turboActive
                ? 'bg-gradient-to-br from-[#FFC83D] to-[#FF8A3D] text-[#1A1200] scale-95 shadow-[0_0_32px_rgba(255,200,61,0.7)]'
                : hud.turbo > 8
                ? 'btn-primary text-white'
                : 'glass text-slate-500'
            }`}
          >
            <span className="flex flex-col items-center leading-none">
              <Zap className="w-6 h-6 fill-current mb-1" />
              <span className="text-sm tracking-wider">NITRO</span>
            </span>
          </button>
        </div>
      </div>
      )}
      {touchInputRef && <div aria-hidden="true" className="h-[34vh] shrink-0" />}
      {/* Mobile controls: left arrow · speedometer · nitro + right arrow (the car accelerates on its own) */}
      {touchInputRef && (
        <div
          className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2"
          style={{
            paddingLeft: 'max(12px, env(safe-area-inset-left))',
            paddingRight: 'max(12px, env(safe-area-inset-right))',
            paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
          }}
        >
          <TouchArrow side="left" inputRef={touchInputRef} />
          <div className="glass rounded-full p-1 origin-bottom scale-[0.62] -mb-6">
            <Speedometer speed={hud.speedKmh} turbo={hud.turbo} turboActive={hud.turboActive} />
          </div>
          <div className="flex items-end gap-3">
            <TouchNitro inputRef={touchInputRef} turbo={hud.turbo} turboActive={hud.turboActive} onTurboPress={onTurboPress} />
            <TouchArrow side="right" inputRef={touchInputRef} />
          </div>
        </div>
      )}
    </div>
  );
}
