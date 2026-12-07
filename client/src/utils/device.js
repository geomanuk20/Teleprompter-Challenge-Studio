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

export async function detectExternalDisplay() {
  try {
    if ('getScreenDetails' in window) {
      const perm = await navigator.permissions
        ?.query({ name: 'window-management' })
        .catch(() => null);
      if (!perm || perm.state === 'granted') {
        const details = await window.getScreenDetails();
        const ext =
          details.screens.find((s) => !s.isInternal) ||
          details.screens.find((s) => s !== details.currentScreen);
        if (ext) {
          const label = ext.label?.trim() || 'External Display';
          return `${label} (${ext.width}×${ext.height})`;
        }
      }
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.screen?.isExtended) {
    return 'External HDMI Display';
  }
  return '';
}
