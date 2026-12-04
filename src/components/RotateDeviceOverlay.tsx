import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

/** Full-screen hint shown on touch devices held in portrait: the game is played in landscape */
export function RotateDeviceOverlay() {
  const query = '(orientation: portrait)';
  const [portrait, setPortrait] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setPortrait(mq.matches);
    mq.addEventListener('change', onChange);
    window.addEventListener('resize', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('resize', onChange);
    };
  }, []);

  if (!portrait) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 px-8 text-center bg-[#06050B]/95 backdrop-blur-md">
      <div className="relative w-28 h-28 grid place-items-center">
        <div className="absolute inset-0 rounded-full bg-[#2EE6D6]/10 border border-[#2EE6D6]/30" />
        <Smartphone className="rotate-hint w-14 h-14 text-[#2EE6D6]" strokeWidth={1.6} />
      </div>
      <div>
        <div className="font-jp text-xs font-bold tracking-[0.35em] text-[#FF2E88] mb-2">ヨコ画面</div>
        <h2 className="font-display text-3xl font-bold italic text-white leading-tight">Gira el móvil</h2>
        <p className="mt-2 text-sm text-slate-400 max-w-[260px] mx-auto">
          Drift Control se juega en horizontal: una flecha a cada lado para girar y el coche acelera solo.
        </p>
      </div>
    </div>
  );
}
