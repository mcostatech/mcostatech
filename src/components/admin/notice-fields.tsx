"use client";

import { useState } from "react";
import type { Announcement } from "../../types/database";
import { TrackingNotices } from "../tracking/notices";

export function NoticeFields({ notice }: { notice?: Announcement }) {
  const [title, setTitle] = useState(notice?.title ?? "");
  const [description, setDescription] = useState(notice?.description ?? "");
  const [priority, setPriority] = useState(notice?.priority ?? 0);
  return <>
    {notice && <input type="hidden" name="id" value={notice.id} />}
    <label>Título<input name="title" required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label>Descrição<textarea name="description" required maxLength={1500} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <div className="wizard-fields">
      <label>Início<input name="starts_on" type="date" required defaultValue={notice?.starts_on} /></label>
      <label>Término<input name="ends_on" type="date" required defaultValue={notice?.ends_on} /></label>
      <label>Prioridade<select name="priority" value={priority} onChange={(event) => setPriority(Number(event.target.value))}>
        <option value="0">Normal</option><option value="1">Importante</option><option value="2">Alta</option>
      </select></label>
      <label>Exibição<select name="placement" defaultValue={notice?.placement ?? "rastreamento"}>
        <option value="rastreamento">Consulta e ordem</option><option value="consulta">Somente consulta</option><option value="ordem">Somente ordem</option>
      </select></label>
    </div>
    <label className="check-field"><input name="active" type="checkbox" defaultChecked={notice?.active ?? true} /> Publicar no período selecionado</label>
    {title.trim() && description.trim() && <div className="notice-preview">
      <p className="admin-muted">Prévia no acompanhamento</p>
      <TrackingNotices items={[{ title, description, priority }]} />
    </div>}
  </>;
}
