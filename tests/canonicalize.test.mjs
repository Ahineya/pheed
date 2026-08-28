import { describe, expect, it } from 'vitest';
import { canonicalizeUrl } from '../server/canonicalize.mjs';

describe('canonicalizeUrl', () => {
  it('removes fragments and common tracking params', () => {
    expect(canonicalizeUrl('HTTPS://Example.com/a/?b=2&utm_source=x&fbclid=y&a=1#section')).toBe('https://example.com/a?a=1&b=2');
  });

  it('normalizes trailing slashes and default ports', () => {
    expect(canonicalizeUrl('https://Example.com:443/path///?q=test')).toBe('https://example.com/path?q=test');
  });

  it('rejects non-web URLs', () => {
    expect(() => canonicalizeUrl('file:///etc/passwd')).toThrow('http or https');
    expect(() => canonicalizeUrl('javascript:alert(1)')).toThrow('http or https');
  });
});
