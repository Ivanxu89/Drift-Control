import { Coins, Flag, Home, MapPin, Play, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { getCarEntry } from '../game/catalog';
import { getTrackById } from '../game/tracks';
import { RaceResult } from '../game/types';

interface PauseModalProps {
  isFreeRoam?: boolean;
  onResume: () => void;
  onFinishSession?: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  isFreeRoam,
  onResume,
  onFinishSession,
  onRestart,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center short:p-1.5 bg-[#0B0711]/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl glass p-6 short:p-4 text-center shadow-2xl">
        <h2 className="font-display text-3xl font-bold text-white mb-1">Juego en Pausa</h2>
        <p className="text-xs text-slate-400 mb-6">Pulsa Esc o Reanudar para volver al asfalto</p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl btn-primary font-display text-xl font-bold cursor-pointer min-h-[48px]"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Reanudar</span>
          </button>
          {isFreeRoam && onFinishSession && (
            <button
              type="button"
              onClick={onFinishSession}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#7CFFB2] hover:bg-[#A6FFCF] text-[#100B18] font-bold text-sm cursor-pointer min-h-[46px]"
            >
              <Flag className="w-4 h-4" />
              <span>Finalizar y cobrar monedas</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#241835] hover:bg-[#312148] text-white font-semibold text-sm border border-white/10 cursor-pointer min-h-[46px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reiniciar Pista</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1B1228] hover:bg-[#281B3B] text-slate-300 font-semibold text-sm border border-white/8 cursor-pointer min-h-[46px]"
          >
            <Home className="w-4 h-4" />
            <span>Menú Principal</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultsModalProps {
  result: RaceResult;
  totalBankCoins: number;
  onPlayAgain: () => void;
  onOpenGarage: () => void;
  onOpenTracks: () => void;
  onOpenRanking: () => void;
  onMainMenu: () => void;
}

function formatTimeMs(ms: number | null): string {
  if (ms === null) return '--:--.--';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function ResultsModal({
  result,
  totalBankCoins,
  onPlayAgain,
  onOpenGarage,
  onOpenTracks,
  onOpenRanking,
  onMainMenu,
}: ResultsModalProps) {
  const track = getTrackById(result.trackId);
  const car = getCarEntry(result.carId);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center short:p-1.5 bg-[#0B0711]/88 backdrop-blur-sm p-4">
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl glass p-6 short:p-4 shadow-2xl">
        <div className="text-center mb-5">
          <div className="text-xs text-slate-400 mb-1">
            <span>{track.name}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{car.name}</span>
          </div>
          <h2 className="font-display text-4xl font-bold text-white">
            {result.reason}
          </h2>
          {result.isNewRecord && (
            <div className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-bold text-[#7CFFB2]">
              <Trophy className="w-4 h-4" />
              <span>¡Nuevo récord personal registrado en el Ranking!</span>
            </div>
          )}
        </div>

        {/* Main Metric */}
        <div className="p-4 rounded-xl bg-[#130D1C] border border-white/10 text-center mb-4">
          <div className="text-xs font-semibold text-slate-400 mb-1">
            {result.mode === 'pursuit'
              ? 'TIEMPO DE SUPERVIVENCIA'
              : result.mode === 'race'
              ? `POSICIÓN ${result.position ?? 1}.º DE ${result.totalRacers ?? 4} · TIEMPO TOTAL`
              : result.mode === 'freeroam'
              ? 'PUNTUACIÓN EN CIUDAD ABIERTA'
              : 'PUNTUACIÓN FINAL'}
          </div>
          <div className="font-display text-5xl font-bold text-[#FF2E88] tabular-nums">
            {result.mode === 'drift' || result.mode === 'freeroam'
              ? result.score.toLocaleString('es-ES')
              : formatTimeMs(result.totalTimeMs)}
          </div>
          {result.mode === 'race' && result.bestLapMs !== null && (
            <div className="text-xs text-slate-400 mt-1 tabular-nums">
              Mejor vuelta: <strong className="text-slate-200">{formatTimeMs(result.bestLapMs)}</strong>
            </div>
          )}
          {result.mode === 'pursuit' && (
            <div className="text-xs text-slate-400 mt-1 tabular-nums">
              Nivel de búsqueda alcanzado: <strong className="text-[#FF4D6D]">Nivel {result.wantedLevel ?? 1}</strong> · Puntos: <strong className="text-slate-200">{result.score.toLocaleString('es-ES')}</strong>
            </div>
          )}
          {result.mode === 'freeroam' && (
            <div className="text-xs text-slate-400 mt-1 tabular-nums">
              Patrullas despistadas: <strong className="text-[#7CFFB2]">{result.evadedCount ?? 0}</strong> · Tiempo: <strong className="text-slate-200">{formatTimeMs(result.totalTimeMs)}</strong>
            </div>
          )}
        </div>

        {/* Coins Earned Breakdown */}
        <div className="space-y-2 p-4 rounded-xl bg-[#1C132A] border border-white/10 text-xs mb-5 tabular-nums">
          <div className="flex justify-between text-slate-300">
            <span>Monedas recogidas ({result.coinsPicked})</span>
            <span>+{result.coinsPicked * 4}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Bonificación de derrape épico</span>
            <span>+{result.driftBonusCoins}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Recompensa de prueba</span>
            <span>+{result.completionCoins}</span>
          </div>
          <div className="pt-2 border-t border-white/10 flex justify-between text-sm font-bold text-[#FFC83D]">
            <span className="inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              Total ganado
            </span>
            <span>+{result.totalCoinsEarned} (Banco: {totalBankCoins.toLocaleString('es-ES')})</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl btn-primary font-display text-xl font-bold cursor-pointer min-h-[48px]"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Volver a Correr</span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onOpenRanking}
              className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-[#241835] hover:bg-[#312148] text-white font-semibold text-xs border border-white/10 cursor-pointer min-h-[44px]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#FF4D6D] shrink-0" />
              <span>Ranking</span>
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-[#241835] hover:bg-[#312148] text-white font-semibold text-xs border border-white/10 cursor-pointer min-h-[44px]"
            >
              <Wrench className="w-3.5 h-3.5 text-[#2EE6D6] shrink-0" />
              <span>Garaje</span>
            </button>
            <button
              type="button"
              onClick={onOpenTracks}
              className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-[#241835] hover:bg-[#312148] text-white font-semibold text-xs border border-white/10 cursor-pointer min-h-[44px]"
            >
              <MapPin className="w-3.5 h-3.5 text-[#FF2E88] shrink-0" />
              <span>Pistas</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-transparent hover:bg-white/5 text-slate-400 hover:text-slate-200 font-medium text-xs cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Menú Principal</span>
          </button>
        </div>
      </div>
    </div>
  );
}
