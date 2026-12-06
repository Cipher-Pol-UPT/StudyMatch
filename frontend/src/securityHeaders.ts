// the headers vite.config.ts sends on every page and file (#618), here so a test can hold the policy to what it is.
// only our own origin, plus what the app really uses from outside: Google Fonts, GIPHY (search and the GIFs), the
// Spotify player on profiles, and blob:/data: for photo previews, downloads and the 3D map.
// frame-ancestors stops other sites from framing StudyMatch
export function contentSecurityPolicy(dev: boolean): string {
  return [
    "default-src 'self'",
    // vite's dev server puts the hot reload in an inline script and the css in inline <style> tags,
    // the built app has neither, so only dev allows them. the 3D map's model decoder is WebAssembly, which
    // 'wasm-unsafe-eval' lets run without allowing eval for javascript
    `script-src 'self' 'wasm-unsafe-eval'${dev ? " 'unsafe-inline'" : ''}`,
    `style-src 'self' https://fonts.googleapis.com${dev ? " 'unsafe-inline'" : ''}`,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://*.giphy.com",
    "media-src 'self' blob:",
    // 'self' covers the chat's websocket too, ws: and wss: would allow any host
    "connect-src 'self' https://api.giphy.com",
    "worker-src 'self' blob:",
    'frame-src https://open.spotify.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

// dev is npm run dev, the rest is vite preview, which is what gets hosted
export function securityHeaders(dev: boolean): Record<string, string> {
  return {
    'Content-Security-Policy': contentSecurityPolicy(dev),
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
  };
}
