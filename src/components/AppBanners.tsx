import { useEffect, useState } from "react";

/** The bundle this tab is running ("assets/index-abc123.js"), to compare with what the server now serves. */
const runningBuild = () => {
  const s = [...document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]')].map((x) => x.getAttribute("src") ?? "").find((src) => /assets\/index-[\w-]+\.js/.test(src));
  return s?.match(/assets\/index-[\w-]+\.js/)?.[0];
};

/**
 * Two quiet banners: offline (work stays on this device; AI features return on reconnect), and a
 * new version deployed while this tab was open (so it isn't left talking to a newer server with
 * old code). Projects save themselves, so reloading is safe.
 */
export function AppBanners() {
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  const [update, setUpdate] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const on = () => setOffline(false), off = () => setOffline(true);
    addEventListener("online", on);
    addEventListener("offline", off);
    return () => (removeEventListener("online", on), removeEventListener("offline", off));
  }, []);

  useEffect(() => {
    const mine = runningBuild();
    if (!mine) return; // the dev server has no bundle to compare
    let stop = false;
    const check = async () => {
      if (stop || document.visibilityState !== "visible" || navigator.onLine === false) return;
      try {
        const h = await fetch("/api/health", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null));
        if (h?.build && h.build !== mine) setUpdate(true);
      } catch {}
    };
    const t = setInterval(check, 5 * 60_000);
    const onVis = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVis);
    return () => ((stop = true), clearInterval(t), document.removeEventListener("visibilitychange", onVis));
  }, []);

  if (!offline && (!update || dismissed)) return null;
  return (
    <div className="app-banners" role="status" aria-live="polite">
      {offline && (
        <div className="app-banner offline">
          <span className="app-banner-dot" aria-hidden />
          You're offline. Your work is saved on this device; search, AI and exports that need the server come back when you reconnect.
        </div>
      )}
      {update && !dismissed && !offline && (
        <div className="app-banner update">
          <span className="app-banner-dot" aria-hidden />
          A new version of Rookker is ready. Your projects are saved.
          <button className="btn primary" onClick={() => location.reload()}>Reload</button>
          <button className="btn ghost" onClick={() => setDismissed(true)}>Later</button>
        </div>
      )}
    </div>
  );
}
