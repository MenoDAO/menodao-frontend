import { useRef, useState } from "react";
import { useQuery, useQueries } from "@tanstack/react-query";
import Image from "next/image";
import {
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Search,
  Plus,
  Download,
  CalendarDays,
  Globe2,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { adminApi } from "@/lib/admin-api";
import { type Lead } from "./model";

type Info = Lead & {
  summary: string;
  eligibility: string;
  applicants: string;
  geography: string;
  priority: boolean;
  reasons: string[];
  costSharing: string;
};
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const date = (s?: string) =>
  s && Number.isFinite(Date.parse(s))
    ? new Date(
        /^\d{4}-\d\d-\d\d$/.test(s) ? s + "T12:00:00" : s,
      ).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not listed";
const pageSize = 6;
function Photo({ url }: { url: string }) {
  const [loaded, set] = useState(false);
  return (
    <Image
      width={160}
      height={110}
      hidden={!loaded}
      loading="eager"
      unoptimized
      referrerPolicy="no-referrer"
      src={url}
      alt=""
      onLoad={(e) =>
        set(
          e.currentTarget.naturalWidth >= 100 &&
            e.currentTarget.naturalHeight >= 64,
        )
      }
      onError={() => set(false)}
    />
  );
}
function Preview({
  lead,
  d,
  failed,
  retry,
  create,
}: {
  lead: Lead;
  d?: Info;
  failed: boolean;
  retry: () => void;
  create: (l: Lead) => void;
}) {
  const [tab, select] = useState("Overview");
  const restricted = d?.geography.includes("restrictions");
  return (
    <div className="noticePreview">
      <div className="readNotice">
        <div className="publisher">{lead.funder}</div>
        <h3>{lead.title}</h3>
        <div className="callRef">{lead.number} · Grants.gov</div>
        <div className="noticeStats">
          {[
            [
              "Award ceiling",
              d?.amount || lead.amount || (d || failed ? "Not listed" : "…"),
            ],
            ["Closing date", date(d?.closes || lead.closes)],
            ["Cost sharing", d?.costSharing || (failed ? "Check notice" : "…")],
            ["Posted", date(d?.opens || lead.opens)],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        {failed ? (
          <div role="alert">
            <p>
              Details couldn’t load. Check the official notice or try again.
            </p>
            <button onClick={retry}>Try again</button>
          </div>
        ) : !d ? (
          <p role="status">Loading the official notice…</p>
        ) : (
          <>
            <div className={"geo " + (restricted ? "restricted" : "")}>
              <Globe2 />
              {d.geography}
            </div>
            <div className="readTabs">
              {["Overview", "Eligibility"].map((t) => (
                <button
                  key={t}
                  aria-pressed={t === tab}
                  onClick={() => select(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {tab === "Overview" ? (
              <p>
                {d.summary ||
                  "No summary provided. Check the official notice for details."}
              </p>
            ) : (
              <>
                <p>
                  {d.eligibility ||
                    "Check the official terms for Kenyan eligibility and partner requirements."}
                </p>
                {d.applicants && (
                  <>
                    <h4>Applicant categories</h4>
                    <ul>
                      {d.applicants.split(" · ").map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
      <div className="noticeActions">
        <a href={lead.source} target="_blank" rel="noopener noreferrer">
          Official notice <ArrowUpRight />
        </a>
        <button
          className="primary"
          onClick={() =>
            create({
              ...lead,
              summary: d?.summary,
              amount: d?.amount || lead.amount,
            })
          }
        >
          <Plus />
          Prepare draft
        </button>
      </div>
    </div>
  );
}
function Reader({
  leads,
  create,
}: {
  leads: Lead[];
  create: (x: Lead) => void;
}) {
  const [page, move] = useState(0),
    [chosen, choose] = useState<number | null>(null);
  const first = useRef<HTMLDivElement>(null);
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(leads.length / pageSize) - 1),
  );
  const batch = leads.slice(current * pageSize, current * pageSize + pageSize);
  const details = useQueries({
    queries: batch.map((l) => ({
      queryKey: ["grant-detail", l.id],
      queryFn: () => adminApi.grants<Info>("detail", { id: l.id }),
      staleTime: 600000,
      retry: false,
      refetchOnWindowFocus: false,
    })),
  });
  if (!batch.length)
    return (
      <p>No calls match this filter. Try another status or search term.</p>
    );
  const active = chosen !== null && batch[chosen] ? chosen : 0;
  const pictures = batch.map((l, i) => l.image || details[i].data?.image);
  function preview(i: number) {
    return (
      <Preview
        key={batch[i].source}
        lead={batch[i]}
        d={details[i].data}
        failed={details[i].isError}
        retry={() => void details[i].refetch()}
        create={create}
      />
    );
  }
  function change(n: number) {
    choose(null);
    move(n);
    first.current?.scrollIntoView({ block: "start" });
  }
  return (
    <div className="readingGrid" ref={first}>
      <div className="hitList">
        {batch.map((l, i) => {
          const d = details[i].data,
            url = pictures[i];
          const selected = active === i;
          return (
            <div
              key={l.source}
              className={
                "hit " +
                (selected ? "chosen " : "") +
                (chosen === i ? "open" : "")
              }
            >
              <button
                className="pick"
                aria-pressed={selected}
                onClick={() =>
                  choose(
                    chosen === i &&
                      window.matchMedia("(max-width: 1000px)").matches
                      ? null
                      : i,
                  )
                }
              >
                <span className="issuer">
                  {l.funder || l.number || "Grants.gov"}
                  <ChevronRight />
                </span>
                <span className="noticeTitle">
                  {url && pictures.filter((x) => x === url).length === 1 && (
                    <Photo key={url} url={url} />
                  )}
                  {l.title}
                </span>
                <span className="facts">
                  <span className={l.status === "forecasted" ? "forecast" : ""}>
                    {l.reasons?.length
                      ? "Priority"
                      : titleCase(l.status || "posted")}
                  </span>
                  <span>
                    <CalendarDays />
                    {l.closes ? date(l.closes) : "Date pending"}
                  </span>
                  {(d?.amount || l.amount) && (
                    <span>{d?.amount || l.amount}</span>
                  )}
                </span>
                <span className="mobileToggle">
                  {chosen === i ? "Show less" : "View more"} <ChevronDown />
                </span>
              </button>
              {chosen === i && <div className="phonePreview">{preview(i)}</div>}
            </div>
          );
        })}
        {leads.length > pageSize && (
          <div className="pages">
            <button
              aria-label="Previous results"
              disabled={!current}
              onClick={() => change(current - 1)}
            >
              <ChevronLeft />
            </button>
            Page {current + 1} of {Math.ceil(leads.length / pageSize)}
            <button
              aria-label="Next results"
              disabled={(current + 1) * pageSize >= leads.length}
              onClick={() => change(current + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <div className="deskPreview">{preview(active)}</div>
    </div>
  );
}
export default function Discovery({ create }: { create: (x: Lead) => void }) {
  const initial =
    typeof window !== "undefined" &&
    new URLSearchParams(location.search).get("view") === "discover"
      ? ""
      : "oral health";
  const [input, set] = useState(initial),
    [query, search] = useState(initial),
    [status, filter] = useState("All calls"),
    [order, sort] = useState("Relevance");
  const fresh = useQuery({
    queryKey: ["grant-fresh"],
    queryFn: () =>
      adminApi.grants<{ day: string; leads: Lead[] } | null>("fresh"),
    retry: false,
    enabled: !query,
  });
  const results = useQuery({
    queryKey: ["grant-notices", query],
    queryFn: () => adminApi.grants<Lead[]>("search", { keyword: query }),
    enabled: !!query,
    retry: false,
    staleTime: 300000,
  });
  const state = query ? results : fresh;
  const leads = (query ? results.data || [] : fresh.data?.leads || []).filter(
    (l) => status === "All calls" || l.status === status.toLowerCase(),
  );
  if (order === "Closing soon")
    leads.sort(
      (a, b) =>
        (Date.parse(a.closes || "") || Infinity) -
        (Date.parse(b.closes || "") || Infinity),
    );
  if (order === "Newest")
    leads.sort(
      (a, b) =>
        (Date.parse(b.opens || "") || 0) - (Date.parse(a.opens || "") || 0),
    );
  function run(q: string) {
    set(q);
    filter("All calls");
    if (q === query) void state.refetch();
    else search(q);
  }
  return (
    <div className="funding">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim().length >= 2) run(input.trim());
        }}
      >
        <Search className="searchHint" aria-hidden />
        <input
          type="search"
          aria-label="Search Grants.gov"
          minLength={2}
          maxLength={120}
          placeholder="Search Grants.gov by topic or keyword"
          value={input}
          onChange={(e) => set(e.target.value)}
        />
        <button
          className="primary compactAction"
          aria-label="Search"
          title="Search"
          disabled={input.trim().length < 2 || state.isFetching}
        >
          <Search aria-hidden /> <span>Search</span>
        </button>
      </form>
      <div className="topics">
        {[
          "",
          "oral health",
          "digital health",
          "artificial intelligence",
          "global health",
        ].map((x) => (
          <button key={x} aria-pressed={query === x} onClick={() => run(x)}>
            {x ? titleCase(x) : "Priority matches"}
          </button>
        ))}
      </div>
      <div className="searchInfo">
        <h2 aria-live="polite">
          {state.isLoading
            ? "Searching…"
            : state.isError
              ? "Search unavailable"
              : query
                ? "Opportunities"
                : "Priority matches"}{" "}
          {!state.isLoading && !state.isError && <span>{leads.length}</span>}
        </h2>
        <div className="options">
          <SlidersHorizontal />
          <select
            aria-label="Opportunity status"
            value={status}
            onChange={(e) => filter(e.target.value)}
          >
            {["All calls", "Posted", "Forecasted"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Sort results"
            value={order}
            onChange={(e) => sort(e.target.value)}
          >
            {["Relevance", "Closing soon", "Newest"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      </div>
      {state.isError ? (
        <button onClick={() => state.refetch()}>Retry search</button>
      ) : state.isLoading ? (
        <progress aria-label="Loading opportunities" />
      ) : !query && !fresh.data?.leads.length ? (
        <p>
          No priority matches{" "}
          {fresh.data ? "on " + date(fresh.data.day) : "yet"}. Select a topic to
          explore other calls.
        </p>
      ) : (
        <Reader
          key={JSON.stringify([query, status, order])}
          leads={leads}
          create={create}
        />
      )}
    </div>
  );
}
export function Backup({
  status,
  download,
}: {
  status?: {
    connected: boolean;
    syncedAt?: string;
    pending: boolean;
    retrying: boolean;
  };
  download: () => void;
}) {
  return (
    <div className="snapshot">
      <div>
        <strong>Pipeline backup</strong>
        <small>
          {status?.retrying
            ? "Sheets will retry automatically"
            : status?.pending
              ? "Syncing changes…"
              : status?.syncedAt
                ? "Last sync " + new Date(status.syncedAt).toLocaleString()
                : "Google connection pending"}
        </small>
      </div>
      <div className="actions">
        <button onClick={download}>
          <Download />
          CSV
        </button>
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://docs.google.com/spreadsheets/d/1PSRQs7vLxCFV4aBDz67OTWTYsxxuDAd_9BO62WmnBSI/edit#gid=1730071684"
        >
          Open Sheets <ArrowUpRight />
        </a>
      </div>
    </div>
  );
}
export async function downloadPipeline() {
  const data = await adminApi.grants<(string | number)[][]>("export");
  const csv = data
    .map((r) =>
      r
        .map((cell) => {
          let s = String(cell);
          if (/^\s*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download =
    "foundation-grants-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
