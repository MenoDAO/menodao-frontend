export type Lead = {
  image?: string;
  id?: string;
  number?: string;
  opens?: string;
  summary?: string;
  amount?: string;
  reasons?: string[];
  title: string;
  funder: string;
  source: string;
  status?: string;
  closes?: string;
};
export type Data = Lead & {
  rules: string;
  initiative: string;
  applicant: string;
  deadline: string;
  rolling: boolean;
  amount: string;
  brief: string;
  criteria: { rule: string; result: string; basis: string }[];
  fit: number[];
  rationale: string;
  evidence: { claim: string; url: string; expires: string }[];
  questions: {
    prompt: string;
    limit: number;
    answer: string;
    refs: number[];
  }[];
  channel: string;
  portal: string;
  mailbox: string;
  alias: string;
  from: string;
  to: string;
  subject: string;
  letter: string;
  checks: boolean;
};
export function empty(lead?: Lead): Data {
  return {
    title: lead?.title || "",
    funder: lead?.funder || "",
    source: lead?.source || "",
    rules: "",
    initiative: "FOUNDATION",
    applicant: "DR. PAPI FOUNDATION",
    deadline: "",
    rolling: false,
    amount: lead?.amount ? "Ceiling " + lead.amount : "",
    brief: lead?.summary || "",
    criteria: [],
    fit: [0, 0, 0, 0, 0, 0, 0, 0],
    rationale: "",
    evidence: [],
    questions: [],
    channel: "EMAIL",
    portal: "",
    mailbox: "",
    alias: "",
    from: "",
    to: "",
    subject: "",
    letter: "",
    checks: false,
  };
}
export type RecordView = {
  id: string;
  version: number;
  phase: string;
  dossier: Data;
  gaps: string[];
  preview: string;
  research: unknown;
  events: {
    action: string;
    createdAt: string;
    actor: string;
    note: string;
    version: number;
  }[];
};
export type Row = Pick<RecordView, "id" | "version" | "phase"> &
  Pick<
    Data,
    "title" | "funder" | "deadline" | "rolling" | "initiative" | "amount"
  > & { score: number; delivery?: string };
export type Draft = {
  subject: string;
  letter: string;
  responses: { answer: string; refs: number[]; missing: string }[];
};
export const eat = (v: string) =>
  new Date(v).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  });
export const pretty = (s: string) =>
  s.slice(0, 1) + s.slice(1).toLowerCase().replaceAll("_", " ");
