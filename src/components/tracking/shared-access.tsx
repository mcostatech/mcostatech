"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { resumeTracking } from "../../app/rastreamento/actions";
import { trackingCode } from "../../lib/customer";
import { TrackingLookup } from "./lookup";

export function SharedAccess() {
  const router = useRouter();
  const [code, setCode] = useState<string | null>();
  useEffect(() => {
    let active = true;
    const frame = window.requestAnimationFrame(() => {
      const value = trackingCode(window.location.hash.slice(1));
      // Retire o fragmento antes da chamada ao servidor e mantenha o código na memória da página.
      window.history.replaceState(window.history.state, "", window.location.pathname);
      if (!value) {
        setCode(null);
        return;
      }
      setCode(value);
      void resumeTracking(value).then((resumed) => {
        if (active && resumed) router.replace("/rastreamento/ordem");
      }, () => undefined);
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
    };
  }, [router]);

  if (code === undefined) return <>
    <p role="status">Preparando a verificação…</p>
    <noscript><p>Use a consulta manual para informar o código recebido no atendimento.</p></noscript>
  </>;
  if (!code) return <p>Abra o link recebido no atendimento ou <Link className="text-link" href="/rastreamento">informe o código manualmente</Link>.</p>;
  return <TrackingLookup code={code} />;
}
