import Link from "next/link";
import { equipmentSpecFieldLength, equipmentSpecFields, equipmentSpecsLength, splitEquipmentSpecs } from "../../lib/equipment-specs";
import type { Customer, Equipment } from "../../types/database";

export function CustomerFields({ value }: { value?: Customer }) {
  return (
    <>
      <label>Nome<input name="name" required maxLength={120} defaultValue={value?.name} /></label>
      <label>Telefone com DDD<input name="phone" type="tel" required maxLength={30} defaultValue={value?.phone} /></label>
      <label>CPF opcional<input name="cpf" inputMode="numeric" autoComplete="off" maxLength={20} defaultValue={value?.cpf ?? ""} /></label>
      <label>E-mail<input name="email" type="email" maxLength={254} defaultValue={value?.email ?? ""} /></label>
      <label>Observações internas<textarea name="notes" maxLength={2000} defaultValue={value?.notes ?? ""} /></label>
    </>
  );
}

export function EquipmentFields({ value }: { value?: Equipment }) {
  const specs = splitEquipmentSpecs(value?.technical_specs);
  return (
    <>
      <label>Tipo<input name="kind" required maxLength={80} defaultValue={value?.kind} /></label>
      <label>Marca<input name="brand" maxLength={100} defaultValue={value?.brand ?? ""} /></label>
      <label>Modelo<input name="model" maxLength={100} defaultValue={value?.model ?? ""} /></label>
      <label>Número de série<input name="serial_number" maxLength={150} defaultValue={value?.serial_number ?? ""} /></label>
      {equipmentSpecFields.map(([name, label]) => <label key={name}>{label}
        <input name={name} maxLength={equipmentSpecFieldLength} defaultValue={specs.values[name] ?? ""} />
      </label>)}
      <label>Outras especificações<textarea name="technical_specs" maxLength={equipmentSpecsLength} defaultValue={specs.other} /></label>
      <label>Observações internas<textarea name="notes" maxLength={2000} defaultValue={value?.notes ?? ""} /></label>
    </>
  );
}

export function AdminPageHeader({ title, createHref, createLabel }: { title: string; createHref?: string; createLabel?: string }) {
  return (
    <div className="admin-toolbar">
      <h1>{title}</h1>
      {createHref && createLabel && <Link className="btn btn--primary" href={createHref}>{createLabel}</Link>}
    </div>
  );
}
