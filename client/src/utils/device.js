const DISPLAYS_CACHE_KEY = 'teleprompter_displays_v1';

export function getDeviceName() {
  if (typeof navigator === 'undefined') return 'External Device';
  const ua = navigator.userAgent || '';
  let os = 'Desktop';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Macintosh/i.test(ua)) os = 'Mac';
  else if (/Windows/i.test(ua)) os = 'Windows';

  let browser = '';
  if (/CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/Firefox/i.test(ua)) browser = 'Firefox';
  else if (/Edg/i.test(ua)) browser = 'Edge';

  return browser ? `${os} (${browser})` : os;
}

export function formatScreenLabel(screen, fallback) {
  if (!screen) return fallback;
  const label = screen.label?.trim() || fallback;
  return `${label} (${screen.width}×${screen.height})`;
}

export async function detectConnectedDisplays(interactive = false) {
  const fallbackInternal =
    typeof window !== 'undefined' && window.screen
      ? `${getDeviceName()} (${window.screen.width}×${window.screen.height})`
      : 'Internal Display';

  try {
    if ('getScreenDetails' in window) {
      const perm = await navigator.permissions
        ?.query({ name: 'window-management' })
        .catch(() => null);

      if (interactive || !perm || perm.state === 'granted') {
        const details = await window.getScreenDetails();
        const internalScreen =
          details.screens.find((s) => s.isInternal) || details.currentScreen;
        const externalScreen =
          details.screens.find((s) => !s.isInternal) ||
          details.screens.find((s) => s !== details.currentScreen);

        const result = {
          internalName: formatScreenLabel(internalScreen, fallbackInternal),
          externalName: externalScreen
            ? formatScreenLabel(externalScreen, 'External HDMI Display')
            : '',
          needsPermission: false,
        };

        try {
          localStorage.setItem(DISPLAYS_CACHE_KEY, JSON.stringify(result));
        } catch {
          // ignore
        }
        return result;
      }

      if (perm.state === 'prompt') {
        return {
          internalName: fallbackInternal,
          externalName: window.screen?.isExtended ? 'External HDMI Display' : '',
          needsPermission: true,
        };
      }
    }
  } catch {
    // ignore permission/API errors
  }

  return {
    internalName: fallbackInternal,
    externalName:
      typeof window !== 'undefined' && window.screen?.isExtended
        ? 'External HDMI Display'
        : '',
    needsPermission: false,
  };
}

export async function openExternalDisplayWindow({ targetScreen = null, onBlocked, onDetected } = {}) {
  const url = `${window.location.origin}/prompter?mode=external`;
  const fallbackLeft =
    (window.screen.availLeft || 0) + (window.screen.availWidth || window.screen.width || 1280);
  const left = targetScreen ? targetScreen.availLeft : fallbackLeft;
  const top = targetScreen ? targetScreen.availTop : 0;
  const width = targetScreen ? targetScreen.availWidth : 1280;
  const height = targetScreen ? targetScreen.availHeight : 720;

  const win = window.open(
    url,
    'teleprompter-external-monitor',
    `popup=yes,left=${left},top=${top},width=${width},height=${height}`
  );

  if (!win) {
    if (onBlocked) onBlocked();
    return null;
  }

  if (!targetScreen && 'getScreenDetails' in window) {
    try {
      const details = await window.getScreenDetails();
      const ext =
        details.screens.find((s) => !s.isInternal) ||
        details.screens.find((s) => s !== details.currentScreen);
      if (ext) {
        if (onDetected) onDetected(ext);
        win.moveTo(ext.availLeft, ext.availTop);
        win.resizeTo(ext.availWidth, ext.availHeight);
        setTimeout(() => {
          try {
            win.moveTo(ext.availLeft, ext.availTop);
            win.resizeTo(ext.availWidth, ext.availHeight);
          } catch {
            // ignore
          }
        }, 300);
      }
    } catch {
      // Safari or permission denied: user can drag popup onto HDMI monitor
    }
  }

  win.focus();
  return win;
}
