declare global {
  interface Window {
    serverForgeDesktop?: {
      platform: string;
      isDesktop: boolean;
      openMiniWindow?: (serverId: string) => Promise<boolean>;
    };
  }
}

export function isDesktopElectron(): boolean {
  if (import.meta.env.VITE_ELECTRON_BUILD === 'true') {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  if (window.serverForgeDesktop?.isDesktop) {
    return true;
  }
  return /\bElectron\b/i.test(window.navigator?.userAgent || '');
}
