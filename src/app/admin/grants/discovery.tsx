import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Search,
  Plus,
  Download,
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
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const photos = [
  "/gallery/image-12.jpg",
  "/carousel/slide-7.jpg",
  "/gallery/image-15.jpg",
  "/gallery/image-4.jpg",
  "/carousel/slide-9.jpg",
  "/gallery/image-1.jpg",
];
function date(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "Check notice";
  return new Date(
    value.length === 10 && value.includes("-") ? value + "T12:00:00" : value,
  ).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
function Result({
  lead,
  index,
  create,
}: {
  lead: Lead;
  index: number;
  create: (x: Lead) => void;
}) {
  const [expanded, expand] = useState(false);
  const detail = useQuery({
    queryKey: ["grant-detail", lead.id],
    queryFn: () => adminApi.grants<Info>("detail", { id: lead.id }),
    enabled: expanded,
    retry: false,
    staleTime: 300000,
  });
  const d = detail.data;
  const id = "notice-" + lead.id;
  return (
    <article className="opportunity">
      <div className="noticeLine">
        <div className="noticeMedia">
          <Image
            unoptimized
            fill
            sizes="200px"
            src={photos[index % photos.length]}
            alt=""
          />
        </div>
        <div className="noticeBody">
          <div className="noticeIssuer">
            {lead.funder} {lead.number && <span> · {lead.number}</span>}
          </div>
          <h3>{lead.title}</h3>
          <div className="noticeFacts">
            <span>
              {lead.reasons?.length
                ? "Priority match"
                : capitalize(lead.status || "Posted")}
            </span>
            <span>
              <CalendarDays />{" "}
              {lead.closes ? "Closes " + date(lead.closes) : "Deadline pending"}
            </span>
            {lead.amount && <span>Up to {lead.amount}</span>}
          </div>
          <button
            className="more"
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => expand(!expanded)}
          >
            {expanded ? "Show less" : "View more"} <ChevronDown />
          </button>
        </div>
      </div>
      <div id={id} hidden={!expanded} className="terms">
        {detail.isLoading && <p role="status">Loading the official notice…</p>}
        {detail.isError && (
          <div role="alert">
            <p>We couldn’t load the full notice.</p>
            <button onClick={() => detail.refetch()}>Try again</button>
          </div>
        )}
        {d && (
          <>
            <div className="noticeStats">
              {[
                ["Award ceiling", d.amount || "Not listed"],
                ["Cost sharing", d.costSharing],
                ["Posted", date(d.opens || lead.opens)],
                ["Closing date", date(d.closes || lead.closes)],
              ].map(([label, value]) => (
                <div key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <h4>{d.priority ? "Priority match" : d.geography}</h4>
            {d.reasons.length > 0 && <p>{d.reasons.join(" · ")}</p>}
            <p>
              {d.eligibility ||
                "Verify eligibility with the funder, including whether organisations in Kenya can apply."}
            </p>
            {d.applicants && (
              <details>
                <summary>Applicant categories</summary>
                <p>{d.applicants}</p>
              </details>
            )}
            <h4>What the funder supports</h4>
            <p>
              {d.summary ||
                "The funder has not supplied a summary. Check the official notice."}
            </p>
          </>
        )}
        <div className="actions">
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
    </article>
  );
}
export default function Discovery({ create }: { create: (x: Lead) => void }) {
  const initial =
    typeof window !== "undefined" &&
    new URLSearchParams(location.search).get("view") === "discover"
      ? ""
      : "oral health";
  const [keyword, set] = useState(initial),
    [query, search] = useState(initial);
  const fresh = useQuery({
    queryKey: ["grant-fresh"],
    queryFn: () =>
      adminApi.grants<{ day: string; leads: Lead[] } | null>("fresh"),
    retry: false,
  });
  const results = useQuery({
    queryKey: ["grant-notices", query],
    queryFn: () => adminApi.grants<Lead[]>("search", { keyword: query }),
    retry: false,
    enabled: !!query,
    staleTime: 300000,
  });
  const leads = query ? results.data : fresh.data?.leads || [];
  const state = query ? results : fresh;
  return (
    <section className="discover">
      <h2>Funding opportunities</h2>
      <p>
        Explore posted and forecasted calls from Grants.gov. Check eligibility
        before you invest time in a proposal.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (keyword.trim() === query) void results.refetch();
          else search(keyword.trim());
        }}
      >
        <input
          aria-label="Search Grants.gov"
          minLength={2}
          maxLength={120}
          placeholder="Search by topic or keyword"
          value={keyword}
          onChange={(e) => set(e.target.value)}
        />
        <button
          className="primary"
          disabled={keyword.trim().length < 2 || state.isFetching}
        >
          <Search />
          Search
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
          <button
            key={x}
            aria-pressed={query === x}
            onClick={() => {
              set(x);
              search(x);
            }}
          >
            {x ? capitalize(x) : "Priority matches"}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="resultLabel">
        {state.isLoading
          ? "Checking funding calls…"
          : state.isError
            ? "Unable to load opportunities"
            : query
              ? (leads?.length || 0) + " results for “" + query + "”"
              : fresh.data
                ? "Priority matches · " + date(fresh.data.day)
                : "First scan pending"}
      </div>
      {state.isError ? (
        <button onClick={() => state.refetch()}>Try again</button>
      ) : leads?.length ? (
        <>
          {leads.map((lead, i) => (
            <Result key={lead.source} index={i} lead={lead} create={create} />
          ))}
          <small>
            Photos from MenoDAO’s work illustrate the listings and do not imply
            funder affiliation.
          </small>
        </>
      ) : (
        !state.isLoading && (
          <p>
            {query
              ? "Try a broader topic."
              : "No shortlisted calls yet. Search by keyword to review other opportunities."}
          </p>
        )
      )}
    </section>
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
