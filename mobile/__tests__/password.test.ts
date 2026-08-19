import { evaluatePassword, passwordErrorMessage } from '@/lib/password';

describe('evaluatePassword', () => {
  it('accepts a strong password', () => {
    const result = evaluatePassword('MyP@ss1234');
    expect(result.isValid).toBe(true);
    expect(result.checks.every((c) => c.ok)).toBe(true);
  });

  it('rejects a short password', () => {
    const result = evaluatePassword('Ab1!');
    expect(result.isValid).toBe(false);
    expect(result.checks.find((c) => c.id === 'length')?.ok).toBe(false);
  });

  it('rejects password without uppercase', () => {
    const result = evaluatePassword('myp@ss1234');
    expect(result.isValid).toBe(false);
    expect(result.checks.find((c) => c.id === 'upper')?.ok).toBe(false);
  });

  it('rejects password without digit', () => {
    const result = evaluatePassword('MyP@ssword');
    expect(result.isValid).toBe(false);
    expect(result.checks.find((c) => c.id === 'digit')?.ok).toBe(false);
  });

  it('rejects password without symbol', () => {
    const result = evaluatePassword('MyPass1234');
    expect(result.isValid).toBe(false);
    expect(result.checks.find((c) => c.id === 'symbol')?.ok).toBe(false);
  });
});

describe('passwordErrorMessage', () => {
  it('returns null for valid password', () => {
    expect(passwordErrorMessage('MyP@ss1234')).toBeNull();
  });

  it('returns descriptive error for invalid password', () => {
    const msg = passwordErrorMessage('short');
    expect(msg).toContain('Password needs:');
  });
});
