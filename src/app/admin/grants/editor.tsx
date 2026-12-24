import { Verification } from "./controls";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/admin-api";
import { useAdminStore } from "@/lib/admin-store";
import { type Data, type RecordView, type Draft, pretty, eat } from "./model";

type Props = {
  admin: {
    preparer: boolean;
    editor: boolean;
    agent: boolean;
    sender: boolean;
    sendEnabled: boolean;
    configured: boolean;
    reviewer: boolean;
    ai: boolean;
  };
  mail: string;
  saved?: RecordView;
  data: Data;
  dirty: boolean;
  change: (d: Data) => void;
  run: (fn: () => Promise<void>) => Promise<void>;
  busy: boolean;
  reload: (id: string) => Promise<void>;
};
const replace = <T,>(xs: T[], i: number, patch: Partial<T>) =>
  xs.map((x, n) => (n === i ? { ...x, ...patch } : x));
function words(s: string) {
  return s.trim() ? s.trim().split(/\s+/).length : 0;
}
export default function Editor({
  admin,
  mail,
  saved,
  data: d,
  dirty,
  change,
  run,
  busy,
  reload,
}: Props) {
  const [reference, setReference] = useState(""),
    [clear, setClear] = useState(false);
  const [note, setNote] = useState(""),
    [ai, setAi] = useState<Draft>(),
    [tab, setTab] = useState(
      saved && (saved.phase !== "DRAFT" || saved.events[0]?.action === "RETURN")
        ? 6
        : 0,
    );
  const user = useAdminStore((s) => s.admin?.id);
  const [bulk, setBulk] = useState("");
  const library = useQuery({
    queryKey: ["grant-evidence", user, d.initiative, d.applicant, d.source],
    queryFn: () =>
      adminApi.grants<Data["evidence"]>("evidence", {
        initiative: d.initiative,
        applicant: d.applicant,
        source: d.source,
      }),
    enabled: tab === 2 && !!user && (!saved || saved.phase === "DRAFT"),
    retry: false,
  });
  const boxes = useQuery({
    queryKey: ["admin-mail", user, "mailboxes"],
    queryFn: () => adminApi.listMailboxes(),
    retry: false,
    enabled: !!user && !admin.agent,
  });
  const aliases = (boxes.data || [])
    .filter((b) => b.canSend || admin.preparer)
    .flatMap((b) =>
      b.aliases
        .filter((a) => a.address.endsWith("@drpapifoundation.org"))
        .map((a) => ({ ...a, box: b.id })),
    );
  const phase = saved?.phase || "DRAFT",
    locked = phase !== "DRAFT" || !admin.preparer,
    current = !!saved && !dirty;
  const patch = (p: Partial<Data>) => {
    const invalidate = [
      "applicant",
      "initiative",
      "source",
      "rules",
      "deadline",
      "rolling",
    ].some((k) => k in p);
    change({
      ...d,
      checks: false,
      ...p,
      ...(invalidate
        ? {
            controls: d.controls
              ? { ...d.controls, checked: "", open: false }
              : undefined,
            criteria: d.criteria.map((c) => ({ ...c, checked: "" })),
          }
        : {}),
    });
  };
  const update = (k: keyof Data, v: string) => patch({ [k]: v });
  const field = (k: keyof Data, label: string, lines = 0) => (
    <label>
      {label}
      {lines ? (
        <textarea
          rows={lines}
          value={String(d[k])}
          onChange={(e) => update(k, e.target.value)}
        />
      ) : (
        <input
          value={String(d[k])}
          onChange={(e) => update(k, e.target.value)}
        />
      )}
    </label>
  );
  const rev = { id: saved?.id, version: saved?.version };
  function save() {
    void run(async () => {
      if (saved) {
        await adminApi.grants("save", { ...rev, data: d });
        await reload(saved.id);
      } else {
        const [id] = await adminApi.grants<string[]>("create", { data: d });
        await reload(id);
      }
    });
  }
  function act(action: string, label: string, primary = false) {
    const send = action === "SEND";
    return (
      <button
        className={primary ? "primary" : ""}
        disabled={
          busy ||
          !current ||
          (action === "APPROVE" &&
            (!note.trim() ||
              reference.trim().length < 3 ||
              (saved?.nextGate === "Red Team" && !clear))) ||
          (send &&
            !aliases.some((a) => a.id === d.alias && a.address === d.from))
        }
        onClick={() =>
          run(async () => {
            if (!saved) return;
            if (
              send &&
              !confirm(
                "Queue this exact application from " +
                  d.from +
                  " to " +
                  d.to +
                  "?",
              )
            )
              return;
            if (
              action === "APPROVE" &&
              !confirm("Approve " + saved.nextGate + " for this revision?")
            )
              return;
            await adminApi.grants("act", {
              ...rev,
              action,
              note,
              gate: saved.nextGate,
              evidenceRef: reference,
              noCritical: clear,
            });
            setReference("");
            setNote("");
            setClear(false);
            await reload(saved.id);
          })
        }
      >
        {label}
      </button>
    );
  }
  function draft() {
    if (
      !confirm(
        "Send the public brief, proposed amount, questions and evidence wording to the configured AI provider? Existing answers and cover letter will be replaced in the editor.",
      )
    )
      return;
    void run(async () => {
      const out = await adminApi.grants<Draft>("draft", { data: d });
      setAi(out);
      patch({
        letter: out.letter,
        subject: out.subject,
        questions: d.questions.map((q, i) => ({
          ...q,
          answer: out.responses[i].answer,
          refs: out.responses[i].refs,
        })),
      });
    });
  }
  const sections = [
    "Opportunity",
    "Eligibility & fit",
    "Evidence",
    "Responses",
    "Budget & risks",
    "Submission",
    "Review & history",
  ];
  return (
    <>
      <div className="tools">
        <div>
          <h2>{d.title || "New opportunity"}</h2>
          <small>
            {pretty(phase)} ·{" "}
            {dirty
              ? "Unsaved changes"
              : saved
                ? "Revision " + saved.version
                : "Not saved"}
          </small>
        </div>
        {!locked && (
          <button
            className="primary"
            disabled={busy || (!dirty && !!saved)}
            onClick={save}
          >
            Save draft
          </button>
        )}
      </div>
      <nav>
        {sections.map((s, i) => (
          <button key={s} aria-pressed={tab === i} onClick={() => setTab(i)}>
            {s}
          </button>
        ))}
      </nav>
      <fieldset disabled={busy || locked}>
        {tab === 0 && (
          <section>
            <h2>Funding opportunity</h2>
            {mail && (
              <details>
                <summary>View source email</summary>
                <p>
                  Only copy public grant details into the shared workspace. The
                  email stays in your mailbox.
                </p>
                <pre>{mail}</pre>
              </details>
            )}
            {!!saved?.research && (
              <details>
                <summary>Original C2A evidence</summary>
                <pre>{JSON.stringify(saved.research, null, 2)}</pre>
              </details>
            )}
            <div className="pair">
              {field("title", "Call title *")}
              {field("funder", "Funder *")}
              {field("source", "Official call URL *")}
              {field("rules", "Rules URL")}
              {field("applicant", "Legal applicant")}
              <label>
                Initiative
                <select
                  value={d.initiative}
                  onChange={(e) => update("initiative", e.target.value)}
                >
                  {[
                    "FOUNDATION",
                    "MENODAO",
                    "MENOAI",
                    "FOUNDER",
                    "CROSS_INITIATIVE",
                  ].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </label>
              {field("amount", "Proposed amount and currency")}
              <div>
                <label>
                  Deadline in Nairobi (EAT)
                  <input
                    type="datetime-local"
                    disabled={d.rolling}
                    value={
                      d.deadline
                        ? new Date(Date.parse(d.deadline) + 10800000)
                            .toISOString()
                            .slice(0, 16)
                        : ""
                    }
                    onChange={(e) =>
                      update(
                        "deadline",
                        e.target.value
                          ? new Date(e.target.value + ":00+03:00").toISOString()
                          : "",
                      )
                    }
                  />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={d.rolling}
                    onChange={(e) =>
                      patch({ rolling: e.target.checked, deadline: "" })
                    }
                  />
                  Rolling call
                </label>
              </div>
            </div>
            {field("brief", "Public call requirements and proposed project", 5)}
            <small>
              Never enter patient information, credentials or confidential
              documents.
            </small>
          </section>
        )}
        {tab === 1 && (
          <section>
            <h2>Mandatory eligibility</h2>
            <Verification
              value={d.controls}
              change={(controls) => patch({ controls })}
            />
            <p>
              Check every requirement against the official call. A fit score
              cannot override a failed or unknown rule.
            </p>
            {d.criteria.map((c, i) => (
              <article key={i}>
                <div className="pair">
                  <label>
                    Criterion {i + 1}
                    <input
                      value={c.rule}
                      onChange={(e) =>
                        patch({
                          criteria: replace(d.criteria, i, {
                            rule: e.target.value,
                            checked: "",
                          }),
                        })
                      }
                    />
                  </label>
                  <label>
                    Assessment
                    <select
                      value={c.result}
                      onChange={(e) =>
                        patch({
                          criteria: replace(d.criteria, i, {
                            result: e.target.value,
                            checked: "",
                          }),
                        })
                      }
                    >
                      {["UNKNOWN", "PASS", "FAIL"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Rule excerpt
                  <textarea
                    value={c.basis}
                    onChange={(e) =>
                      patch({
                        criteria: replace(d.criteria, i, {
                          basis: e.target.value,
                          checked: "",
                        }),
                      })
                    }
                  />
                </label>
                <label>
                  Official rule URL
                  <input
                    type="url"
                    value={c.source || ""}
                    onChange={(e) =>
                      patch({
                        criteria: replace(d.criteria, i, {
                          source: e.target.value,
                          checked: "",
                        }),
                      })
                    }
                  />
                </label>
                <label>
                  Evidence for {d.applicant}
                  <textarea
                    value={c.proof || ""}
                    onChange={(e) =>
                      patch({
                        criteria: replace(d.criteria, i, {
                          proof: e.target.value,
                          checked: "",
                        }),
                      })
                    }
                  />
                </label>
                <button
                  onClick={() =>
                    patch({
                      criteria: replace(d.criteria, i, {
                        checked: new Date().toISOString(),
                      }),
                    })
                  }
                >
                  Record verification
                </button>
                <small>
                  {c.checked ? eat(c.checked) + " EAT" : "Pending verification"}
                </small>
                <button
                  onClick={() =>
                    patch({ criteria: d.criteria.filter((_, n) => i !== n) })
                  }
                >
                  Remove criterion
                </button>
              </article>
            ))}
            <button
              onClick={() =>
                patch({
                  criteria: [
                    ...d.criteria,
                    { rule: "", basis: "", result: "UNKNOWN" },
                  ],
                })
              }
            >
              Add criterion
            </button>
            <h2>Strategic fit · {d.fit.reduce((s, n) => s + n, 0)}/100</h2>
            <p>
              Score each dimension up to its C2A maximum. Use zero when evidence
              is missing.
            </p>
            <div className="pair">
              {[
                "Mission alignment",
                "Funder priority",
                "Evidence strength",
                "Differentiation",
                "Feasibility",
                "Funding utility",
                "Team fit",
                "Effort vs value",
              ].map((s, i) => (
                <label key={s}>
                  {s} · max {[20, 15, 15, 15, 10, 10, 10, 5][i]}
                  <select
                    value={d.fit[i]}
                    onChange={(e) =>
                      patch({
                        fit: d.fit.map((n, j) =>
                          j === i ? Number(e.target.value) : n,
                        ),
                      })
                    }
                  >
                    {Array.from(
                      { length: [20, 15, 15, 15, 10, 10, 10, 5][i] + 1 },
                      (_, n) => n,
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {field(
              "rationale",
              "Why pursue this opportunity? Include risks and gaps.",
              3,
            )}
          </section>
        )}
        {tab === 2 && (
          <section>
            <h2>Institutional evidence</h2>
            <p>
              Use only approved public wording. Link the source and set its next
              review date. Changing a fact clears its citations.
            </p>
            {!locked && (
              <details>
                <summary>Approved claim register</summary>
                <p>
                  Recheck that the wording still applies to this applicant and
                  project.
                </p>
                {library.isError ? (
                  <p>Cannot load the claim register.</p>
                ) : library.isPending ? (
                  <p>Loading…</p>
                ) : !library.data.length ? (
                  <p>No current evidence available yet.</p>
                ) : (
                  library.data.map((fact, i) => (
                    <article key={i}>
                      <p>{fact.claim}</p>
                      <small>
                        {fact.code} · v{fact.revision} · {fact.reviewer}
                      </small>
                      <p>{fact.passage}</p>
                      <small>
                        {fact.url} · Review by {fact.expires}
                      </small>
                      <button
                        disabled={d.evidence.some(
                          (e) => e.claim === fact.claim,
                        )}
                        onClick={() =>
                          patch({ evidence: [...d.evidence, fact] })
                        }
                      >
                        Use wording
                      </button>
                    </article>
                  ))
                )}
              </details>
            )}
            {d.evidence.map((f, i) => {
              const edit = (p: Partial<typeof f>) =>
                patch({
                  evidence: replace(d.evidence, i, p),
                  questions: d.questions.map((q) => ({
                    ...q,
                    refs: q.refs.filter((n) => n !== i + 1),
                  })),
                });
              return (
                <article key={i}>
                  <label>
                    Evidence {i + 1} · Safe wording
                    <textarea
                      rows={3}
                      value={f.claim}
                      onChange={(e) => edit({ claim: e.target.value })}
                    />
                  </label>
                  <div className="pair">
                    <label>
                      Source URL
                      <input
                        value={f.url}
                        onChange={(e) => edit({ url: e.target.value })}
                      />
                    </label>
                    <label>
                      Review by
                      <input
                        type="date"
                        value={f.expires}
                        onChange={(e) => edit({ expires: e.target.value })}
                      />
                    </label>
                  </div>
                  <button
                    onClick={() =>
                      patch({
                        evidence: d.evidence.filter((_, j) => i !== j),
                        questions: d.questions.map((q) => ({
                          ...q,
                          refs: q.refs
                            .filter((n) => n !== i + 1)
                            .map((n) => (n > i + 1 ? n - 1 : n)),
                        })),
                      })
                    }
                  >
                    Remove evidence
                  </button>
                </article>
              );
            })}
            <button
              onClick={() =>
                patch({
                  evidence: [
                    ...d.evidence,
                    { claim: "", url: "", expires: "" },
                  ],
                })
              }
            >
              Add evidence
            </button>
          </section>
        )}
        {tab === 3 && (
          <section>
            <h2>Application questions</h2>
            {!locked && (
              <details>
                <summary>Paste multiple questions</summary>
                <label>
                  One question per line
                  <textarea
                    rows={6}
                    value={bulk}
                    onChange={(e) => setBulk(e.target.value)}
                  />
                </label>
                <button
                  disabled={!bulk.trim()}
                  onClick={() => {
                    const prompts = bulk
                      .split(/\r?\n/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    if (prompts.length + d.questions.length > 40) {
                      alert("Use up to 40 questions per application.");
                      return;
                    }
                    patch({
                      questions: [
                        ...d.questions,
                        ...prompts.map((prompt) => ({
                          prompt,
                          answer: "",
                          limit: 0,
                          refs: [],
                        })),
                      ],
                    });
                    setBulk("");
                  }}
                >
                  Add questions
                </button>
              </details>
            )}
            <p>
              Enter each question exactly as the funder asks it. Use 0 for an
              unrestricted word count.
            </p>
            {d.questions.map((q, i) => {
              const edit = (p: Partial<typeof q>) =>
                patch({ questions: replace(d.questions, i, p) });
              return (
                <article key={i}>
                  <label>
                    Question {i + 1}
                    <textarea
                      value={q.prompt}
                      onChange={(e) => edit({ prompt: e.target.value })}
                    />
                  </label>
                  <label>
                    Word limit
                    <input
                      type="number"
                      min="0"
                      max="10000"
                      value={q.limit}
                      onChange={(e) => edit({ limit: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    Character limit · {Array.from(q.answer).length} used
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={q.chars || 0}
                      onChange={(e) => edit({ chars: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    Answer · {words(q.answer)} words
                    <textarea
                      rows={6}
                      value={q.answer}
                      onChange={(e) => edit({ answer: e.target.value })}
                    />
                  </label>
                  {ai?.responses[i]?.missing && !q.answer && (
                    <p className="warning">{ai.responses[i].missing}</p>
                  )}
                  <p>Supporting evidence</p>
                  {!d.evidence.length && (
                    <small>Add sources under Evidence.</small>
                  )}
                  {d.evidence.map((f, n) => (
                    <label className="check" key={n}>
                      <input
                        type="checkbox"
                        checked={q.refs.includes(n + 1)}
                        onChange={(e) =>
                          edit({
                            refs: e.target.checked
                              ? [...q.refs, n + 1]
                              : q.refs.filter((x) => x !== n + 1),
                          })
                        }
                      />
                      {n + 1}. {f.claim}
                    </label>
                  ))}
                  <button
                    onClick={() =>
                      patch({
                        questions: d.questions.filter((_, n) => i !== n),
                      })
                    }
                  >
                    Remove question
                  </button>
                </article>
              );
            })}
            <div className="actions">
              <button
                onClick={() =>
                  patch({
                    questions: [
                      ...d.questions,
                      { prompt: "", answer: "", limit: 0, refs: [] },
                    ],
                  })
                }
              >
                Add question
              </button>
              {admin.ai ? (
                <button className="primary" onClick={draft}>
                  Draft answers and letter
                </button>
              ) : (
                <small>
                  AI drafting is disabled. You can write responses manually.
                </small>
              )}
            </div>
          </section>
        )}
        {tab === 4 && (
          <Verification
            budget
            value={d.controls}
            change={(controls) => patch({ controls })}
          />
        )}
        {tab === 5 && (
          <section>
            <h2>Submission channel</h2>
            <label>
              Method
              <select
                value={d.channel}
                onChange={(e) => update("channel", e.target.value)}
              >
                <option value="EMAIL">Plain-text email</option>
                <option value="PORTAL">Funder portal</option>
              </select>
            </label>
            {d.channel === "EMAIL" ? (
              <>
                {locked ? (
                  <p>From {d.from}</p>
                ) : (
                  <label>
                    Authorized sender
                    <select
                      value={d.alias}
                      onChange={(e) => {
                        const a = aliases.find((x) => x.id === e.target.value);
                        patch({
                          from: a?.address || "",
                          alias: a?.id || "",
                          mailbox: a?.box || "",
                        });
                      }}
                    >
                      <option value="">Select a Foundation mailbox</option>
                      {aliases.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.address}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!aliases.length && (
                  <p>
                    Your account needs Foundation mailbox send access to queue
                    email.
                  </p>
                )}
                {field("to", "Funder email")}
                {field("subject", "Subject")}
                <p>
                  Answers follow the letter in the email. Use a portal for
                  uploads. No files are attached.
                </p>
              </>
            ) : (
              field("portal", "Official submission portal URL")
            )}
            {field("letter", "Cover letter", 7)}
            <label className="check">
              <input
                type="checkbox"
                checked={d.checks}
                onChange={(e) => patch({ checks: e.target.checked })}
              />
              I checked the full call, eligibility, source wording, budget,
              required files, destination and submission instructions. This
              method includes everything required.
            </label>
          </section>
        )}
      </fieldset>
      {tab !== 6 && (
        <div className="actions">
          <button onClick={() => setTab(tab + 1)}>
            Next · {sections[tab + 1]} <span aria-hidden>→</span>
          </button>
        </div>
      )}
      {tab === 6 && (
        <section>
          <h2>Review application</h2>
          {!current ? (
            <p>
              Save your changes to check readiness and preview the exact
              submission.
            </p>
          ) : (
            saved && (
              <>
                <p>
                  {d.channel === "EMAIL" ? d.from + " → " + d.to : d.portal}
                </p>
                {d.channel === "EMAIL" && <h3>{d.subject}</h3>}
                <pre>{saved.preview}</pre>
                {["DRAFT", "REVIEW", "APPROVED"].includes(phase) &&
                  saved.gaps.map((g) => (
                    <p className="warning" key={g}>
                      {g}
                    </p>
                  ))}
                {phase === "REVIEW" && !admin.reviewer && (
                  <p>Waiting for the Founder or a delegated reviewer.</p>
                )}
                {phase === "QUEUED" && (
                  <p>
                    Check delivery in the pipeline. Record the funder’s
                    acknowledgement separately.
                  </p>
                )}
                {phase === "APPROVED" && d.channel === "PORTAL" && (
                  <div className="actions">
                    <a href={d.portal} rel="noreferrer" target="_blank">
                      Open funder portal
                    </a>
                    <button
                      onClick={() =>
                        run(() => navigator.clipboard.writeText(saved.preview))
                      }
                    >
                      Copy approved responses
                    </button>
                  </div>
                )}
                {!["AWARDED", "DECLINED", "WITHDRAWN"].includes(phase) && (
                  <label>
                    Decision reason, receipt reference or outcome details
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>
                )}
                {phase === "REVIEW" && admin.reviewer && (
                  <>
                    <h3>Next decision · {saved.nextGate}</h3>
                    <label>
                      Evidence reference for this decision
                      <input
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                      />
                    </label>
                    {saved.nextGate === "Red Team" && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={clear}
                          onChange={(e) => setClear(e.target.checked)}
                        />
                        I checked the rubric and found no unresolved critical
                        issues.
                      </label>
                    )}
                  </>
                )}
                <div className="actions">
                  {admin.configured &&
                    admin.editor &&
                    phase === "DRAFT" &&
                    !saved.gaps.length &&
                    act("REVIEW", "Request approval", true)}
                  {admin.configured &&
                    admin.editor &&
                    phase === "DRAFT" &&
                    act("WITHDRAWN", "Withdraw")}
                  {admin.reviewer &&
                    phase === "REVIEW" &&
                    !saved.gaps.length &&
                    act("APPROVE", "Approve " + saved.nextGate, true)}
                  {admin.reviewer &&
                    ["REVIEW", "APPROVED"].includes(phase) &&
                    act("RETURN", "Return for changes")}
                  {admin.sender &&
                    admin.sendEnabled &&
                    phase === "APPROVED" &&
                    d.channel === "EMAIL" &&
                    !saved.gaps.length &&
                    act("SEND", "Queue approved email", true)}
                  {admin.sender &&
                    (phase === "QUEUED" ||
                      (phase === "APPROVED" && d.channel === "PORTAL")) &&
                    act("RECEIPT", "Record submission receipt", true)}
                  {admin.reviewer && phase === "SUBMITTED" && (
                    <>
                      {act("AWARDED", "Record award", true)}
                      {act("DECLINED", "Record decline")}
                      {act("WITHDRAWN", "Withdraw")}
                    </>
                  )}
                </div>
                <h2>Activity</h2>
                {saved.events.map((e) => (
                  <article key={e.version}>
                    <strong>
                      {pretty(e.action)} {e.gate} · {e.actor} {e.decisionRole}
                    </strong>
                    <small>
                      Revision {e.version} · {eat(e.createdAt)} EAT
                    </small>
                    {e.evidenceRef && (
                      <small>
                        Review v{e.reviewVersion} · {e.evidenceRef}
                      </small>
                    )}
                    {e.note && <p>{e.note}</p>}
                  </article>
                ))}
              </>
            )
          )}
        </section>
      )}
    </>
  );
}
