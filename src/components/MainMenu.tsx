import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getTintedCarSprite } from '../game/carSprites';
import { music } from '../game/audio';
import { ChevronRight, Coins, MapPin, Music2, Play, Trophy, Volume2, VolumeX, Wrench } from 'lucide-react';
import { getCarEntry } from '../game/catalog';
import { getTrackById } from '../game/tracks';
import { CarBodyId, CarCustomization, FreeRoamDifficulty, GameMode, TrackId } from '../game/types';

const DIFF_LABEL: Record<FreeRoamDifficulty, string> = { easy: 'Fácil', medium: 'Medio', hard: 'Difícil' };

interface MainMenuProps {
  coins: number;
  selectedCar: CarBodyId;
  custom: CarCustomization;
  selectedTrack: TrackId;
  zoneName?: string;
  selectedMode: GameMode;
  difficulty: FreeRoamDifficulty;
  muted: boolean;
  onStartRace: () => void;
  onOpenGarage: () => void;
  onOpenTracks: () => void;
  onOpenRanking: () => void;
  onToggleMute: () => void;
}

const MODE_LABELS: Record<GameMode, { title: string; sub: string }> = {
  freeroam: { title: 'Modo Libre', sub: 'Ciudad abierta' },
  pursuit: { title: 'Persecución', sub: 'Supervivencia policial' },
  race: { title: 'Carrera', sub: 'Rivales · 3 vueltas' },
  drift: { title: 'Derrape Arcade', sub: 'Contrarreloj 45 s' },
};

const BASE = import.meta.env.BASE_URL;

function Keycap({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[26px] h-[24px] px-1.5 rounded-md border border-white/20 bg-white/5 text-[11px] font-display font-semibold text-slate-200 shadow-[0_2px_0_rgba(255,255,255,0.08)]">
      {children}
    </kbd>
  );
}

