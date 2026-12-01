import { Compass, Flag, Play, ShieldAlert, Timer, Trophy, X } from 'lucide-react';
import { TRACKS } from '../game/tracks';
import { GameMode, SaveState, TrackData, TrackId } from '../game/types';

interface TrackSelectModalProps {
  save: SaveState;
  onSelectTrack: (trackId: TrackId) => void;
  onSelectMode: (mode: GameMode) => void;
  onClose: () => void;
  onStartRace: () => void;
}

function formatMs(ms: number | null): string {
  if (ms === null || ms <= 0) return '--:--.--';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function TrackMinimapSvg({ track, mode }: { track: TrackData; mode: GameMode }) {
  if (mode === 'freeroam') {
    const grid = track.cityGrid;
    const gb = grid.bounds;
    const gw = Math.max(1, gb.maxX - gb.minX);
    const gh = Math.max(1, gb.maxY - gb.minY);
    return (
      <svg viewBox="0 0 160 110" className="w-full h-28 rounded-lg bg-[#090E1B] border border-white/8">
        {grid.streetCoords.map((c, idx) => {
          const nx = ((c - gb.minX) / gw) * 140 + 10;
          const ny = ((c - gb.minY) / gh) * 90 + 10;
          return (
            <g key={idx}>
              <line x1={10} y1={ny} x2={150} y2={ny} stroke={track.theme.neonPrimary} strokeOpacity={0.55} strokeWidth="2.2" />
              <line x1={nx} y1={10} x2={nx} y2={100} stroke={track.theme.neonPrimary} strokeOpacity={0.55} strokeWidth="2.2" />
            </g>
          );
        })}
        <circle cx={80} cy={55} r="4.5" fill="#F5B82E" stroke="#060A14" strokeWidth="1.5" />
      </svg>
    );
  }

  const b = track.bounds;
  const w = Math.max(1, b.maxX - b.minX);
  const h = Math.max(1, b.maxY - b.minY);
  const pathPoints = track.points
    .filter((_, idx) => idx % 3 === 0)
    .map((p) => {
      const nx = ((p.x - b.minX) / w) * 140 + 10;
      const ny = ((p.y - b.minY) / h) * 90 + 10;
      return `${nx.toFixed(1)},${ny.toFixed(1)}`;
    })
    .join(' ');

  const start = track.points[0];
  const sx = ((start.x - b.minX) / w) * 140 + 10;
  const sy = ((start.y - b.minY) / h) * 90 + 10;

  return (
    <svg viewBox="0 0 160 110" className="w-full h-28 rounded-lg bg-[#090E1B] border border-white/8">
      <polygon
        points={pathPoints}
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="10"
        strokeLinejoin="round"
      />
      <polygon
        points={pathPoints}
        fill="none"
        stroke={track.theme.neonPrimary}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx={sx} cy={sy} r="4.5" fill="#F5B82E" stroke="#060A14" strokeWidth="1.5" />
    </svg>
  );
}

export function TrackSelectModal({
  save,
  onSelectTrack,
  onSelectMode,
  onClose,
  onStartRace,
}: TrackSelectModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060A14]/90 p-3 md:p-6">
      <div className="w-full max-w-5xl max-h-[94vh] flex flex-col rounded-2xl bg-[#101829] border border-white/12 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold tracking-wide text-white">
              Circuitos Urbanos y Modos de Juego
            </h2>
            <p className="text-xs text-slate-400">
              Cuatro distritos nocturnos · Modo Libre con tráfico pesado y patrullas, Persecución, Carrera o Derrape
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de pistas"
            className="p-2.5 rounded-lg bg-[#18233B] hover:bg-[#223050] text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Mode Selector Bar */}
        <div className="px-5 py-3.5 bg-[#0C1322] border-b border-white/10 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-300">Modalidad</span>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#121B30] border border-white/10 xl:w-[760px]">
            <button
              type="button"
              onClick={() => onSelectMode('freeroam')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer min-h-[40px] ${
                save.selectedMode === 'freeroam'
                  ? 'bg-[#34D399] text-[#0A0F1C]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Modo Libre</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectMode('pursuit')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer min-h-[40px] ${
                save.selectedMode === 'pursuit'
                  ? 'bg-[#FB7185] text-[#0A0F1C]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Persecución</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectMode('race')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer min-h-[40px] ${
                save.selectedMode === 'race'
                  ? 'bg-[#22D3EE] text-[#0A0F1C]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Flag className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Carrera Rivales</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectMode('drift')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer min-h-[40px] ${
                save.selectedMode === 'drift'
                  ? 'bg-[#F5B82E] text-[#0A0F1C]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Timer className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Derrape (45 s)</span>
            </button>
          </div>
        </div>

        {/* 4 District Cards */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {TRACKS.map((track) => {
            const selected = save.selectedTrack === track.id;
            const rec = save.records[track.id];
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(track.id)}
                className={`flex flex-col justify-between text-left p-4 rounded-xl border transition-colors duration-150 cursor-pointer ${
                  selected
                    ? 'bg-[#17223B] border-[#22D3EE]'
                    : 'bg-[#121A2D] border-white/10 hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="text-xs text-slate-400 mb-0.5">
                        <span>{track.district}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span style={{ color: track.theme.neonPrimary }}>{track.difficulty}</span>
                      </div>
                      <h3 className="font-display text-2xl font-extrabold text-white">
                        {track.name}
                      </h3>
                    </div>
                    {selected && (
                      <span className="text-xs font-bold text-[#22D3EE] whitespace-nowrap">
                        Seleccionada
                      </span>
                    )}
                  </div>

                  <TrackMinimapSvg track={track} mode={save.selectedMode} />

                  <p className="text-xs text-slate-300 leading-relaxed mt-3 mb-4">
                    {track.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#FB7185]" />
                    Escape: <strong className="text-slate-200">{formatMs(rec.bestPursuitMs)}</strong>
                  </span>
                  <span>
                    Carrera: <strong className="text-slate-200">{formatMs(rec.bestRaceTimeMs)}</strong>
                  </span>
                  <span>
                    Derrape: <strong className="text-slate-200">{rec.bestDriftScore.toLocaleString('es-ES')}</strong>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-4 border-t border-white/10 bg-[#0C1322] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-[#18233B] hover:bg-[#223050] text-sm font-semibold text-slate-200 transition-colors duration-150 cursor-pointer min-h-[44px]"
          >
            Volver
          </button>
          <button
            type="button"
            onClick={onStartRace}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#F5B82E] hover:bg-[#FACC15] text-[#0A0F1C] font-display text-xl font-extrabold tracking-wide transition-colors duration-150 cursor-pointer min-h-[44px]"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Correr en esta pista</span>
          </button>
        </div>
      </div>
    </div>
  );
}
