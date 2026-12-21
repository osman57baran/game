import { describe, it, expect } from 'vitest';
import { dsin, dcos, datan2, dhypot } from '../src/core/dmath';

describe('deterministik matematik', () => {
  it('Math ile neredeyse aynı sonuç verir', () => {
    let maxErr = 0;
    for (let i = 0; i < 20000; i++) {
      const x = (i - 10000) * 0.00731;
      maxErr = Math.max(maxErr, Math.abs(dsin(x) - Math.sin(x)), Math.abs(dcos(x) - Math.cos(x)));
      const y = Math.sin(i * 1.3) * 50;
      const z = Math.cos(i * 0.7) * 50;
      maxErr = Math.max(maxErr, Math.abs(datan2(y, z) - Math.atan2(y, z)), Math.abs(dhypot(y, z) - Math.hypot(y, z)));
    }
    expect(maxErr).toBeLessThan(1e-9);
    expect(datan2(0, -1)).toBeCloseTo(Math.PI, 12);
    expect(datan2(-0.0001, -1)).toBeCloseTo(Math.atan2(-0.0001, -1), 12);
  });
});
