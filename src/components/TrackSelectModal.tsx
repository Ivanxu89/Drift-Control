import { Compass, Flag, Play, ShieldAlert, Timer, Trophy, X } from 'lucide-react';
import { FREE_ROAM_ZONES, getFreeRoamTrack, TRACKS } from '../game/tracks';
import { CityMinimap } from './RaceHud';
import { FREEROAM_POLICE_COUNT, FreeRoamDifficulty, FreeRoamZoneId, GameMode, SaveState, TrackData, TrackId } from '../game/types';

const DIFFICULTIES: Array<{ id: FreeRoamDifficulty; label: string; jp: string; color: string }> = [
  { id: 'easy', label: 'Fácil', jp: 'イージー', color: '#7CFFB2' },
  { id: 'medium', label: 'Medio', jp: 'ノーマル', color: '#FFC83D' },
  { id: 'hard', label: 'Difícil', jp: 'ハード', color: '#FF4D6D' },
];

interface TrackSelectModalProps {
  save: SaveState;
  onSelectTrack: (trackId: TrackId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: FreeRoamDifficulty) => void;
  onSelectZone: (zone: FreeRoamZoneId) => void;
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
    return (
      <svg viewBox="0 0 160 110" className="w-full h-28 rounded-lg bg-[#100A17] border border-white/8">
        <CityMinimap track={track} ox={6} oy={6} w={148} h={98} />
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
    <svg viewBox="0 0 160 110" className="w-full h-28 rounded-lg bg-[#100A17] border border-white/8">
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
      <circle cx={sx} cy={sy} r="4.5" fill="#FF2E88" stroke="#0B0711" strokeWidth="1.5" />
    </svg>
  );
}

export function TrackSelectModal({
  save,
  onSelectTrack,
  onSelectMode,
  onSelectDifficulty,
  onSelectZone,
  onClose,
  onStartRace,
}: TrackSelectModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center short:p-1.5 bg-[#0B0711]/90 backdrop-blur-sm p-3 md:p-6">
      <div className="w-full max-w-5xl max-h-[94vh] flex flex-col rounded-2xl glass overflow-hidden short:max-h-full short:overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-wide text-white">
              Circuitos Urbanos y Modos de Juego
            </h2>
            <p className="text-xs text-slate-400">
              Siete distritos nocturnos · Modo Libre en una ciudad enorme con rotondas, parques y puerto de montaña, Persecución, Carrera o Derrape
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de pistas"
            className="p-2.5 rounded-lg bg-[#241835] hover:bg-[#312148] text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Mode Selector Bar */}
        <div className="px-5 py-3.5 bg-[#140D1D] border-b border-white/10 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-300">Modalidad</span>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#1C132A] border border-white/10 xl:w-[760px]">
            <button
              type="button"
              onClick={() => onSelectMode('freeroam')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer min-h-[40px] ${
                save.selectedMode === 'freeroam'
                  ? 'bg-[#7CFFB2] text-[#100B18]'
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
                  ? 'bg-[#FF4D6D] text-[#100B18]'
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
                  ? 'bg-[#2EE6D6] text-[#100B18]'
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
                  ? 'bg-[#FF2E88] text-[#FFFFFF]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Timer className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Derrape (45 s)</span>
            </button>
          </div>
        </div>

        {/* Free-roam difficulty: number of patrol cars */}
        {save.selectedMode === 'freeroam' && (
          <div className="px-5 py-3.5 bg-[#140D1D] border-b border-white/10 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-300">Dificultad del Modo Libre</span>
              <p className="text-[11px] text-slate-500">Cuantas más patrullas, más difícil escapar</p>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#1C132A] border border-white/10 xl:w-[760px]" role="radiogroup" aria-label="Dificultad del Modo Libre">
              {DIFFICULTIES.map((d) => {
                const active = save.freeroamDifficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onSelectDifficulty(d.id)}
                    className={`flex flex-col items-center justify-center py-2 px-3 rounded-lg transition-colors duration-150 cursor-pointer min-h-[52px] ${
                      active ? 'text-[#100B18]' : 'text-slate-300 hover:text-white'
                    }`}
                    style={active ? { backgroundColor: d.color } : undefined}
                  >
                    <span className="font-display text-sm font-bold leading-tight">
                      {d.label} <span className="font-jp text-[10px] opacity-70">{d.jp}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {FREEROAM_POLICE_COUNT[d.id]} coches de policía
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Free-roam worlds */}
        {save.selectedMode === 'freeroam' && (
          <div className="flex-1 overflow-y-auto p-5 grid short:flex-none short:overflow-visible grid-cols-1 md:grid-cols-2 gap-4">
            {FREE_ROAM_ZONES.map((z) => {
              const selected = save.freeroamZone === z.id;
              const zt = getFreeRoamTrack(z.id);
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => onSelectZone(z.id)}
                  className={`flex flex-col text-left p-4 rounded-xl border transition-colors duration-150 cursor-pointer ${
                    selected ? 'bg-[#231734] border-[#2EE6D6]' : 'bg-[#1B1228] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="text-xs text-slate-400 mb-0.5">
                        <span className="font-jp">{z.jp}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span style={{ color: zt.theme.neonPrimary }}>{z.tag}</span>
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white">{z.name}</h3>
                    </div>
                    {selected && <span className="text-xs font-bold text-[#2EE6D6] whitespace-nowrap">Seleccionada</span>}
                  </div>
                  <svg viewBox="0 0 160 110" className="w-full h-28 rounded-lg bg-[#100A17] border border-white/8">
                    <CityMinimap track={zt} ox={6} oy={6} w={148} h={98} />
                  </svg>
                  <p className="text-xs text-slate-300 leading-relaxed mt-3">{z.description}</p>
                </button>
              );
            })}
          </div>
        )}

        {/* District Cards */}
        {save.selectedMode !== 'freeroam' && (
        <div className="flex-1 overflow-y-auto p-5 grid short:flex-none short:overflow-visible grid-cols-1 md:grid-cols-2 gap-4">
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
                    ? 'bg-[#231734] border-[#2EE6D6]'
                    : 'bg-[#1B1228] border-white/10 hover:border-white/25'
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
                      <h3 className="font-display text-2xl font-bold text-white">
                        {track.name}
                      </h3>
                    </div>
                    {selected && (
                      <span className="text-xs font-bold text-[#2EE6D6] whitespace-nowrap">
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
                    <Trophy className="w-3.5 h-3.5 text-[#FF4D6D]" />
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
        )}

        {/* Footer CTA */}
        <div className="px-5 py-4 border-t border-white/10 bg-[#140D1D] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-[#241835] hover:bg-[#312148] text-sm font-semibold text-slate-200 transition-colors duration-150 cursor-pointer min-h-[44px]"
          >
            Volver
          </button>
          <button
            type="button"
            onClick={onStartRace}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-primary font-display text-xl font-bold tracking-wide transition-colors duration-150 cursor-pointer min-h-[44px]"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{save.selectedMode === 'freeroam' ? 'Explorar esta zona' : 'Correr en esta pista'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
