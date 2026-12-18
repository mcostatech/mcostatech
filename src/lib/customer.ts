export function normalizePhone(value: string) {
  if (!/^[0-9+().\s-]+$/.test(value)) return null;
  const digits = value.replace(/[^0-9]/g, "");
  if (!/^(55)?[1-9][0-9](9[0-9]{8}|[2-5][0-9]{7})$/.test(digits)) return null;
  return digits.length > 11 ? digits : "55" + digits;
}

export function normalizeCpf(value: string) {
  if (!/^[0-9.\s-]+$/.test(value)) return null;
  const digits = value.replace(/[^0-9]/g, "");
  if (!/^[0-9]{11}$/.test(digits) || digits === digits[0].repeat(11)) return null;
  const check = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index++) sum += Number(digits[index]) * (length + 1 - index);
    return ((sum * 10) % 11) % 10 === Number(digits[length]);
  };
  return check(9) && check(10) ? digits : null;
}

export function verificationDigits(value: string) {
  return /^[0-9]{6}$/.test(value) ? value : null;
}

export function trackingCode(value: string) {
  const code = value.trim().toLowerCase().replace(/[\s-]/g, "");
  return /^[a-f0-9]{36}$/.test(code) ? code : null;
}
