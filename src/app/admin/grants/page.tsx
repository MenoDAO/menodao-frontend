"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Plus, Search, Upload, ChevronRight } from "lucide-react";
import { adminApi } from "@/lib/admin-api";
import { useAdminStore } from "@/lib/admin-store";
import {
  empty,
  eat,
  pretty,
  type Data,
  type Row,
  type RecordView,
  type Lead,
} from "./model";
import Editor from "./editor";
import "./grants.css";

type Held = { externalId: string; title: string; hold: string | null };
export default function Grants() {
  const id = useAdminStore((s) => s.admin?.id);
  const access = useQuery({
    queryKey: ["grant-access", id],
    queryFn: () => adminApi.grantAccess(),
    retry: false,
    enabled: !!id,
  });
  const pipeline = useQuery({
    queryKey: ["grants", id],
    queryFn: () => adminApi.grants<Row[]>("list"),
    enabled: !!access.data?.allowed,
    retry: false,
  });
  const [view, setView] = useState("Pipeline"),
    [filter, setFilter] = useState("All"),
    [search, setSearch] = useState(""),
    [keyword, setKeyword] = useState("digital health");
  const [hits, setHits] = useState<Lead[]>(),
    [batch, setBatch] = useState<{ pkg: unknown; leads: Held[] }>(),
    [ids, setIds] = useState<string[]>([]);
  const [data, setData] = useState<Data>(empty()),
    [saved, setSaved] = useState<RecordView>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [dirty, setDirty] = useState(false);
  const [mail, setMail] = useState("");
  const admin = access.data;
  async function run(fn: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      document.querySelector("main")?.scrollTo(0, 0);
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  function show(name: string) {
    setView(name);
    setError("");
    document.querySelector("main")?.scrollTo(0, 0);
  }
  function create(lead?: Lead) {
    setSaved(undefined);
    setData(empty(lead));
    setDirty(false);
    show("Application");
  }
  async function open(id: string) {
    const row = await adminApi.grants<RecordView>("read", { id });
    setSaved(row);
    setData(row.dossier);
    setDirty(false);
    show("Application");
  }
  useEffect(() => {
    if (!admin?.allowed) return;
    const url = new URL(location.href),
      box = url.searchParams.get("mailbox"),
      msg = url.searchParams.get("message");
    if (!box || !msg) return;
    let active = true;
    adminApi
      .mailMessage(box, msg)
      .then((m) => {
        if (!active) return;
        if (
          m.verdict !== "CLEAN" ||
          m.folder !== "INBOX" ||
          m.direction !== "INBOUND"
        )
          throw Error("Only reviewed inbox messages can start a draft.");
        setMail(m.text);
        setData(empty({ title: m.subject, source: "", funder: "" }));
        setView("Application");
        history.replaceState(null, "", url.pathname);
      })
      .catch(() => {
        if (active)
          setError("Unable to open this message. Check your mailbox access.");
      });
    return () => {
      active = false;
    };
  }, [admin?.allowed]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  if (!admin?.allowed)
    return (
      <p className="text-gray-200">
        {access.isPending
          ? "Checking access…"
          : access.isError
            ? "Cannot load grant permissions."
            : "Grant Engine access requires an authorized Foundation account."}
      </p>
    );
  const rows = pipeline.data || [],
    visible = rows
      .filter(
        (r) =>
          (filter === "All" || r.phase === filter) &&
          [r.title, r.funder, r.initiative]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .sort(
        (a, b) =>
          (a.deadline || "z").localeCompare(b.deadline || "z") ||
          b.score - a.score,
      );
  return (
    <div className="grants">
      <header>
        <div>
          <p>Dr. Papi Foundation</p>
          <h1>Grant Engine</h1>
        </div>
        {view === "Application" ? (
          <button
            disabled={busy}
            onClick={() => {
              if (!dirty || confirm("Discard unsaved changes?")) {
                setDirty(false);
                setMail("");
                show("Pipeline");
              }
            }}
          >
            <ArrowLeft />
            Pipeline
          </button>
        ) : (
          <button className="primary" onClick={() => create()}>
            <Plus />
            New opportunity
          </button>
        )}
      </header>
      {!admin.configured && (
        <p className="warning">
          Founder account pending. Approvals and sending are disabled.
        </p>
      )}
      {view !== "Application" && (
        <nav>
          {[
            "Pipeline",
            "Discover",
            "Research intake",
            ...(admin.founder ? ["Team"] : []),
          ].map((x) => (
            <button
              key={x}
              aria-pressed={view === x}
              disabled={busy}
              onClick={() => show(x)}
            >
              {x}
            </button>
          ))}
        </nav>
      )}
      {error && (
        <div role="alert" className="warning">
          {error}
        </div>
      )}
      {busy && <p role="status">Working…</p>}
      {view === "Pipeline" && (
        <>
          <div className="tools">
            <label>
              Search opportunities
              <input
                placeholder="Title, funder or initiative"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label>
              Stage
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {[
                  "All",
                  "DRAFT",
                  "REVIEW",
                  "APPROVED",
                  "QUEUED",
                  "SUBMITTED",
                  "AWARDED",
                  "DECLINED",
                  "WITHDRAWN",
                ].map((x) => (
                  <option key={x} value={x}>
                    {pretty(x)} ·{" "}
                    {rows.filter((r) => x === "All" || r.phase === x).length}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={busy} onClick={() => pipeline.refetch()}>
              Refresh
            </button>
          </div>
          {pipeline.isError ? (
            <p role="alert">Unable to load the pipeline. Retry with Refresh.</p>
          ) : pipeline.isPending ? (
            <p>Loading opportunities…</p>
          ) : visible.length === 0 ? (
            <section>
              <h2>
                {rows.length
                  ? "No matching applications"
                  : "Start your funding pipeline"}
              </h2>
              <p>
                {rows.length
                  ? "Change the search or stage filter."
                  : "Find a call, import supervised research or start from a message in Email."}
              </p>
              <button onClick={() => show("Discover")}>
                <Search />
                Find opportunities
              </button>
            </section>
          ) : (
            <div className="records">
              {visible.map((r) => (
                <button
                  disabled={busy}
                  key={r.id}
                  onClick={() => run(() => open(r.id))}
                >
                  <span>
                    <strong>{r.title}</strong>
                    <small>
                      {r.funder} · {r.initiative} {r.amount}
                    </small>
                  </span>
                  <span>
                    {r.rolling
                      ? "Rolling"
                      : r.deadline
                        ? eat(r.deadline) + " EAT"
                        : "Deadline unknown"}
                    <small>Fit {r.score}/100</small>
                  </span>
                  <span>
                    {pretty(r.phase)}
                    <small>{r.delivery}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {view === "Discover" && (
        <section>
          <h2>Search Grants.gov</h2>
          <p>
            Posted and forecasted calls. Check the official notice for Kenyan
            eligibility, deadlines and required partners.
          </p>
          <form
            className="tools"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                setHits(await adminApi.grants<Lead[]>("search", { keyword }));
              });
            }}
          >
            <label>
              Keywords
              <input
                required
                minLength={2}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </label>
            <button disabled={busy} className="primary">
              <Search />
              Search
            </button>
          </form>
          <div className="actions">
            {["oral health", "artificial intelligence", "global health"].map(
              (x) => (
                <button key={x} onClick={() => setKeyword(x)}>
                  {x}
                </button>
              ),
            )}
          </div>
          {hits?.length === 0 && <p>No calls found. Try a broader keyword.</p>}
          {hits?.map((h) => (
            <article key={h.source}>
              <h3>{h.title}</h3>
              <p>
                {h.funder} · {h.status} {h.closes}
              </p>
              <div className="actions">
                <a target="_blank" rel="noreferrer" href={h.source}>
                  Official notice
                </a>
                <button onClick={() => create(h)}>Prepare draft</button>
              </div>
            </article>
          ))}
        </section>
      )}
      {view === "Research intake" && (
        <section>
          <h2>Preview a C2A research package</h2>
          <p>
            Choose the supervised research JSON. This creates unverified
            dashboard drafts only. The original sandbox stays unchanged.
          </p>
          <label>
            Research package
            <input
              disabled={busy}
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setBatch(undefined);
                setIds([]);
                if (file)
                  void run(async () => {
                    if (file.size > 480000) throw Error("Package too large.");
                    const pkg = JSON.parse(await file.text());
                    setBatch({
                      pkg,
                      leads: await adminApi.grants<Held[]>("preview", {
                        package: pkg,
                      }),
                    });
                  });
              }}
            />
          </label>
          {batch && (
            <>
              <p>
                {batch.leads.length} entries · Select up to three new leads.
              </p>
              {batch.leads.map((l, i) => (
                <label className="check" key={i}>
                  <input
                    type="checkbox"
                    checked={!l.hold && ids.includes(l.externalId)}
                    disabled={
                      !!l.hold ||
                      (!ids.includes(l.externalId) && ids.length === 3)
                    }
                    onChange={(e) =>
                      setIds(
                        e.target.checked
                          ? [...ids, l.externalId]
                          : ids.filter((x) => x !== l.externalId),
                      )
                    }
                  />
                  {l.title} {l.hold && " · " + l.hold}
                </label>
              ))}
              <button
                className="primary"
                disabled={!ids.length || busy}
                onClick={() =>
                  run(async () => {
                    await adminApi.grants("import", {
                      package: batch.pkg,
                      ids,
                    });
                    setBatch(undefined);
                    setIds([]);
                    await pipeline.refetch();
                    show("Pipeline");
                  })
                }
              >
                <Upload />
                Import selected drafts
              </button>
            </>
          )}
        </section>
      )}
      {view === "Team" && admin.founder && <Team />}
      {view === "Application" && (
        <Editor
          key={(saved?.id || "new") + saved?.version}
          admin={admin}
          mail={mail}
          saved={saved}
          data={data}
          change={(d) => {
            setData(d);
            setDirty(true);
          }}
          dirty={dirty}
          run={run}
          busy={busy}
          reload={async (id) => {
            await open(id);
            await pipeline.refetch();
          }}
        />
      )}
    </div>
  );
}

function Team() {
  const id = useAdminStore((s) => s.admin?.id);
  type User = {
    id: string;
    username: string;
    ending?: string;
    role: string;
    active: boolean;
  };
  const team = useQuery({
    queryKey: ["grant-team", id],
    queryFn: () => adminApi.grants<User[]>("team"),
  });
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function assign(u: User, role: string) {
    if (
      !confirm(
        "Change " +
          u.username +
          " (" +
          u.id +
          ") to " +
          role +
          "? This invalidates their outstanding approvals.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await adminApi.grants("assign", { adminId: u.id, role });
      await team.refetch();
    } catch {
      setError("Could not change access. Refresh and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Foundation grant team</h2>
      <p>
        Editors prepare drafts. Reviewers may also approve other people’s work.
        Email sending requires separate mailbox permission. Confirm the full
        account ID before granting access.
      </p>
      {team.isPending && <p>Loading accounts…</p>}
      {(team.isError || error) && (
        <p role="alert">{error || "Cannot load accounts."}</p>
      )}
      {team.data?.map((u) => (
        <article className="tools" key={u.id}>
          <div>
            <strong>
              {u.username} {u.ending && " · ••• " + u.ending}{" "}
              {!u.active && "(inactive)"}
            </strong>
            <small>{u.id}</small>
          </div>
          <label>
            Grant access
            <select
              disabled={busy}
              value={u.role}
              onChange={(e) => assign(u, e.target.value)}
            >
              <option value="NONE">No access</option>
              <option disabled={!u.active} value="EDITOR">
                Editor
              </option>
              <option disabled={!u.active} value="REVIEWER">
                Delegated reviewer
              </option>
            </select>
          </label>
        </article>
      ))}
    </section>
  );
}
