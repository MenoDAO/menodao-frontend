import { useState } from "react";
import { adminApi } from "@/lib/admin-api";

export const initialControls = {
  track: "GRANT",
  open: false,
  checked: "",
  statusProof: "",
  currency: "",
  cap: null as number | null,
  cofund: 0,
  lines: [] as {
    description: string;
    cost: number;
    eligible: boolean;
    assumption: string;
  }[],
  budgetBasis: "",
  noBudget: false,
  rubric: "",
  critical: "",
  conflicts: "",
  requirements: "",
  files: [] as { name: string; ready: boolean }[],
};
export function Verification({
  value,
  change,
  budget = false,
}: {
  value?: typeof initialControls;
  change: (v: typeof initialControls) => void;
  budget?: boolean;
}) {
  const c = value || initialControls;
  const edit = (v: Partial<typeof c>) => change({ ...c, ...v });
  const total =
    c.lines.reduce((sum, l) => sum + Math.round(l.cost * 100), 0) / 100;
  const examples: Record<string, string> = {
    FELLOWSHIP: "References, host, nationality and career stage",
    HACKATHON: "Team size, prototype, IP rights and demo",
    CHALLENGE: "Judging criteria, pitch and deliverables",
    GRANT: "Registration, partners and required outputs",
  };
  if (!budget)
    return (
      <>
        <label>
          Funding track
          <select
            value={c.track}
            onChange={(e) => edit({ track: e.target.value, requirements: "" })}
          >
            {Object.keys(examples).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Track requirements · {examples[c.track]}
          <textarea
            maxLength={500}
            value={c.requirements}
            onChange={(e) => edit({ requirements: e.target.value })}
          />
        </label>
        <label>
          Official evidence that applications are open
          <textarea
            maxLength={500}
            value={c.statusProof}
            onChange={(e) =>
              edit({ statusProof: e.target.value, open: false, checked: "" })
            }
          />
        </label>
        <button
          type="button"
          onClick={() =>
            edit({ open: true, checked: new Date().toISOString() })
          }
        >
          Verify open now
        </button>
        <small>
          {c.checked
            ? "Checked " + new Date(c.checked).toLocaleString()
            : "Verify the official call before review."}
        </small>
      </>
    );
  return (
    <section>
      <h2>Budget and risk review</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={c.noBudget}
          disabled={!!(c.lines.length || c.cofund || c.cap !== null)}
          onChange={(e) => edit({ noBudget: e.target.checked })}
        />
        The funder requires no budget
      </label>
      <label>
        Cost rules, source and exceptions
        <textarea
          maxLength={500}
          value={c.budgetBasis}
          onChange={(e) => edit({ budgetBasis: e.target.value })}
        />
      </label>
      {!c.noBudget && (
        <>
          <div className="pair">
            <label>
              Currency code
              <input
                value={c.currency}
                maxLength={3}
                placeholder="KES"
                onChange={(e) =>
                  edit({ currency: e.target.value.toUpperCase() })
                }
              />
            </label>
            <label>
              Funder cap, blank if uncapped
              <input
                type="number"
                min={0}
                step=".01"
                value={c.cap ?? ""}
                onChange={(e) =>
                  edit({
                    cap: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </label>
          </div>
          {c.lines.map((l, i) => {
            const set = (v: Partial<typeof l>) =>
              edit({
                lines: c.lines.map((r, n) => (n === i ? { ...r, ...v } : r)),
              });
            return (
              <article key={i}>
                <div className="pair">
                  <label>
                    Cost item {i + 1}
                    <input
                      value={l.description}
                      onChange={(e) => set({ description: e.target.value })}
                    />
                  </label>
                  <label>
                    Cost
                    <input
                      type="number"
                      min={0}
                      step=".01"
                      value={l.cost}
                      onChange={(e) => set({ cost: Number(e.target.value) })}
                    />
                  </label>
                </div>
                <label>
                  Assumption
                  <input
                    value={l.assumption}
                    onChange={(e) => set({ assumption: e.target.value })}
                  />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={l.eligible}
                    onChange={(e) => set({ eligible: e.target.checked })}
                  />
                  Allowed by the funder
                </label>
                <button
                  onClick={() =>
                    edit({ lines: c.lines.filter((_, n) => i !== n) })
                  }
                >
                  Remove item
                </button>
              </article>
            );
          })}
          <button
            onClick={() =>
              edit({
                lines: [
                  ...c.lines,
                  { description: "", cost: 0, assumption: "", eligible: false },
                ],
              })
            }
          >
            Add cost item
          </button>
          <label>
            Co-funding
            <input
              type="number"
              min={0}
              step=".01"
              value={c.cofund}
              onChange={(e) => edit({ cofund: Number(e.target.value) })}
            />
          </label>
          <p>
            Total {c.currency} {total.toFixed(2)} · Requested {c.currency}{" "}
            {(total - c.cofund).toFixed(2)}
          </p>
        </>
      )}
      <label>
        Funder rubric and review criteria
        <textarea
          maxLength={500}
          value={c.rubric}
          onChange={(e) => edit({ rubric: e.target.value })}
        />
      </label>
      <label>
        Open critical findings
        <textarea
          value={c.critical}
          maxLength={500}
          onChange={(e) => edit({ critical: e.target.value })}
        />
      </label>
      <label>
        Unresolved conflicts
        <textarea
          value={c.conflicts}
          maxLength={500}
          onChange={(e) => edit({ conflicts: e.target.value })}
        />
      </label>
      <p>
        Outstanding issues block approval. Required documents must be uploaded
        manually through the portal.
      </p>
      {c.files.map((f, i) => (
        <article key={i}>
          <label>
            Required file
            <input
              value={f.name}
              onChange={(e) =>
                edit({
                  files: c.files.map((r, n) =>
                    n === i ? { name: e.target.value, ready: false } : r,
                  ),
                })
              }
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={f.ready}
              onChange={(e) =>
                edit({
                  files: c.files.map((r, n) =>
                    n === i ? { ...r, ready: e.target.checked } : r,
                  ),
                })
              }
            />
            Reviewed for portal upload
          </label>
          <button
            onClick={() => edit({ files: c.files.filter((_, n) => n !== i) })}
          >
            Remove file
          </button>
        </article>
      ))}
      <button
        onClick={() =>
          edit({ files: [...c.files, { name: "", ready: false }] })
        }
      >
        Add required file
      </button>
    </section>
  );
}
type Plan = {
  hash: string;
  records: number;
  counts: number[];
  package: unknown;
};
export function Reconcile({ done }: { done: () => void }) {
  const [plan, set] = useState<Plan>(),
    [info, show] = useState(""),
    [busy, lock] = useState(false);
  return (
    <section>
      <h2>Founder reconciliation</h2>
      <p>
        Use a reviewed public FID or claim package only. Never upload the
        complete sandbox, patient records or restricted material. Preview makes
        no changes.
      </p>
      <label>
        Public package
        <input
          disabled={busy}
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            set(undefined);
            show("");
            if (!file) return;
            lock(true);
            try {
              if (file.size > 110000) throw Error("Use a smaller package.");
              set(
                await adminApi.grants<Plan>("plan", {
                  package: JSON.parse(await file.text()),
                }),
              );
            } catch (e) {
              show(e instanceof Error ? e.message : "Invalid package");
            } finally {
              lock(false);
            }
          }}
        />
      </label>
      {plan && (
        <>
          <p>
            {plan.records} records · Approved / conditional / rejected parents{" "}
            {plan.counts.join(" / ")}
          </p>
          <pre>{JSON.stringify(plan.package, null, 2)}</pre>
          <small>SHA-256 {plan.hash}</small>
          <button
            disabled={busy}
            onClick={async () => {
              if (
                !confirm(
                  "I authorize this exact public package and its access by the grant team. Commit now?",
                )
              )
                return;
              lock(true);
              try {
                await adminApi.grants("reconcile", {
                  package: plan.package,
                  hash: plan.hash,
                  authorize: true,
                  publicOnly: true,
                });
                show("Reconciled. Existing records were preserved.");
                set(undefined);
                done();
              } catch (e) {
                show(e instanceof Error ? e.message : "Reconciliation failed");
              } finally {
                lock(false);
              }
            }}
          >
            Authorize this package
          </button>
        </>
      )}
      <p role="status">{info}</p>
    </section>
  );
}
