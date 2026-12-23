"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { Result } from "@/app/actions";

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

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || (confirm && !window.confirm(confirm))) return;
    busy.current = true;
    const data = new FormData(event.currentTarget);
    start(async () => {
      let next: Result;
      try {
        next = await action(data);
      } catch {
        next = { error: "Could not save. Check your internet connection and try again." };
      }
      busy.current = false;
      setResult(next ?? {});
      if (next?.go) router.push(next.go);
      else if (next?.ok && resetOnOk) ref.current?.reset();
    });
  }

  return (
    <form ref={ref} onSubmit={onSubmit} className={className}>
      {children}
      <div className="form-end">
        <button type="submit" disabled={pending} className={quiet ? "link-button" : "button"}>{pending ? "Please wait…" : submit}</button>
        <span role="status" className={result.error ? "error" : "ok"}>{result.error ?? result.ok}</span>
      </div>
    </form>
  );
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  return <button type="button" className="button no-print" onClick={() => window.print()}>{label}</button>;
}
