import { useState } from 'react';
import { Compass, Flag, ShieldAlert, Timer, Trophy, User, X } from 'lucide-react';
import { getCarEntry } from '../game/catalog';
import { sortRankings } from '../game/storage';
import { getTrackById, TRACKS } from '../game/tracks';
import { GameMode, SaveState, TrackId } from '../game/types';

interface RankingModalProps {
  save: SaveState;
  initialMode?: GameMode;
  onChangePilotName: (name: string) => void;
  onClose: () => void;
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function RankingModal({
  save,
  initialMode = 'pursuit',
  onChangePilotName,
  onClose,
}: RankingModalProps) {
  const [modeFilter, setModeFilter] = useState<GameMode>(initialMode);
  const [trackFilter, setTrackFilter] = useState<'all' | TrackId>('all');
  const [draftName, setDraftName] = useState(save.pilotName);

  const filtered = sortRankings(
    save.rankings.filter(
      (r) => r.mode === modeFilter && (trackFilter === 'all' || r.trackId === trackFilter)
    ),
    modeFilter
  ).slice(0, 15);

  const commitName = () => {
    const clean = draftName.trim().slice(0, 18);
    if (clean) onChangePilotName(clean);
    else setDraftName(save.pilotName);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060A14]/90 p-3 md:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[#101829] border border-white/12 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[#F5B82E]" />
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-extrabold tracking-wide text-white">
                Clasificación Urbana
              </h2>
              <p className="text-xs text-slate-400">
                Mejores tiempos de supervivencia, victorias contra rivales y puntuaciones de derrape
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ranking"
            className="p-2.5 rounded-lg bg-[#18233B] hover:bg-[#223050] text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pilot Name + Filters */}
        <div className="px-5 py-3.5 bg-[#0C1322] border-b border-white/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Mode Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#121B30] border border-white/10">
              <button
                type="button"
                onClick={() => setModeFilter('freeroam')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  modeFilter === 'freeroam'
                    ? 'bg-[#34D399] text-[#0A0F1C]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">Modo Libre</span>
              </button>
              <button
                type="button"
                onClick={() => setModeFilter('pursuit')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  modeFilter === 'pursuit'
                    ? 'bg-[#FB7185] text-[#0A0F1C]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">Persecución</span>
              </button>
              <button
                type="button"
                onClick={() => setModeFilter('race')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  modeFilter === 'race'
                    ? 'bg-[#22D3EE] text-[#0A0F1C]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">Carrera</span>
              </button>
              <button
                type="button"
                onClick={() => setModeFilter('drift')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                  modeFilter === 'drift'
                    ? 'bg-[#F5B82E] text-[#0A0F1C]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">Derrape</span>
              </button>
            </div>

            {/* Editable Pilot Name */}
            <div className="flex items-center gap-2">
              <label htmlFor="pilot-name-input" className="text-xs text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
                <User className="w-3.5 h-3.5 text-[#22D3EE]" />
                Tu nombre:
              </label>
              <input
                id="pilot-name-input"
                type="text"
                maxLength={18}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitName();
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                className="w-36 px-3 py-1.5 rounded-lg bg-[#121B30] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-[#22D3EE]"
              />
            </div>
          </div>

          {/* Track Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTrackFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                trackFilter === 'all'
                  ? 'bg-[#1D2B48] text-white border border-[#22D3EE]/50'
                  : 'bg-[#121A2D] text-slate-400 hover:text-white border border-white/8'
              }`}
            >
              Todos los circuitos
            </button>
            {TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTrackFilter(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  trackFilter === t.id
                    ? 'bg-[#1D2B48] text-white border border-[#22D3EE]/50'
                    : 'bg-[#121A2D] text-slate-400 hover:text-white border border-white/8'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>

        {/* Leaderboard Table */}
        <div className="flex-1 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Aún no hay marcas registradas para este filtro. ¡Sal a la pista para estrenar la tabla!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-semibold text-slate-400">
                    <th className="py-2.5 px-3 w-14">Pos.</th>
                    <th className="py-2.5 px-3">Piloto</th>
                    <th className="py-2.5 px-3">Circuito</th>
                    <th className="py-2.5 px-3">Coche</th>
                    <th className="py-2.5 px-3 text-right">
                      {modeFilter === 'pursuit'
                        ? 'Supervivencia'
                        : modeFilter === 'race'
                        ? 'Tiempo (3 v.)'
                        : 'Puntuación'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-xs md:text-sm">
                  {filtered.map((entry, idx) => {
                    const track = getTrackById(entry.trackId);
                    const car = getCarEntry(entry.carId);
                    return (
                      <tr
                        key={entry.id}
                        className={entry.isPlayer ? 'bg-[#182846]/70 text-white' : 'text-slate-300'}
                      >
                        <td className="py-3 px-3 font-display text-lg font-extrabold tabular-nums">
                          <span
                            className={
                              idx === 0
                                ? 'text-[#F5B82E]'
                                : idx === 1
                                ? 'text-slate-200'
                                : idx === 2
                                ? 'text-[#FB923C]'
                                : 'text-slate-500'
                            }
                          >
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold">
                          <span>{entry.pilotName}</span>
                          {entry.isPlayer && (
                            <span className="ml-2 text-[11px] font-bold text-[#22D3EE]">· Tú</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-400">{track.name}</td>
                        <td className="py-3 px-3 text-slate-300">{car.name}</td>
                        <td className="py-3 px-3 text-right font-display text-lg font-extrabold tabular-nums text-[#F5B82E]">
                          {modeFilter === 'drift' || modeFilter === 'freeroam'
                            ? `${entry.value.toLocaleString('es-ES')} pts`
                            : formatMs(entry.value)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
