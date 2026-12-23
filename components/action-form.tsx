"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { Result } from "@/app/actions";
import { fillFields, keepDraft, OFFLINE, readFields, RELOAD, siteUpdated, takeDraft, UPDATED, type FieldDraft } from "@/lib/draft";

/** Form that runs a server action, keeps what was typed when there is an error, and shows the outcome. */
export function ActionForm({ action, children, submit, confirm, className, quiet, resetOnOk }: {
  action: (form: FormData) => Promise<Result>;
  children?: ReactNode; submit: string; confirm?: string; className?: string; quiet?: boolean; resetOnOk?: boolean;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const busy = useRef(false); // blocks a double click before React re-renders
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>({});

  useEffect(() => {
    const form = ref.current;
    if (!form || !onlyOne(form, submit)) return;
    const draft = takeDraft<FieldDraft>(submit);
    if (!draft) return;
    for (let box = form.closest("details"); box; box = box.parentElement?.closest("details") ?? null) box.open = true;
    fillFields(form, draft).then(() => { setResult({ error: UPDATED }); form.scrollIntoView({ block: "center" }); });
  }, [submit]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || (confirm && !window.confirm(confirm))) return;
    busy.current = true;
    const form = event.currentTarget, data = new FormData(form);
    start(async () => {
      let next: Result;
      try {
        next = await action(data);
      } catch (error) {
        next = { error: siteUpdated(error) ? RELOAD : OFFLINE };
        if (siteUpdated(error) && onlyOne(form, submit) && keepDraft(submit, readFields(form))) return location.reload();
      }
      busy.current = false;
      setResult(next ?? {});
      if (next?.go) router.push(next.go);
      else if (next?.ok && resetOnOk) ref.current?.reset();
    });
  }

  return (
    <form ref={ref} data-form={submit} onSubmit={onSubmit} className={className}>
      {children}
      <div className="form-end">
        <button type="submit" disabled={pending} className={quiet ? "link-button" : "button"}>{pending ? "Please wait…" : submit}</button>
        <span role="status" className={result.error ? "error" : "ok"}>{result.error ?? result.ok}</span>
      </div>
    </form>
  );
}

/** Lists repeat the same form per family, so a draft there could land on the wrong one. */
const onlyOne = (form: HTMLFormElement, submit: string) => document.querySelectorAll(`form[data-form="${CSS.escape(submit)}"]`).length === 1 && form.isConnected;

export function PrintButton({ label = "Print" }: { label?: string }) {
  return <button type="button" className="button no-print" onClick={() => window.print()}>{label}</button>;
}