export function MainMenu({
  coins,
  selectedCar,
  custom,
  selectedTrack,
  zoneName,
  selectedMode,
  difficulty,
  muted,
  onStartRace,
  onOpenGarage,
  onOpenTracks,
  onOpenRanking,
  onToggleMute,
}: MainMenuProps) {
  const car = getCarEntry(selectedCar);
  const track = getTrackById(selectedTrack);
  const mode = MODE_LABELS[selectedMode];
  const [songTitle, setSongTitle] = useState(() => music.title('menu'));
  useEffect(() => music.onChange(setSongTitle), []);
  const [thumb, setThumb] = useState(`${BASE}assets/cars/${selectedCar}.png`);

  // Paint the menu thumbnail with the player's real colours once the sprite is loaded
  useEffect(() => {
    let tries = 0;
    const id = window.setInterval(() => {
      const c = getTintedCarSprite(selectedCar, custom.paintColor, custom.vinyl, custom.vinylColor);
      if (c || ++tries > 40) {
        window.clearInterval(id);
        // Opened from a local file the canvas is "tainted" and can't be exported: keep the plain sprite
        try {
          if (c) setThumb(c.toDataURL());
        } catch {
          /* ignore */
        }
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [selectedCar, custom.paintColor, custom.vinyl, custom.vinylColor]);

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

  // Shrink the lockup so it always fits the visible height (phones in landscape, embedded viewers…)
  const areaRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const area = areaRef.current;
    const box = boxRef.current;
    if (!area || !box) return;
    const measure = () => {
      const avail = area.clientHeight - 28;
      const need = box.offsetHeight;
      setFit(need > 0 && avail > 0 ? Math.max(0.5, Math.min(1, avail / need)) : 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(area);
    ro.observe(box);
    window.addEventListener('orientationchange', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', measure);
    };
  }, []);

  const secondary = [
    { label: 'Garaje', jp: 'ガレージ', icon: Wrench, color: '#2EE6D6', onClick: onOpenGarage },
    { label: 'Pistas y modos', jp: 'コース', icon: MapPin, color: '#FFC83D', onClick: onOpenTracks },
    { label: 'Ranking', jp: 'ランキング', icon: Trophy, color: '#FF2E88', onClick: onOpenRanking },
  ];

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between pointer-events-none overflow-hidden">
      {/* Key art (Magnific) */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-105"
        style={{ backgroundImage: `url(${BASE}assets/ui/menu_bg.jpg)`, backgroundPosition: '70% center' }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(6,5,11,0.96) 0%, rgba(6,5,11,0.86) 34%, rgba(6,5,11,0.25) 62%, rgba(6,5,11,0.05) 100%), linear-gradient(0deg, rgba(6,5,11,0.9) 0%, rgba(6,5,11,0) 35%)',
        }}
      />
      <div className="absolute inset-0 scanlines opacity-60" />
      {/* Vertical katakana watermark */}
      <div
        className="hidden lg:block absolute right-8 top-1/2 -translate-y-1/2 font-jp font-black text-[64px] leading-none tracking-[0.2em] text-white/[0.06] select-none"
        style={{ writingMode: 'vertical-rl' }}
        aria-hidden="true"
      >
        ドリフト王
      </div>

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between gap-3 px-5 pt-5 md:px-10 md:pt-7 short:pt-2 short:px-4 pointer-events-auto anim-in">
        <div className="glass cut-sm flex items-center gap-2.5 pl-3 pr-4 py-2">
          <span className="grid place-items-center w-7 h-7 rounded-full bg-[#FFC83D]/15">
            <Coins className="w-4 h-4 text-[#FFC83D]" />
          </span>
          <span className="font-display text-lg font-bold text-white tabular-nums">
            {coins.toLocaleString('es-ES')}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="glass cut-sm flex items-center gap-3 pl-3 pr-4 py-2 text-slate-200 hover:text-white cursor-pointer min-h-[44px]"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-slate-400" />
          ) : (
            <span className="flex items-end gap-[3px] h-4" aria-hidden="true">
              {[0, 0.2, 0.4, 0.1].map((d, i) => (
                <span key={i} className="eq-bar w-[3px] h-full rounded-sm bg-[#2EE6D6]" style={{ animationDelay: `${d}s` }} />
              ))}
            </span>
          )}
          <span className="hidden sm:flex flex-col items-start leading-tight">
            <span className="text-[10px] font-display tracking-[0.2em] text-slate-400 uppercase">
              {muted ? 'Sonido apagado' : 'Sonando'}
            </span>
            <span className="text-xs font-semibold flex items-center gap-1">
              <Music2 className="w-3 h-3 text-[#FF2E88]" /> {songTitle}
            </span>
          </span>
          {!muted && <Volume2 className="w-4 h-4 text-slate-400 sm:hidden" />}
        </button>
      </div>

      {/* Left lockup */}
      <div ref={areaRef} className="relative z-10 flex-1 min-h-0 flex items-center pb-2 px-5 md:px-12 lg:px-16 short:px-6">
        <div
          ref={boxRef}
          className="w-full max-w-[500px] short:max-w-[400px] shrink-0 pointer-events-auto"
          style={fit < 1 ? { transform: `scale(${fit})`, transformOrigin: 'left center' } : undefined}
        >
          <div className="anim-in" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center gap-3 mb-2 short:hidden">
              <span className="h-[3px] w-10 bg-gradient-to-r from-[#FF2E88] to-[#2EE6D6]" />
              <span className="font-jp text-sm font-bold tracking-[0.35em] text-[#FF2E88]">ドリフト・コントロール</span>
            </div>
            <h1
              className="font-display italic font-bold leading-[0.86] text-[64px] sm:text-[84px] short:text-[40px] tracking-tight"
              style={{
                background: 'linear-gradient(180deg, #FFFFFF 0%, #D9FBF7 55%, #2EE6D6 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
                filter: 'drop-shadow(0 6px 24px rgba(46,230,214,0.35))',
              }}
            >
              DRIFT
              <br />
              <span
                style={{
                  background: 'linear-gradient(90deg, #FF2E88, #FF8A3D)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                }}
              >
                CONTROL
              </span>
            </h1>
            <p className="short:hidden mt-4 text-slate-300/90 text-sm md:text-base leading-relaxed max-w-md">
              Derrapes nocturnos por la ciudad. Escapa de las patrullas, gana a los rivales y tunea nueve coches.
            </p>
          </div>

          {/* Loadout card */}
          <button
            type="button"
            onClick={onOpenGarage}
            className="glass cut w-full mt-6 short:mt-2.5 flex items-center gap-4 p-3 pr-4 short:py-1.5 text-left cursor-pointer group anim-in hover:border-[#2EE6D6]/50"
            style={{ animationDelay: '140ms' }}
          >
            <div className="relative w-[92px] h-[52px] short:h-[44px] shrink-0 grid place-items-center rounded-lg bg-gradient-to-br from-[#2EE6D6]/20 to-transparent overflow-hidden">
              <img
                src={thumb}
                alt=""
                className="h-[86px] w-auto max-w-none rotate-90 drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)]"
                draggable={false}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="hud-label">{car.category}</div>
              <div className="font-display text-xl font-bold text-white truncate">{car.name}</div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-[#FF2E88]/15 text-[#FF7AB5] font-semibold">{mode.title}{selectedMode === 'freeroam' ? ` · ${DIFF_LABEL[difficulty]}` : ''}</span>
                <span className="px-2 py-0.5 rounded-full bg-white/8 text-slate-300">{zoneName ?? track.name}</span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-[#2EE6D6] transition-colors" />
          </button>

          {/* Actions */}
          <div className="mt-4 short:mt-2.5 flex flex-col gap-3 short:gap-2 anim-in" style={{ animationDelay: '220ms' }}>
            <button
              type="button"
              onClick={onStartRace}
              className="btn-primary cut w-full flex items-center justify-between px-6 py-4 short:py-2 font-display text-2xl short:text-xl font-bold italic tracking-wider cursor-pointer active:scale-[0.99] transition-transform min-h-[60px] short:min-h-[46px]"
            >
              <span className="flex items-center gap-3">
                <Play className="w-6 h-6 fill-current" />
                CORRER
              </span>
              <span className="font-jp not-italic text-sm font-bold tracking-[0.3em] opacity-80">スタート</span>
            </button>

            <div className="grid grid-cols-3 gap-2.5">
              {secondary.map(({ label, jp, icon: Icon, color, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="btn-ghost cut-sm flex flex-col short:flex-row short:items-center short:justify-center items-start gap-1.5 px-3 py-3 short:py-2 text-white cursor-pointer active:scale-[0.98] min-h-[72px] short:min-h-[42px]"
                >
                  <Icon className="w-4 h-4" style={{ color }} />
                  <span className="font-display text-sm short:text-xs font-semibold leading-tight short:whitespace-nowrap">{label}</span>
                  <span className="short:hidden font-jp text-[10px] tracking-widest text-slate-500">{jp}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Control hints */}
      <div className="relative z-10 flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pb-5 md:px-12 md:pb-7 text-xs text-slate-400 anim-in [@media(pointer:coarse)]:hidden short:hidden" style={{ animationDelay: '300ms' }}>
        <span className="flex items-center gap-1.5"><Keycap>A</Keycap><Keycap>D</Keycap> Girar y derrapar</span>
        <span className="flex items-center gap-1.5"><Keycap>Espacio</Keycap> Turbo</span>
        <span className="flex items-center gap-1.5"><Keycap>Esc</Keycap> Pausa</span>
        <span className="flex items-center gap-1.5"><Keycap>Enter</Keycap> Correr</span>
      </div>
    </div>
  );
}
