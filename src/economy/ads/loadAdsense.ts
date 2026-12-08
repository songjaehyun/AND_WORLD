import { getAdsConfig } from './adsConfig';

const SCRIPT_ID = 'and-world-adsbygoogle';

let initPromise: Promise<void> | null = null;

/**
 * Ensure the AdSense / Ad Placement API script is present and `adBreak` /
 * `adConfig` shims exist. Safe to call multiple times.
 *
 * Site verification uses the same `ca-pub-…` client as index.html.
 * Native AdMob Mobile Ads SDK is NOT used — this is a browser H5 path.
 */
export function ensureAdsenseLoaded(): Promise<void> {
  if (typeof document === 'undefined') {
    return Promise.resolve();
  }
  if (initPromise) return initPromise;

  initPromise = new Promise((resolve) => {
    const config = getAdsConfig();
    installPlacementShims();

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    const already =
      existing ??
      document.querySelector<HTMLScriptElement>(
        'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]',
      );

    if (already) {
      applyAdmobDataAttrs(already, config);
      softAdConfig();
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.adsenseClient)}`;
    script.dataset.adClient = config.adsenseClient;
    applyAdmobDataAttrs(script, config);
    if (import.meta.env.DEV) {
      script.dataset.adbreakTest = 'on';
    }

    script.addEventListener('load', () => {
      softAdConfig();
      resolve();
    });
    script.addEventListener('error', () => {
      // Still resolve — provider will report unavailable.
      resolve();
    });
    document.head.appendChild(script);
  });

  return initPromise;
}

function installPlacementShims(): void {
  window.adsbygoogle = window.adsbygoogle || [];
  if (typeof window.adBreak !== 'function') {
    window.adBreak = (o) => {
      window.adsbygoogle!.push(o);
    };
  }
  if (typeof window.adConfig !== 'function') {
    window.adConfig = (o) => {
      window.adsbygoogle!.push(o);
    };
  }
}

function applyAdmobDataAttrs(
  script: HTMLScriptElement,
  config: ReturnType<typeof getAdsConfig>,
): void {
  // Used when the game is embedded in an AdMob-registered WebView.
  // Pure browser inventory still goes through AdSense via data-ad-client.
  if (config.admobRewardedAdUnitId) {
    script.dataset.admobRewardedSlot = config.admobRewardedAdUnitId;
  }
  if (config.admobAppId) {
    script.dataset.adHost = config.admobAppId;
  }
}

function softAdConfig(): void {
  try {
    window.adConfig?.({ sound: 'on', preloadAdBreaks: 'on' });
  } catch {
    // Ignore — API may not be ready yet.
  }
}

export function isAdPlacementApiReady(): boolean {
  return typeof window.adBreak === 'function';
}
