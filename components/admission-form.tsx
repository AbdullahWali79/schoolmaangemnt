"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { admit, findFamilies, type FamilyMatch } from "@/app/actions";
import { keepDraft, OFFLINE, RELOAD, siteUpdated, takeDraft, UPDATED } from "@/lib/draft";
import { familyNo, rs } from "@/lib/format";
import { FamilyInputs, Field, StudentInputs, type ClassRow } from "./fields";

type Values = Record<string, string>;
const newChild = (): Values => ({ religion: "Islam", monthly_concession: "0" });

export function AdmissionForm({ classes, date, linked, fees }: { fees: boolean; classes: ClassRow[]; date: string; linked?: FamilyMatch }) {
  const router = useRouter();
  const [family, setFamily] = useState<Values>({});
  const [link, setLink] = useState<FamilyMatch | undefined>(linked);
  const [children, setChildren] = useState<Values[]>([newChild()]);
  const [admissionDate, setAdmissionDate] = useState(date);
  const [bill, setBill] = useState({ admission: true, month: true, year: true });
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<FamilyMatch[]>([]);
  const [error, setError] = useState("");
  const busy = useRef(false); // blocks a double click before React re-renders
  const [pending, start] = useTransition();

  useEffect(() => {
    const draft = takeDraft<{ family: Values; link?: FamilyMatch; children: Values[]; admissionDate: string; bill: typeof bill }>("admission");
    if (!draft) return;
    setFamily(draft.family);
    setLink(draft.link);
    setChildren(draft.children);
    setAdmissionDate(draft.admissionDate);
    setBill(draft.bill);
    setError(UPDATED);
  }, []);

  /** After an update of the site the page is loaded again with everything typed so far. */
  function failed(error: unknown, message: string) {
    if (!siteUpdated(error)) return setError(message);
    if (keepDraft("admission", { family, link, children, admissionDate, bill })) location.reload();
    else setError(RELOAD);
  }

  // A complete CNIC in the new-family form is looked up too, so a second record is never made by mistake.
  const cnic = (family.father_cnic ?? "").replace(/\D/g, "");
  const term = search.trim().length >= 3 ? search.trim() : cnic.length === 13 ? cnic : "";

  useEffect(() => {
    if (link || !term) { setFound([]); return; }
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const matches = await findFamilies(term);
        if (current) setFound(matches);
      } catch (e) {
        if (current) failed(e, "Family search failed. Check your internet connection.");
      }
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [term, link]);

  const edit = (index: number, name: string, value: string) =>
    setChildren((all) => all.map((c, i) => (i === index ? { ...c, [name]: value } : c)));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setError("");
    start(async () => {
      try {
        const result = await admit({ familyId: link?.id ?? null, family, admission_date: admissionDate, children, bill });
        if (result.error) setError(result.error);
        else if (result.go) router.push(result.go);
      } catch (e) {
        failed(e, OFFLINE);
      } finally {
        busy.current = false;
      }
    });
  }

  const chosen = children.map((c) => classes.find((k) => String(k.id) === c.class_id));
  const monthly = children.reduce((sum, c, i) => sum + Math.max(0, (chosen[i]?.monthly_fee ?? 0) - (Number(c.monthly_concession) || 0)), 0);

  return (
    <form onSubmit={submit}>
      <section className="panel">
        <h2>1. Family <span className="urdu" lang="ur" dir="rtl">خاندان</span></h2>
        {link ? (
          <div className="linked">
            <div>
              <strong>{link.father_name}</strong> · {familyNo(link.id)} · {link.father_cnic}
              <p>{link.children.length ? `Already here: ${link.children.join(", ")}` : "No active children yet"}</p>
            </div>
            <button type="button" className="link-button" onClick={() => setLink(undefined)}>Use a different family</button>
          </div>
        ) : (
          <>
            <Field label="Does a brother or sister already study here? Search by name, CNIC or WhatsApp number" wide>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </Field>
            {found.length > 0 && (
              <ul className="matches">
                {found.map((f) => (
                  <li key={f.id}>
                    <div><strong>{f.father_name}</strong> · {f.father_cnic} · {f.phone}<p>{f.children.join(", ") || "No active children"}</p></div>
                    <button type="button" className="button small" onClick={() => { setLink(f); setSearch(""); }}>Link to this family</button>
                  </li>
                ))}
              </ul>
            )}
            {search.trim().length >= 3 && found.length === 0 && <p className="muted">No family found. Fill in the details below to add a new one.</p>}
            <h3>New family</h3>
            <FamilyInputs bind={(name) => ({ name, value: family[name] ?? "", onChange: (e: any) => setFamily((f) => ({ ...f, [name]: e.target.value })) })} />
          </>
        )}
      </section>

      {children.map((child, i) => (
        <section className="panel" key={i}>
          <h2>{i + 2}. {child.name?.trim() || `Child ${i + 1}`}
            {children.length > 1 && <button type="button" className="link-button" onClick={() => { if (window.confirm(`Remove ${child.name?.trim() || `Child ${i + 1}`} from this form? What you typed for this child is lost.`)) setChildren((all) => all.filter((_, k) => k !== i)); }}>Remove</button>}
          </h2>
          <StudentInputs photo={{ name: `photo_${i}`, value: child.photo ?? "", onChange: (photo) => edit(i, "photo", photo) }} fees={fees} classes={classes} bind={(name) => ({ name: `${name}_${i}`, value: child[name] ?? "", onChange: (e: any) => edit(i, name, e.target.value) })} />
        </section>
      ))}
      {children.length < 10 && <button type="button" className="button secondary" onClick={() => setChildren((all) => [...all, newChild()])}>Add another child of this family</button>}

      <section className="panel">
        <h2>Fees to add now</h2>
        <div className="grid">
          <Field label="Admission date" urdu="تاریخ داخلہ" required><input type="date" required value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)} /></Field>
        </div>
        <div className="checks">
          <label><input type="checkbox" checked={bill.admission} onChange={(e) => setBill({ ...bill, admission: e.target.checked })} /> Admission fee</label>
          <label><input type="checkbox" checked={bill.month} onChange={(e) => setBill({ ...bill, month: e.target.checked })} /> Fee for the admission month</label>
          <label><input type="checkbox" checked={bill.year} onChange={(e) => setBill({ ...bill, year: e.target.checked })} /> Yearly charges of this session</label>
        </div>
        <p>Monthly fee for {children.length === 1 ? "this child" : `these ${children.length} children`}: <strong>{rs(monthly)}</strong></p>
        <div className="form-end">
          <button type="submit" className="button" disabled={pending}>{pending ? "Please wait…" : children.length === 1 ? "Admit student" : `Admit ${children.length} students`}</button>
          <span role="status" className="error">{error}</span>
        </div>
      </section>
    </form>
  );
}
