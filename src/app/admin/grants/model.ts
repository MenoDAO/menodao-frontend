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
  controls?: typeof import("./controls").initialControls;
  rules: string;
  initiative: string;
  applicant: string;
  deadline: string;
  rolling: boolean;
  amount: string;
  brief: string;
  criteria: {
    rule: string;
    result: string;
    basis: string;
    proof?: string;
    checked?: string;
    source?: string;
  }[];
  fit: number[];
  rationale: string;
  evidence: {
    code?: string;
    revision?: number;
    passage?: string;
    reviewer?: string;
    claim: string;
    url: string;
    expires: string;
  }[];
  questions: {
    prompt: string;
    limit: number;
    chars?: number;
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
  nextGate?: string;
  preview: string;
  research: unknown;
  events: {
    action: string;
    gate?: string;
    evidenceRef?: string;
    reviewVersion?: number;
    decisionRole?: string;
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
  > & {
    score: number;
    delivery?: string;
    hold?: string[];
    externalId?: string;
    nextGate?: string;
    track?: string;
    verified?: string;
    qualified?: boolean;
  };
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
