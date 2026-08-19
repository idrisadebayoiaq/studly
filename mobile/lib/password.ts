export type PasswordCheck = {
  id: string;
  label: string;
  ok: boolean;
};

export type PasswordValidation = {
  checks: PasswordCheck[];
  isValid: boolean;
};

const SYMBOL_RE = /[^A-Za-z0-9]/;

export function evaluatePassword(password: string): PasswordValidation {
  const checks: PasswordCheck[] = [
    { id: 'length', label: 'At least 8 characters', ok: password.length >= 8 },
    { id: 'lower', label: 'One lowercase letter (a–z)', ok: /[a-z]/.test(password) },
    { id: 'upper', label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(password) },
    { id: 'digit', label: 'One digit (0–9)', ok: /\d/.test(password) },
    { id: 'symbol', label: 'One symbol (e.g. !@#$%)', ok: SYMBOL_RE.test(password) },
  ];
  return { checks, isValid: checks.every((c) => c.ok) };
}

export function passwordErrorMessage(password: string): string | null {
  const { isValid, checks } = evaluatePassword(password);
  if (isValid) return null;
  const missing = checks.filter((c) => !c.ok).map((c) => c.label.toLowerCase());
  return `Password needs: ${missing.join(', ')}`;
}
