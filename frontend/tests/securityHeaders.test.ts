import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, securityHeaders } from '../src/securityHeaders';

// the policy as a map from directive to its sources
function directives(policy: string): Map<string, string[]> {
  return new Map(policy.split('; ').map(directive => {
    const [name, ...sources] = directive.split(' ');
    return [name, sources];
  }));
}

describe('the security headers the frontend sends (#618)', () => {
  it('sends the three headers, and no other site can frame the pages', () => {
    // Act
    const headers = securityHeaders(false);

    // Assert
    expect(Object.keys(headers)).toEqual(['Content-Security-Policy', 'X-Frame-Options', 'X-Content-Type-Options']);
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(directives(headers['Content-Security-Policy']).get('frame-ancestors')).toEqual(["'none'"]);
  });

  it('lets the hosted app run no inline code, no eval and no websocket to another host', () => {
    // Act
    const policy = contentSecurityPolicy(false);

    // Assert
    expect(policy).not.toContain("'unsafe-inline'");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).not.toMatch(/\bwss?:/);
    expect(directives(policy).get('script-src')).toEqual(["'self'", "'wasm-unsafe-eval'"]);
    expect(directives(policy).get('object-src')).toEqual(["'none'"]);
  });

  it('only loads from outside what the app uses: Google Fonts, GIPHY and the Spotify player', () => {
    // Act
    const policy = directives(contentSecurityPolicy(false));

    // Assert
    expect(policy.get('style-src')).toEqual(["'self'", 'https://fonts.googleapis.com']);
    expect(policy.get('font-src')).toEqual(["'self'", 'https://fonts.gstatic.com']);
    expect(policy.get('connect-src')).toEqual(["'self'", 'https://api.giphy.com']);
    expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:', 'https://*.giphy.com']);
    expect(policy.get('frame-src')).toEqual(['https://open.spotify.com']);
  });

  it('only adds inline scripts and styles in dev, for the hot reload, and nothing else', () => {
    // Act
    const dev = directives(contentSecurityPolicy(true));
    const hosted = directives(contentSecurityPolicy(false));

    // Assert
    for (const [name, sources] of hosted) {
      const extra = dev.get(name)?.filter(source => !sources.includes(source));
      expect(extra).toEqual(name === 'script-src' || name === 'style-src' ? ["'unsafe-inline'"] : []);
    }
    expect([...dev.keys()]).toEqual([...hosted.keys()]);
  });
});
