import { describe, expect, it } from 'vitest';
import {
  decodeBase32,
  formatTotpCode,
  generateTotpCode,
  getTotpRemainingSeconds,
  normalizeTotpSecret,
} from './totp';

describe('TOTP 2FA Generator (RFC 6238)', () => {
  // RFC 6238 SHA-1 test secret: ASCII "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
  const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

  it('normalizes Base32 secrets with spaces, hyphens, lowercase, and otpauth:// URIs', () => {
    expect(normalizeTotpSecret('jbsw y3dp ehp k3pxp')).toBe('JBSWY3DPEHPK3PXP');
    expect(normalizeTotpSecret('jbsw-y3dp-ehpk-3pxp===')).toBe('JBSWY3DPEHPK3PXP');
    expect(
      normalizeTotpSecret(
        'otpauth://totp/KTIT:admin@gmail.com?secret=jbsw%20y3dp%20ehpk3pxp&issuer=KTIT',
      ),
    ).toBe('JBSWY3DPEHPK3PXP');
    expect(decodeBase32('INVALID!@#')).toBeNull();
    expect(decodeBase32('')).toBeNull();
  });

  it('matches official RFC 6238 SHA-1 6-digit test vectors accurately', async () => {
    // T = 59s -> RFC 6238 8-digit = 94287082 -> 6-digit = 287082
    expect(await generateTotpCode(RFC_SECRET, 59_000)).toBe('287082');
    // T = 1111111109s -> RFC 6238 8-digit = 07081804 -> 6-digit = 081804
    expect(await generateTotpCode(RFC_SECRET, 1_111_111_109_000)).toBe('081804');
    // With spaces & lowercase
    expect(await generateTotpCode('gezd gnbv gy3t qojq gezd gnbv gy3t qojq', 59_000)).toBe(
      '287082',
    );
    expect(await generateTotpCode('not-valid-base32!@#', 59_000)).toBeNull();
  });

  it('formats 6-digit code and computes 30s remaining window cleanly', () => {
    expect(formatTotpCode('287082')).toBe('287 082');
    expect(getTotpRemainingSeconds(0)).toBe(30);
    expect(getTotpRemainingSeconds(29_000)).toBe(1);
    expect(getTotpRemainingSeconds(30_000)).toBe(30);
  });
});
