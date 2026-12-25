// Checkpoints are stored in the notes field as "Name : RESULT" lines,
// so older certificates written that way show as a checklist too.
export const CHECKPOINTS = [
  "Overall Condition",
  "Packaging & RFID",
  "Colorway & Size",
  "Upper Construction",
  "Material Inspection",
  "Air Unit Inspection",
  "Internal Imaging",
  "Insole & Accessories",
];

export const RESULTS = ["PASS", "NOT PASS", "N/A"];

const LINE = /^(.+?)\s*:\s*(PASS|NOT PASS|FAIL|N\/A)$/i;

export function splitNotes(notes: string | null) {
  const checks: { name: string; result: string }[] = [];
  const rest: string[] = [];

  for (const line of (notes ?? "").split("\n")) {
    const match = LINE.exec(line.trim());
    if (match) checks.push({ name: match[1], result: match[2].toUpperCase() });
    else rest.push(line);
  }
  return { checks, text: rest.join("\n").trim() };
}

// Splits saved notes for the edit form. Lines the form has no field for stay in the text.
export function notesForEdit(notes: string | null) {
  const checks: Record<string, string> = {};
  const rest: string[] = [];

  for (const line of (notes ?? "").split("\n")) {
    const match = LINE.exec(line.trim());
    const result = match?.[2].toUpperCase() ?? "";
    if (match && CHECKPOINTS.includes(match[1]) && RESULTS.includes(result)) {
      checks[match[1]] = result;
    } else {
      rest.push(line);
    }
  }
  return { checks, text: rest.join("\n").trim() };
}

export function joinNotes(checks: Record<string, string>, text: string) {
  const lines = CHECKPOINTS.filter((name) => checks[name]).map(
    (name) => `${name} : ${checks[name]}`
  );
  return [...lines, text.trim()].filter(Boolean).join("\n");
}
