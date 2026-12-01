import { useEffect } from 'react';
import { CarFront, Coins, MapPin, Play, Trophy, Volume2, VolumeX, Wrench } from 'lucide-react';
import { getCarEntry } from '../game/catalog';
import { getTrackById } from '../game/tracks';
import { CarBodyId, GameMode, TrackId } from '../game/types';

interface MainMenuProps {
  coins: number;
  selectedCar: CarBodyId;
  selectedTrack: TrackId;
  selectedMode: GameMode;
  muted: boolean;
  onStartRace: () => void;
  onOpenGarage: () => void;
  onOpenTracks: () => void;
  onOpenRanking: () => void;
  onToggleMute: () => void;
}

const MODE_LABELS: Record<GameMode, string> = {
  freeroam: 'Modo Libre · Ciudad Abierta',
  pursuit: 'Persecución Policial · Supervivencia',
  race: 'Carrera con Rivales · 3 vueltas',
  drift: 'Derrape Arcade · 45 s',
};

export function MainMenu({
  coins,
  selectedCar,
  selectedTrack,
  selectedMode,
  muted,
  onStartRace,
  onOpenGarage,
  onOpenTracks,
  onOpenRanking,
  onToggleMute,
}: MainMenuProps) {
  const car = getCarEntry(selectedCar);
  const track = getTrackById(selectedTrack);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartRace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartRace]);

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between pointer-events-none">
      {/* Directional contrast scrim keeping right side open for the live 2.5D city drift view */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(105deg, rgba(8,12,23,0.94) 0%, rgba(8,12,23,0.82) 44%, rgba(8,12,23,0.22) 100%)',
        }}
      />

      {/* Top Bar: Bank & Audio Toggle */}
      <div className="relative z-10 flex items-center justify-between px-6 pt-5 md:px-10 md:pt-7 pointer-events-auto">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-200 tabular-nums">
          <Coins className="w-4 h-4 text-[#F5B82E]" />
          <span>{coins.toLocaleString('es-ES')}</span>
          <span className="text-slate-400 font-normal">monedas</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#141C2E] border border-white/12 text-slate-200 hover:border-white/25 hover:text-white transition-colors duration-150 cursor-pointer min-h-[42px]"
        >
          {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-[#22D3EE]" />}
          <span className="text-xs font-semibold whitespace-nowrap">
            {muted ? 'Sonido desactivado' : 'Sonido activo'}
          </span>
        </button>
      </div>

      {/* Left Focal Lockup + Menu Actions */}
      <div className="relative z-10 flex-1 flex items-center px-6 md:px-12 lg:px-16">
        <div className="w-full max-w-[480px] pointer-events-auto">
          {/* Bespoke SVG Title Lockup */}
          <div className="mb-5">
            <svg
              viewBox="0 0 460 118"
              className="w-full max-w-[400px] h-auto overflow-visible"
              role="img"
              aria-label="Asfalto Neón"
            >
              <defs>
                <linearGradient id="neonTitleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#F8FAFC" />
                  <stop offset="68%" stopColor="#E2E8F0" />
                  <stop offset="100%" stopColor="#22D3EE" />
                </linearGradient>
                <linearGradient id="accentBarGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#F5B82E" />
                  <stop offset="60%" stopColor="#22D3EE" />
                  <stop offset="100%" stopColor="#FB7185" />
                </linearGradient>
              </defs>
              <polygon points="6,10 132,10 124,16 0,16" fill="url(#accentBarGrad)" />
              <text
                x="4"
                y="68"
                fontFamily="'Barlow Condensed', sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="64"
                letterSpacing="2"
                fill="url(#neonTitleGrad)"
                stroke="#060A14"
                strokeWidth="5"
                paintOrder="stroke"
              >
                ASFALTO
              </text>
              <text
                x="14"
                y="110"
                fontFamily="'Barlow Condensed', sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="46"
                letterSpacing="5"
                fill="#F5B82E"
                stroke="#060A14"
                strokeWidth="4.5"
                paintOrder="stroke"
              >
                NEÓN
              </text>
              <rect x="132" y="92" width="176" height="4" rx="2" fill="#22D3EE" />
            </svg>
          </div>

          <p className="text-slate-300 text-sm md:text-base leading-relaxed mb-6 max-w-md">
            Escapa de las patrullas en persecuciones urbanas, compite contra pilotos rivales o domina el derrape con cinco deportivos modificables.
          </p>

          {/* Current Loadout Summary */}
          <div className="mb-7 py-3.5 px-4 rounded-xl bg-[#121A2D]/95 border border-white/10">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 mb-1">
              <span>Modo seleccionado</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-medium">{MODE_LABELS[selectedMode]}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-bold text-white">
              <span className="inline-flex items-center gap-1.5">
                <CarFront className="w-4 h-4 text-[#22D3EE]" />
                {car.name}
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#F5B82E]" />
                {track.name}
              </span>
            </div>
          </div>

          {/* Primary & Secondary Menu Actions */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onStartRace}
              className="w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-[#F5B82E] hover:bg-[#FACC15] active:scale-[0.99] text-[#0A0F1C] font-display text-2xl font-extrabold tracking-wide transition-transform duration-150 cursor-pointer shadow-lg shadow-[#F5B82E]/20 min-h-[54px]"
            >
              <Play className="w-6 h-6 fill-current" />
              <span className="whitespace-nowrap">CORRER AHORA</span>
            </button>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={onOpenGarage}
                className="flex items-center justify-center gap-2 px-3 py-3.5 rounded-xl bg-[#151E33] hover:bg-[#1C2842] active:scale-[0.99] border border-white/12 text-white font-semibold text-xs sm:text-sm transition-colors duration-150 cursor-pointer min-h-[48px]"
              >
                <Wrench className="w-4 h-4 text-[#22D3EE] shrink-0" />
                <span className="whitespace-nowrap">Garaje</span>
              </button>

              <button
                type="button"
                onClick={onOpenTracks}
                className="flex items-center justify-center gap-2 px-3 py-3.5 rounded-xl bg-[#151E33] hover:bg-[#1C2842] active:scale-[0.99] border border-white/12 text-white font-semibold text-xs sm:text-sm transition-colors duration-150 cursor-pointer min-h-[48px]"
              >
                <MapPin className="w-4 h-4 text-[#F5B82E] shrink-0" />
                <span className="whitespace-nowrap">Pistas y Modos</span>
              </button>

              <button
                type="button"
                onClick={onOpenRanking}
                className="flex items-center justify-center gap-2 px-3 py-3.5 rounded-xl bg-[#151E33] hover:bg-[#1C2842] active:scale-[0.99] border border-white/12 text-white font-semibold text-xs sm:text-sm transition-colors duration-150 cursor-pointer min-h-[48px]"
              >
                <Trophy className="w-4 h-4 text-[#FB7185] shrink-0" />
                <span className="whitespace-nowrap">Ranking</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 px-6 pb-5 md:px-12 md:pb-7 text-xs text-slate-400">
        <span>A/D o ←/→ Girar y Derrapar</span>
        <span className="mx-2" aria-hidden="true">·</span>
        <span>Espacio Turbo</span>
        <span className="mx-2" aria-hidden="true">·</span>
        <span>Esc Pausa</span>
      </div>
    </div>
  );
}
