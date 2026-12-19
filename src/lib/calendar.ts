export const weekdays = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

type Closure = { starts_on: string; ends_on: string; active: boolean };

export function addBusinessDays(start: string, days: number, operatingDays: number[], closures: Closure[]) {
  const date = new Date(start + "T00:00:00Z");
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== start ||
    !Number.isInteger(days) || days < 0 || days > 120 || !operatingDays.length) return null;
  if (days === 0) return start;
  let count = 0;
  for (let index = 0; index < 3650; index++) {
    date.setUTCDate(date.getUTCDate() + 1);
    const candidate = date.toISOString().slice(0, 10);
    if (!operatingDays.includes(date.getUTCDay()) ||
      closures.some((closure) => closure.active && closure.starts_on <= candidate && candidate <= closure.ends_on)) continue;
    count += 1;
    if (count === days) return candidate;
  }
  return null;
}
