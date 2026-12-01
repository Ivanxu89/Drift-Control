import { Coins, Pause, Shield, Siren, Volume2, VolumeX, Zap } from 'lucide-react';
import { HudSnapshot, TrackData } from '../game/types';

interface RaceHudProps {
  track: TrackData;
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onTurboPress: (pressed: boolean) => void;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((ms % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function RaceHud({
  track,
  hud,
  muted,
  onPause,
  onToggleMute,
  onTurboPress,
}: RaceHudProps) {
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

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-3 md:p-5 pointer-events-none">
      {/* Top Perimeter Bar */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Mode-specific Status Cluster */}
        <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#0B1120]/90 border border-white/12">
          {hud.mode === 'drift' && (
            <>
              <div>
                <div className="text-[11px] font-semibold text-slate-400">TIEMPO</div>
                <div
                  className={`font-display text-3xl font-extrabold leading-none tabular-nums ${
                    hud.timeLeft <= 8 ? 'text-[#FB7185]' : 'text-white'
                  }`}
                >
                  {Math.ceil(hud.timeLeft)}s
                </div>
              </div>
              <div className="h-8 w-px bg-white/12" />
              <div className="flex items-center gap-1" aria-label={`Escudos ${hud.lives} de ${hud.maxLives}`}>
                {Array.from({ length: hud.maxLives }).map((_, idx) => (
                  <Shield
                    key={idx}
                    className={`w-4 h-4 ${
                      idx < hud.lives ? 'text-[#22D3EE] fill-[#22D3EE]/30' : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          {hud.mode === 'race' && (
            <div className="flex items-center gap-4">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">POSICIÓN</div>
                <div className="font-display text-3xl font-extrabold leading-none text-[#F5B82E] tabular-nums">
                  {hud.position}<span className="text-base text-slate-400">/{hud.totalRacers}</span>
                </div>
              </div>
              <div className="h-8 w-px bg-white/12" />
              <div>
                <div className="text-[11px] font-semibold text-slate-400">VUELTA</div>
                <div className="font-display text-3xl font-extrabold leading-none text-white tabular-nums">
                  {hud.currentLap}/{hud.totalLaps}
                </div>
              </div>
              <div className="h-8 w-px bg-white/12 hidden sm:block" />
              <div className="hidden sm:block">
                <div className="text-[11px] font-semibold text-slate-400">CRONO</div>
                <div className="font-display text-2xl font-bold leading-none text-[#22D3EE] tabular-nums">
                  {formatClock(hud.elapsedMs)}
                </div>
              </div>
            </div>
          )}

          {hud.mode === 'pursuit' && (
            <div className="flex items-center gap-3.5">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">SUPERVIVENCIA</div>
                <div className="font-display text-3xl font-extrabold leading-none text-white tabular-nums">
                  {formatClock(hud.elapsedMs)}
                </div>
              </div>
              <div className="h-8 w-px bg-white/12" />
              <div>
                <div className="text-[11px] font-semibold text-slate-400">BÚSQUEDA</div>
                <div className="flex items-center gap-1 mt-0.5">
                  {[1, 2, 3, 4].map((lvl) => (
                    <Siren
                      key={lvl}
                      className={`w-4 h-4 ${
                        lvl <= hud.wantedLevel ? 'text-[#FB7185]' : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="h-8 w-px bg-white/12 hidden sm:block" />
              <div className="hidden sm:flex items-center gap-1" aria-label={`Escudos ${hud.lives} de ${hud.maxLives}`}>
                {Array.from({ length: hud.maxLives }).map((_, idx) => (
                  <Shield
                    key={idx}
                    className={`w-4 h-4 ${
                      idx < hud.lives ? 'text-[#22D3EE] fill-[#22D3EE]/30' : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
          {hud.mode === 'freeroam' && (
            <div className="flex items-center gap-3.5">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">ESTADO POLICIAL</div>
                <div
                  className={`font-display text-2xl font-extrabold leading-none ${
                    hud.wantedState === 'chased'
                      ? 'text-[#FB7185]'
                      : hud.wantedState === 'evading'
                      ? 'text-[#34D399]'
                      : 'text-[#22D3EE]'
                  }`}
                >
                  {hud.wantedState === 'chased'
                    ? '¡TE PERSIGUEN!'
                    : hud.wantedState === 'evading'
                    ? `DESPISTANDO ${hud.evadeProgress}%`
                    : 'PATRULLA'}
                </div>
              </div>
              <div className="h-8 w-px bg-white/12" />
              <div>
                <div className="text-[11px] font-semibold text-slate-400">EVADIDAS</div>
                <div className="font-display text-3xl font-extrabold leading-none text-[#34D399] tabular-nums">
                  {hud.evadedCount}
                </div>
              </div>
              <div className="h-8 w-px bg-white/12 hidden sm:block" />
              <div className="hidden sm:flex items-center gap-1" aria-label={`Escudos ${hud.lives} de ${hud.maxLives}`}>
                {Array.from({ length: hud.maxLives }).map((_, idx) => (
                  <Shield
                    key={idx}
                    className={`w-4 h-4 ${
                      idx < hud.lives ? 'text-[#22D3EE] fill-[#22D3EE]/30' : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Score / Coins + Controls */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-4 px-3.5 py-2.5 rounded-xl bg-[#0B1120]/90 border border-white/12">
            <div className="text-right">
              <div className="text-[11px] font-semibold text-slate-400">PUNTOS</div>
              <div className="font-display text-3xl font-extrabold leading-none text-[#F5B82E] tabular-nums">
                {hud.score.toLocaleString('es-ES')}
              </div>
            </div>
            <div className="h-8 w-px bg-white/12" />
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-100 tabular-nums">
              <Coins className="w-4 h-4 text-[#F5B82E]" />
              <span>+{hud.coinsEarned}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className="pointer-events-auto p-3 rounded-xl bg-[#0B1120]/90 border border-white/12 text-slate-200 hover:border-white/30 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            {muted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5 text-[#22D3EE]" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar partida"
            className="pointer-events-auto p-3 rounded-xl bg-[#0B1120]/90 border border-white/12 text-slate-200 hover:border-white/30 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center Countdown, Event Banner, or Police Arrest Bar */}
      <div className="flex flex-col items-center justify-center gap-3">
        {hud.phase === 'countdown' && (
          <div
            className="font-display text-8xl font-extrabold italic text-[#F5B82E] tabular-nums"
            style={{ textShadow: '0 6px 0 #060A14' }}
          >
            {hud.countdownVal}
          </div>
        )}
        {hud.phase === 'active' && hud.bannerText && (
          <div
            className="font-display text-3xl md:text-4xl font-extrabold italic tracking-wide"
            style={{ color: hud.bannerColor, textShadow: '0 4px 0 #060A14' }}
          >
            {hud.bannerText}
          </div>
        )}
        {(hud.mode === 'pursuit' || hud.mode === 'freeroam') && hud.arrestProgress > 8 && (
          <div className="w-56 px-3 py-2 rounded-xl bg-[#0B1120]/95 border border-[#FB7185] text-center">
            <div className="text-[11px] font-bold text-[#FB7185] mb-1 tabular-nums">
              ¡DETENCIÓN EN CURSO! {hud.arrestProgress}%
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#FB7185] transition-all duration-100"
                style={{ width: `${hud.arrestProgress}%` }}
              />
            </div>
          </div>
        )}
        {hud.mode === 'freeroam' && hud.wantedState === 'evading' && hud.arrestProgress <= 8 && (
          <div className="w-60 px-3 py-2 rounded-xl bg-[#0B1120]/95 border border-[#34D399] text-center">
            <div className="text-[11px] font-bold text-[#34D399] mb-1 tabular-nums">
              FUERA DE VISTA · DESPISTANDO {hud.evadeProgress}%
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#34D399] transition-all duration-100"
                style={{ width: `${hud.evadeProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Perimeter Bar: Minimap (with NPC dots!) + Speed & Turbo */}
      <div className="flex items-end justify-between gap-3">
        <div className="hidden sm:block p-2 rounded-xl bg-[#0B1120]/90 border border-white/12">
          <svg viewBox="0 0 90 70" className="w-[90px] h-[70px]">
            {hud.mode === 'freeroam' ? (
              track.cityGrid.streetCoords.map((c, idx) => {
                const gb = track.cityGrid.bounds;
                const gw = Math.max(1, gb.maxX - gb.minX);
                const gh = Math.max(1, gb.maxY - gb.minY);
                const nx = ((c - gb.minX) / gw) * 76 + 7;
                const ny = ((c - gb.minY) / gh) * 56 + 7;
                return (
                  <g key={idx}>
                    <line x1={7} y1={ny} x2={83} y2={ny} stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" />
                    <line x1={nx} y1={7} x2={nx} y2={63} stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" />
                  </g>
                );
              })
            ) : (
              <polygon
                points={miniPath}
                fill="none"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            )}
            {hud.npcDots.map((dot, idx) => (
              <circle
                key={idx}
                cx={dot.x * 76 + 7}
                cy={dot.y * 56 + 7}
                r={dot.kind === 'police' ? '3.4' : dot.kind === 'rival' ? '3.1' : '2.0'}
                fill={
                  dot.kind === 'police'
                    ? dot.alerted === false
                      ? '#38BDF8'
                      : '#FB7185'
                    : dot.kind === 'rival'
                    ? '#F5B82E'
                    : '#94A3B8'
                }
              />
            ))}
            <circle cx={px} cy={py} r="4.2" fill="#22D3EE" stroke="#060A14" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="ml-auto flex items-end gap-2.5">
          <div className="px-3.5 py-2.5 rounded-xl bg-[#0B1120]/90 border border-white/12 min-w-[155px]">
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="font-display text-2xl font-extrabold text-white tabular-nums">
                {hud.speedKmh} <small className="text-xs font-semibold text-slate-400">km/h</small>
              </span>
              <span className="text-[11px] font-bold text-[#22D3EE] tabular-nums">
                TURBO {hud.turbo}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${hud.turbo}%`,
                  backgroundColor: hud.turboActive ? '#F5B82E' : '#22D3EE',
                }}
              />
            </div>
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
            className={`pointer-events-auto flex items-center gap-2 px-4 py-3.5 rounded-xl border font-display text-lg font-extrabold tracking-wide cursor-pointer select-none min-h-[52px] transition-colors duration-100 ${
              hud.turboActive
                ? 'bg-[#F5B82E] border-[#FDE047] text-[#0A0F1C]'
                : hud.turbo > 8
                ? 'bg-[#12223C] border-[#22D3EE] text-[#22D3EE]'
                : 'bg-[#0B1120]/90 border-white/10 text-slate-500'
            }`}
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>TURBO</span>
          </button>
        </div>
      </div>
    </div>
  );
}
