import { unstable_isUnrecognizedActionError } from "next/navigation";

export const UPDATED = "The site was just updated. Your details are still here, please press the button again.";
export const RELOAD = "The site was just updated. Reload this page, then try again.";
export const OFFLINE = "Could not save. Check your internet connection and try again.";

/** A page opened before a new version went live can no longer save. That is not an internet problem. */
export const siteUpdated = (error: unknown) => unstable_isUnrecognizedActionError(error);

/** Kept in this tab only, and removed as soon as it is read. */
export function keepDraft(key: string, value: unknown) {
  try {
    sessionStorage.setItem(`draft:${location.pathname}:${key}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function takeDraft<T>(key: string): T | undefined {
  try {
    const name = `draft:${location.pathname}:${key}`, value = sessionStorage.getItem(name);
    sessionStorage.removeItem(name);
    return value ? (JSON.parse(value) as T) : undefined;
  } catch {
    return undefined;
  }
}

type Input = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type FieldDraft = [name: string, value: string, checked: boolean][];

/** Passwords are never stored, and hidden fields belong to the page, not the person. */
const inputs = (form: HTMLFormElement) => [...form.elements].filter((e): e is Input =>
  (e instanceof HTMLInputElement || e instanceof HTMLSelectElement || e instanceof HTMLTextAreaElement) && !!e.name && !["password", "hidden", "file"].includes(e.type));

export const readFields = (form: HTMLFormElement): FieldDraft => inputs(form).map((e) => [e.name, e.value, e instanceof HTMLInputElement && e.checked]);

export async function fillFields(form: HTMLFormElement, draft: FieldDraft) {
  const seen: Record<string, number> = {};
  for (const [name, value, checked] of draft) {
    const nth = (seen[name] = (seen[name] ?? -1) + 1); // checkboxes can share one name
    const e = inputs(form).filter((x) => x.name === name)[nth];
    if (!e) continue;
    if (e instanceof HTMLInputElement && e.type === "checkbox") { if (e.checked !== checked) e.click(); continue; }
    // The browser's own setter, so React notices the change too.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value")!.set!.call(e, value);
    e.dispatchEvent(new Event(e instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
    await new Promise((done) => setTimeout(done)); // a chosen class brings its sections
  }
}
