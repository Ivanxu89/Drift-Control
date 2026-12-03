/** Shared state between the on-screen wheel/pedals and the game loop */
export interface TouchInput {
  active: boolean;
  /** -1 (full left) … 1 (full right) */
  steer: number;
  gas: boolean;
  brake: boolean;
}

export function createTouchInput(): TouchInput {
  return { active: false, steer: 0, gas: false, brake: false };
}

/** Touch phone/tablet, or forced with ?movil=1 (and disabled with ?movil=0) */
export function detectTouchDevice(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get('movil');
    if (param === '1') return true;
    if (param === '0') return false;
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches;
  } catch {
    return false;
  }
}

/** Best effort: fullscreen + landscape lock (Android Chrome). iOS ignores it and shows the rotate hint instead. */
export async function enterMobileFullscreen(): Promise<void> {
  try {
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    }
  } catch {
    /* not allowed */
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await orientation.lock?.('landscape');
  } catch {
    /* not supported */
  }
}

export function buzz(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
}
