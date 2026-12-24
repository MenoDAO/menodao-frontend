import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/admin-api";
import { eat, pretty, type Row, type Lead } from "./model";
type Call = Lead & { track: string; reason: string };
type Report = {
  coverage: string;
  createdAt?: string;
  holds?: { missing: string[]; calls: Call[] };
  leads: (Lead & {
    id: string;
    applicant: string;
    initiative: string;
    score: number;
    currency: string;
    deadline: string;
    verified: string;
    why: string;
    next: string;
  })[];
};
export default function Brief({
  rows,
  open,
  create,
}: {
  rows?: Row[];
  open: (id: string) => void;
  create?: (l: Lead, track: string) => void;
}) {
  const q = useQuery({
    queryKey: ["grants", "brief"],
    queryFn: () => adminApi.grants<Report>("fresh"),
    retry: false,
    refetchInterval: 60000,
  });
  const r = q.data;
  const active =
    rows?.filter((x) => ["DRAFT", "REVIEW", "APPROVED"].includes(x.phase)) ||
    [];
  function group(label: string, items: Row[]) {
    return (
      <section>
        <h2>
          {label} · {items.length}
        </h2>
        {items.map((x) => (
          <article key={x.id}>
            <div>
              <strong>{x.title}</strong>
              <p>
                {x.funder} · {pretty(x.phase)} {x.delivery}
              </p>
              {active.includes(x) && x.hold?.length ? (
                <p className="holdReason">{x.hold.join(" · ")}</p>
              ) : null}
            </div>
            <button onClick={() => open(x.id)}>
              {x.nextGate || "View record"}
            </button>
          </article>
        ))}
      </section>
    );
  }
  return (
    <div className="grantBrief">
      {q.isError ? (
        <button onClick={() => q.refetch()}>Brief unavailable · Retry</button>
      ) : !r ? (
        <progress aria-label="Loading brief" />
      ) : (
        <>
          <p role="status">
            Scan · {r.coverage}{" "}
            {r.createdAt && " · " + eat(r.createdAt) + " EAT"}{" "}
            {r.holds?.missing?.length
              ? " · Unavailable sources · " + r.holds.missing.join(", ")
              : ""}
          </p>
          <section>
            <h2>Verified matches · {r.leads.length}</h2>
            {r.leads.map((x) => (
              <article key={x.id}>
                <div>
                  <strong>
                    {x.title} · {x.score}/100
                  </strong>
                  <p>
                    {x.funder} · {x.applicant} · {x.initiative}
                  </p>
                  <p>{x.why}</p>
                  <p>
                    {x.amount} {x.currency} · {x.deadline}
                  </p>
                  <a href={x.source} target="_blank" rel="noreferrer">
                    Official notice ↗
                  </a>{" "}
                  · Verified {x.verified}
                </div>
                <button onClick={() => open(x.id)}>{x.next}</button>
              </article>
            ))}
          </section>
        </>
      )}
      {!rows ? (
        <p>Pipeline unavailable or loading. Check the Pipeline tab.</p>
      ) : (
        <>
          {group(
            "Awaiting review",
            active.filter((x) => x.phase === "REVIEW" && !x.hold?.length),
          )}
          {group(
            "On hold",
            active.filter((x) => x.hold?.length),
          )}
          {group(
            "Approved, submissions and outcomes",
            rows.filter(
              (x) =>
                !active.includes(x) ||
                (x.phase === "APPROVED" && !x.hold?.length),
            ),
          )}
        </>
      )}
      <section>
        <h2>Research on hold · {r?.holds?.calls.length ?? "—"}</h2>
        {r?.holds?.calls.map((x, i) => (
          <article key={x.source + i}>
            <div>
              <strong>{x.title}</strong>
              <p>
                {x.funder} · {pretty(x.track)}
              </p>
              <p>{x.reason}</p>
              <a href={x.source} target="_blank" rel="noreferrer">
                Official notice ↗
              </a>
            </div>
            {create && (
              <button onClick={() => create(x, x.track)}>Prepare draft</button>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
