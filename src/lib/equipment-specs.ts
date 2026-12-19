export const equipmentSpecFields = [
  ["processor", "Processador"],
  ["ram", "Memória RAM"],
  ["storage", "Armazenamento"],
  ["graphics", "Placa de vídeo"],
  ["system", "Sistema operacional"],
] as const;

export const equipmentSpecFieldLength = 120;
export const equipmentSpecsLength = 3000;

export function splitEquipmentSpecs(specs: string | null | undefined) {
  const values: Partial<Record<(typeof equipmentSpecFields)[number][0], string>> = {};
  const other: string[] = [];
  for (const line of (specs ?? "").split(/\r?\n/)) {
    const field = equipmentSpecFields.find(([, label]) => line.startsWith(label + ": "));
    const value = field ? line.slice(field[1].length + 2) : "";
    if (field && value.length > 0 && value.length <= equipmentSpecFieldLength && values[field[0]] === undefined) {
      values[field[0]] = value;
    } else {
      other.push(line);
    }
  }
  return { values, other: other.join("\n").trim() };
}

export function joinEquipmentSpecs(values: Partial<Record<(typeof equipmentSpecFields)[number][0], string>>, other: string) {
  return [...equipmentSpecFields.map(([name, label]) => values[name] ? label + ": " + values[name] : ""), other]
    .filter(Boolean).join("\n");
}
