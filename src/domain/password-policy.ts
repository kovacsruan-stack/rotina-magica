export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, reason: 'A senha é obrigatória.' };
  }
  if (password.length < 8) {
    return { valid: false, reason: 'A senha deve conter no mínimo 8 caracteres.' };
  }
  if (password.length > 128) {
    return { valid: false, reason: 'A senha deve conter no máximo 128 caracteres.' };
  }
  const allowedSymbols = '!@#$%^&*(),.?":{}|<>_-=+~' + String.fromCharCode(96) + '[]\\/;=\'';
  const hasNumberOrSymbol = /[0-9]/.test(password) || Array.from(password).some((character) => allowedSymbols.includes(character));
  if (!hasNumberOrSymbol) {
    return { valid: false, reason: 'A senha deve conter pelo menos um número ou símbolo especial.' };
  }
  return { valid: true };
}
