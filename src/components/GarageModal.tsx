import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Coins, Lock, Palette, Sparkles, Wrench, X } from 'lucide-react';
import {
  CAR_CATALOG,
  DECAL_OPTIONS,
  FRONT_AERO_OPTIONS,
  INTAKE_OPTIONS,
  NEON_OPTIONS,
  PAINT_SWATCHES,
  RIM_OPTIONS,
  SPOILER_OPTIONS,
  UPGRADE_TIERS,
  VINYL_COLORS,
  VINYL_OPTIONS,
  WIDEBODY_OPTIONS,
} from '../game/catalog';
import { drawCar25D } from '../game/renderer';
import { CarBodyId, CarCustomization, SaveState } from '../game/types';

interface GarageModalProps {
  save: SaveState;
  onClose: () => void;
  onSelectCar: (carId: CarBodyId) => void;
  onUnlockCar: (carId: CarBodyId, price: number) => void;
  onPurchaseOrApplyCosmetic: (
    carId: CarBodyId,
    cosmeticKey: string,
    price: number,
    patch: Partial<CarCustomization>
  ) => void;
  onBuyUpgrade: (
    carId: CarBodyId,
    upgradeKey: 'engine' | 'tires' | 'turbo' | 'chassis',
    price: number
  ) => void;
  onRaceNow: () => void;
}

