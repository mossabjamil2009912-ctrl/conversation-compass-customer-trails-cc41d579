// Pure rules for the customer link: which screen parts are hidden, and the bot phone token format.
export type Visibility = { hidden: string[] };

export function parseVisibility(raw: string | null | undefined): Visibility {
  try {
    const v = JSON.parse(raw ?? "");
    if (Array.isArray(v?.hidden))
      return { hidden: v.hidden.filter((x: unknown) => typeof x === "string").slice(0, 2000) };
  } catch {
    /* default */
  }
  return { hidden: [] };
}

/** Stable id for a button or a page heading from its visible label. */
export function visId(kind: "b" | "p", label: string): string {
  return `${kind}:${label.replace(/\s+/g, " ").trim().slice(0, 80)}`;
}

/** Hidden pages use a choice the administrator left enabled, never a navigation control. */
export function pageChoice<T extends { label: string; disabled: boolean }>(
  choices: T[],
  hidden: ReadonlySet<string>,
): T | undefined {
  return choices.find((c) =>
    !!c.label.trim() && !c.disabled && !hidden.has(visId("b", c.label)) &&
    !/^(رجوع|الرجوع|عودة)$|—\s*تغيير$/.test(c.label.trim()),
  );
}

export function toggleHidden(v: Visibility, id: string, show: boolean): Visibility {
  const set = new Set(v.hidden);
  if (show) set.delete(id);
  else set.add(id);
  return { hidden: [...set] };
}
