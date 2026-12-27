export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;

  const displayMode = typeof window.matchMedia === 'function'
    && window.matchMedia('(display-mode: standalone)').matches;
  const legacyStandalone = 'standalone' in navigator && Boolean(navigator.standalone);
  const androidWrapper = /(?:\?|&)android-app(?:=|&|$)/.test(window.location.search);
  return displayMode || legacyStandalone || androidWrapper;
}