export function GarageModal({
  save,
  onClose,
  onSelectCar,
  onUnlockCar,
  onPurchaseOrApplyCosmetic,
  onBuyUpgrade,
  onRaceNow,
}: GarageModalProps) {
  const [inspectCarId, setInspectCarId] = useState<CarBodyId>(save.selectedCar);
  const [activeTab, setActiveTab] = useState<'cosmetics' | 'tuning'>('cosmetics');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const car = CAR_CATALOG.find((c) => c.id === inspectCarId) ?? CAR_CATALOG[0];
  const custom = save.customizations[inspectCarId];

  // Try-on: parts picked in the garage are previewed on the car until "Equipar" buys/applies them
  type DraftEntry = { key: string; price: number; patch: Partial<CarCustomization> };
  const [draft, setDraft] = useState<Record<string, DraftEntry>>({});
  useEffect(() => setDraft({}), [inspectCarId]);
  const shown = useMemo<CarCustomization>(
    () => Object.values(draft).reduce<CarCustomization>((acc, d) => ({ ...acc, ...d.patch }), custom),
    [custom, draft]
  );
  const pendingCost = Object.values(draft).reduce((sum, d) => sum + d.price, 0);
  const pendingCount = Object.keys(draft).length;
  const tryOn = (_carId: CarBodyId, key: string, price: number, patch: Partial<CarCustomization>) => {
    const field = Object.keys(patch)[0] as keyof CarCustomization;
    setDraft((prev) => {
      const next = { ...prev };
      if (price === 0 && custom[field] === patch[field]) delete next[field];
      else next[field] = { key, price, patch };
      return next;
    });
  };
  const equipDraft = () => {
    for (const d of Object.values(draft)) onPurchaseOrApplyCosmetic(inspectCarId, d.key, d.price, d.patch);
    setDraft({});
  };
  const isUnlocked = save.unlockedCars.includes(inspectCarId);
  const isSelected = save.selectedCar === inspectCarId;

  // Live 2.5D Turntable Car Preview
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 220;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Workshop textured asphalt bay
      ctx.fillStyle = '#241F2A';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Yellow garage bay corner lines
      ctx.strokeStyle = 'rgba(212, 168, 56, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      // Turntable spotlight & neon ring
      const cx = w / 2;
      const cy = h / 2;
      const ringColor = shown.neonColor !== 'none' ? shown.neonColor : '#2EE6D6';
      const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 125);
      glow.addColorStop(0, ringColor + '2B');
      glow.addColorStop(1, 'rgba(34,42,46,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 125, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = ringColor + '66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 92, 68, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 112, 82, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rotate car gently on turntable
      const yaw = Math.sin(t * 0.65) * 0.45 - 0.35;
      drawCar25D(ctx, {
        x: cx,
        y: cy,
        yaw,
        scale: 3.3,
        carId: inspectCarId,
        custom: shown,
        steer: Math.sin(t * 1.1) * 0.35,
        turboActive: false,
        headlights: true,
        wheelSpin: t * 2,
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [inspectCarId, shown]);

  const hasCosmetic = (type: string, value: string, price: number) => {
    if (price === 0) return true;
    return Boolean(save.unlockedCosmetics[`${inspectCarId}:${type}:${value}`]);
  };

  const effSpeed = Math.min(10, car.rating.speed + custom.upgrades.engine * 0.8);
  const effDrift = Math.min(10, car.rating.drift + custom.upgrades.tires * 0.7);
  const effAccel = Math.min(10, car.rating.accel + custom.upgrades.turbo * 0.7);
  const effControl = Math.min(10, car.rating.control + custom.upgrades.tires * 0.6 + custom.upgrades.chassis * 0.3);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center short:p-1.5 bg-[#0B0711]/90 backdrop-blur-sm p-3 md:p-6">
      <div className="w-full max-w-5xl max-h-[94vh] flex flex-col rounded-2xl glass overflow-hidden short:max-h-full short:overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-wide text-white">
              Garaje y Taller Urbano
            </h2>
            <p className="text-xs text-slate-400">
              Elige entre 9 coches y modifica pintura, neones, carrocería y motor
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#FFC83D] tabular-nums">
              <Coins className="w-4 h-4" />
              <span>{save.coins.toLocaleString('es-ES')}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar garaje"
              className="p-2.5 rounded-lg bg-[#241835] hover:bg-[#312148] text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Car Selector Strip (scrolls sideways) */}
        <div className="flex gap-2 px-5 py-3 overflow-x-auto [scrollbar-width:thin] [scrollbar-color:#2EE6D6_transparent] bg-[#140D1D] border-b border-white/10 shrink-0">
          {CAR_CATALOG.map((entry) => {
            const owned = save.unlockedCars.includes(entry.id);
            const active = inspectCarId === entry.id;
            const equipped = save.selectedCar === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setInspectCarId(entry.id)}
                className={`flex flex-col items-start w-[150px] shrink-0 px-3 py-2.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer min-h-[58px] ${
                  active
                    ? 'bg-[#291B3D] border-[#2EE6D6] text-white'
                    : 'bg-[#1C132A] border-white/8 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1">
                  <span className="font-display text-base font-bold truncate">{entry.name}</span>
                  {!owned ? (
                    <Lock className="w-3.5 h-3.5 text-[#FF2E88] shrink-0" />
                  ) : equipped ? (
                    <Check className="w-3.5 h-3.5 text-[#7CFFB2] shrink-0" />
                  ) : null}
                </div>
                <span className="text-[11px] text-slate-400 truncate w-full tabular-nums">
                  {owned ? entry.category : `${entry.price} monedas`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Content Split */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 short:flex-none short:overflow-visible">
          {/* Left: Live 2.5D Preview & Stats */}
          <div className="lg:col-span-5 p-5 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10 bg-[#130D1C]">
            <div>
              <div className="relative w-full h-[210px] md:h-[240px] rounded-xl overflow-hidden border border-white/10 mb-4">
                <canvas ref={previewCanvasRef} className="block w-full h-full" />
                <div className="absolute left-3 top-3 text-xs text-slate-400">
                  <span>{car.category}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="text-slate-200 font-semibold">{car.name}</span>
                </div>
              </div>

              <p className="text-xs md:text-sm text-slate-300 leading-relaxed mb-4">
                {car.description}
              </p>

              {/* Stat Bars */}
              <div className="space-y-2.5 mb-5">
                {[
                  { label: 'Velocidad', val: effSpeed, color: '#2EE6D6' },
                  { label: 'Derrape', val: effDrift, color: '#FF2E88' },
                  { label: 'Aceleración', val: effAccel, color: '#7CFFB2' },
                  { label: 'Control', val: effControl, color: '#FF4D6D' },
                ].map((stat) => (
                  <div key={stat.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-4 text-slate-300 font-medium">{stat.label}</span>
                    <div className="col-span-6 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${(stat.val / 10) * 100}%`,
                          backgroundColor: stat.color,
                        }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-semibold text-slate-200 tabular-nums">
                      {stat.val.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Unlock / Equip / Race CTA */}
            <div className="flex flex-col gap-2.5">
              {pendingCount > 0 && (
                <button
                  type="button"
                  disabled={!isUnlocked || save.coins < pendingCost}
                  onClick={equipDraft}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-display text-lg font-bold tracking-wide transition-colors duration-150 min-h-[48px] ${
                    isUnlocked && save.coins >= pendingCost
                      ? 'bg-gradient-to-r from-[#2EE6D6] to-[#7CFFB2] text-[#0B0711] cursor-pointer'
                      : 'bg-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Check className="w-5 h-5" />
                  <span className="tabular-nums">
                    {!isUnlocked
                      ? 'Desbloquea el coche para equipar'
                      : save.coins < pendingCost
                      ? `Equipar · te faltan ${pendingCost - save.coins} monedas`
                      : pendingCost > 0
                      ? `Equipar · ${pendingCost} monedas`
                      : 'Equipar'}
                  </span>
                </button>
              )}
              {pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setDraft({})}
                  className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-2 cursor-pointer"
                >
                  Descartar cambios de prueba
                </button>
              )}
              {!isUnlocked ? (
                <button
                  type="button"
                  disabled={save.coins < car.price}
                  onClick={() => onUnlockCar(car.id, car.price)}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl font-display text-lg font-bold tracking-wide transition-colors duration-150 min-h-[48px] ${
                    save.coins >= car.price
                      ? 'btn-primary cursor-pointer'
                      : 'bg-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                  <span className="tabular-nums">
                    {save.coins >= car.price
                      ? `Desbloquear por ${car.price} monedas`
                      : `Necesitas ${car.price} monedas`}
                  </span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isSelected}
                    onClick={() => onSelectCar(car.id)}
                    className={`px-4 py-3 rounded-xl font-semibold text-sm transition-colors duration-150 min-h-[46px] ${
                      isSelected
                        ? 'bg-[#7CFFB2]/18 border border-[#7CFFB2]/50 text-[#7CFFB2] cursor-default'
                        : 'bg-[#241835] hover:bg-[#33224B] text-white border border-white/12 cursor-pointer'
                    }`}
                  >
                    {isSelected ? 'Equipado' : 'Equipar coche'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSelected) onSelectCar(car.id);
                      setDraft({});
                      onRaceNow();
                    }}
                    className="px-4 py-3 rounded-xl btn-primary font-display text-lg font-bold tracking-wide transition-colors duration-150 cursor-pointer min-h-[46px]"
                  >
                    Correr Ahora
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Customization & Tuning Controls */}
          <div className="lg:col-span-7 p-5 flex flex-col gap-5">
            {/* Segmented Mode Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#130D1C] border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('cosmetics')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                  activeTab === 'cosmetics'
                    ? 'bg-[#2A1C3E] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Palette className="w-4 h-4 text-[#2EE6D6]" />
                <span>Estética y Neones</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tuning')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                  activeTab === 'tuning'
                    ? 'bg-[#2A1C3E] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Wrench className="w-4 h-4 text-[#FF2E88]" />
                <span>Rendimiento</span>
              </button>
            </div>

            {!isUnlocked && (
              <div className="px-4 py-3 rounded-xl bg-[#211631] border border-[#FF2E88]/30 text-xs text-slate-300">
                Desbloquea este coche para equipar sus modificaciones. Puedes probar cualquier pieza ahora: se verá en el coche.
              </div>
            )}

            {activeTab === 'cosmetics' ? (
              <div className="space-y-5">
                {/* Paint Swatches */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-300">Pintura de carrocería</span>
                    <span className="text-xs text-slate-400">
                      {PAINT_SWATCHES.find((p) => p.color === shown.paintColor)?.name ?? 'Personalizada'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {PAINT_SWATCHES.map((sw) => {
                      const owned = hasCosmetic('paint', sw.color, sw.price);
                      const active = shown.paintColor === sw.color;
                      return (
                        <button
                          key={sw.color}
                          type="button"
                                                    onClick={() =>
                            tryOn(
                              inspectCarId,
                              `${inspectCarId}:paint:${sw.color}`,
                              owned ? 0 : sw.price,
                              { paintColor: sw.color }
                            )
                          }
                          title={`${sw.name}${owned ? '' : ` · ${sw.price} monedas`}`}
                          className={`group flex flex-col items-center gap-1 p-2 rounded-lg border transition-colors duration-150 ${
                            active
                              ? 'border-[#2EE6D6] bg-[#241835]'
                              : 'border-white/10 bg-[#1B1228] hover:border-white/25'
                          } ${!owned ? 'opacity-70' : ''} cursor-pointer`}
                        >
                          <span
                            className="w-7 h-7 rounded-md border border-black/40"
                            style={{ backgroundColor: sw.color }}
                          />
                          <span className="text-[10px] text-slate-300 tabular-nums">
                            {owned ? (active ? 'Activo' : 'Listo') : `${sw.price}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Vinyls & Vinyl Color */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-2">Vinilos</span>
                    <div className="grid grid-cols-2 gap-2">
                      {VINYL_OPTIONS.map((v) => {
                        const owned = hasCosmetic('vinyl', v.id, v.price);
                        const active = shown.vinyl === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                                                        onClick={() =>
                              tryOn(
                                inspectCarId,
                                `${inspectCarId}:vinyl:${v.id}`,
                                owned ? 0 : v.price,
                                { vinyl: v.id }
                              )
                            }
                            className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors duration-150 ${
                              active
                                ? 'border-[#2EE6D6] bg-[#241835] text-white'
                                : 'border-white/10 bg-[#1B1228] text-slate-300 hover:border-white/25'
                            } ${!owned ? 'opacity-70' : ''} cursor-pointer`}
                          >
                            <span className="truncate">{v.label}</span>
                            <span className="text-[11px] text-[#FF2E88] tabular-nums ml-1">
                              {owned ? (active ? '✓' : '') : v.price}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-2">Color del vinilo</span>
                    <div className="flex items-center gap-2">
                      {VINYL_COLORS.map((vc) => {
                        const active = shown.vinylColor === vc.color;
                        return (
                          <button
                            key={vc.color}
                            type="button"
                                                        onClick={() =>
                              tryOn(inspectCarId, '', 0, { vinylColor: vc.color })
                            }
                            title={vc.name}
                            className={`w-10 h-10 rounded-lg border transition-colors duration-150 flex items-center justify-center ${
                              active ? 'border-[#2EE6D6] scale-105' : 'border-white/15'
                            } cursor-pointer`}
                            style={{ backgroundColor: vc.color }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Neon Underglow */}
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#2EE6D6]" />
                    Neón inferior
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {NEON_OPTIONS.map((neo) => {
                      const owned = hasCosmetic('neon', neo.id, neo.price);
                      const active = shown.neonColor === neo.id;
                      return (
                        <button
                          key={neo.id}
                          type="button"
                                                    onClick={() =>
                            tryOn(
                              inspectCarId,
                              `${inspectCarId}:neon:${neo.id}`,
                              owned ? 0 : neo.price,
                              { neonColor: neo.id }
                            )
                          }
                          className={`flex flex-col items-center gap-1 px-2 py-2.5 rounded-lg border text-xs transition-colors duration-150 ${
                            active
                              ? 'border-[#2EE6D6] bg-[#241835] text-white'
                              : 'border-white/10 bg-[#1B1228] text-slate-300 hover:border-white/25'
                          } ${!owned ? 'opacity-70' : ''} cursor-pointer`}
                        >
                          <span
                            className="w-6 h-2 rounded-full border border-white/20"
                            style={{
                              backgroundColor: neo.id === 'none' ? '#271C36' : neo.id,
                            }}
                          />
                          <span className="font-medium truncate">{neo.label}</span>
                          {!owned && (
                            <span className="text-[10px] text-[#FF2E88] tabular-nums">{neo.price}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Spoiler & Rims */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-2">Alerón trasero</span>
                    <div className="grid grid-cols-3 gap-2">
                      {SPOILER_OPTIONS.map((sp) => {
                        const owned = hasCosmetic('spoiler', sp.id, sp.price);
                        const active = shown.spoiler === sp.id;
                        return (
                          <button
                            key={sp.id}
                            type="button"
                                                        onClick={() =>
                              tryOn(
                                inspectCarId,
                                `${inspectCarId}:spoiler:${sp.id}`,
                                owned ? 0 : sp.price,
                                { spoiler: sp.id }
                              )
                            }
                            className={`flex flex-col items-center justify-center px-2 py-2.5 rounded-lg border text-xs transition-colors duration-150 ${
                              active
                                ? 'border-[#2EE6D6] bg-[#241835] text-white'
                                : 'border-white/10 bg-[#1B1228] text-slate-300 hover:border-white/25'
                            } ${!owned ? 'opacity-70' : ''} cursor-pointer`}
                          >
                            <span className="font-medium truncate">{sp.label}</span>
                            <span className="text-[10px] text-[#FF2E88] tabular-nums">
                              {owned ? (active ? 'Equipado' : 'Listo') : `${sp.price} m.`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-2">Llantas</span>
                    <div className="grid grid-cols-3 gap-2">
                      {RIM_OPTIONS.map((rm) => {
                        const owned = hasCosmetic('rims', rm.id, rm.price);
                        const active = shown.rims === rm.id;
                        return (
                          <button
                            key={rm.id}
                            type="button"
                                                        onClick={() =>
                              tryOn(
                                inspectCarId,
                                `${inspectCarId}:rims:${rm.id}`,
                                owned ? 0 : rm.price,
                                { rims: rm.id }
                              )
                            }
                            className={`flex flex-col items-center justify-center px-2 py-2.5 rounded-lg border text-xs transition-colors duration-150 ${
                              active
                                ? 'border-[#2EE6D6] bg-[#241835] text-white'
                                : 'border-white/10 bg-[#1B1228] text-slate-300 hover:border-white/25'
                            } ${!owned ? 'opacity-70' : ''} cursor-pointer`}
                          >
                            <span className="font-medium truncate">{rm.label}</span>
                            <span className="text-[10px] text-[#FF2E88] tabular-nums">
                              {owned ? (active ? 'Equipado' : 'Listo') : `${rm.price} m.`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Body kit: widebody, front aero, intakes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <PartGrid
                    title="Ensanchamiento"
                    options={WIDEBODY_OPTIONS}
                    current={shown.widebody ?? 'stock'}
                    cols="grid-cols-3"
                    isUnlocked={isUnlocked}
                    coins={save.coins}
                    owns={(id, price) => hasCosmetic('widebody', id, price)}
                    onPick={(id, price) =>
                      tryOn(inspectCarId, `${inspectCarId}:widebody:${id}`, price, {
                        widebody: id as CarCustomization['widebody'],
                      })
                    }
                  />
                  <PartGrid
                    title="Spoiler delantero"
                    options={FRONT_AERO_OPTIONS}
                    current={shown.frontAero ?? 'stock'}
                    cols="grid-cols-2 sm:grid-cols-4"
                    isUnlocked={isUnlocked}
                    coins={save.coins}
                    owns={(id, price) => hasCosmetic('frontAero', id, price)}
                    onPick={(id, price) =>
                      tryOn(inspectCarId, `${inspectCarId}:frontAero:${id}`, price, {
                        frontAero: id as CarCustomization['frontAero'],
                      })
                    }
                  />
                </div>
                <PartGrid
                  title="Entradas de aire"
                  options={INTAKE_OPTIONS}
                  current={shown.intake ?? 'stock'}
                  cols="grid-cols-2 sm:grid-cols-4"
                  isUnlocked={isUnlocked}
                  coins={save.coins}
                  owns={(id, price) => hasCosmetic('intake', id, price)}
                  onPick={(id, price) =>
                    tryOn(inspectCarId, `${inspectCarId}:intake:${id}`, price, {
                      intake: id as CarCustomization['intake'],
                    })
                  }
                />
                <PartGrid
                  title="Pegatinas JDM (usan el color del vinilo)"
                  options={DECAL_OPTIONS}
                  current={shown.decal ?? 'none'}
                  cols="grid-cols-3 sm:grid-cols-4 lg:grid-cols-7"
                  isUnlocked={isUnlocked}
                  coins={save.coins}
                  owns={(id, price) => hasCosmetic('decal', id, price)}
                  onPick={(id, price) =>
                    tryOn(inspectCarId, `${inspectCarId}:decal:${id}`, price, {
                      decal: id as CarCustomization['decal'],
                    })
                  }
                />
              </div>
            ) : (
              <div className="space-y-3">
                {UPGRADE_TIERS.map((up) => {
                  const lvl = custom.upgrades[up.key];
                  const isMax = lvl >= 3;
                  const nextPrice = isMax ? 0 : up.prices[lvl];
                  const canBuy = isUnlocked && !isMax && save.coins >= nextPrice;

                  return (
                    <div
                      key={up.key}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#1B1228] border border-white/10"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-bold text-white">{up.label}</span>
                          <span className="text-xs text-slate-400 tabular-nums">Nivel {lvl}/3</span>
                        </div>
                        <p className="text-xs text-slate-400">{up.effect}</p>
                        <div className="flex items-center gap-1.5 pt-1">
                          {[0, 1, 2].map((step) => (
                            <span
                              key={step}
                              className={`h-2 w-10 rounded-full ${
                                step < lvl ? 'bg-[#2EE6D6]' : 'bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyUpgrade(inspectCarId, up.key, nextPrice)}
                        className={`px-4 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors duration-150 min-h-[42px] tabular-nums ${
                          isMax
                            ? 'bg-[#7CFFB2]/18 text-[#7CFFB2] border border-[#7CFFB2]/40 cursor-default'
                            : canBuy
                            ? 'btn-primary cursor-pointer'
                            : 'bg-white/8 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'Nivel Máximo' : `Mejorar · ${nextPrice} monedas`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface PartOption {
  id: string;
  label: string;
  price: number;
  jp?: string;
}

/** Generic grid of buyable / equippable body-kit parts */
function PartGrid({
  title,
  options,
  current,
  cols,
  isUnlocked,
  coins,
  owns,
  onPick,
}: {
  title: string;
  options: PartOption[];
  current: string;
  cols: string;
  isUnlocked: boolean;
  coins: number;
  owns: (id: string, price: number) => boolean;
  onPick: (id: string, price: number) => void;
}) {
  return (
    <div>
      <span className="block text-xs font-semibold text-slate-300 mb-2">{title}</span>
      <div className={`grid ${cols} gap-2`}>
        {options.map((op) => {
          const owned = owns(op.id, op.price);
          const active = current === op.id;
          const blocked = !isUnlocked || (!owned && coins < op.price);
          return (
            <button
              key={op.id}
              type="button"
              onClick={() => onPick(op.id, owned ? 0 : op.price)}
              className={`flex flex-col items-center justify-center px-2 py-2.5 rounded-lg border text-xs transition-colors duration-150 ${
                active
                  ? 'border-[#2EE6D6] bg-[#241835] text-white'
                  : 'border-white/10 bg-[#1B1228] text-slate-300 hover:border-white/25'
              } ${blocked ? 'opacity-70' : ''} cursor-pointer`}
            >
              {op.jp && <span className="font-jp text-[11px] text-[#FF2E88] leading-none mb-1">{op.jp}</span>}
              <span className="font-medium truncate max-w-full">{op.label}</span>
              <span className="text-[10px] text-[#FF2E88] tabular-nums">
                {owned ? (active ? 'Equipado' : 'Listo') : `${op.price} m.`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
