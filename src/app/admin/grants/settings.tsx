import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/admin-api";
import { ArrowUpRight, Check, Search } from "lucide-react";
type Setup = {
  version: string;
  founder?: string;
  ending?: string;
  account: string | null;
};
type Match = { id: string; username: string; ending: string };
export default function Settings({
  refresh,
  backup,
}: {
  refresh: () => Promise<unknown>;
  backup?: { syncedAt?: string; pending: boolean; retrying: boolean };
}) {
  const [phone, setPhone] = useState(""),
    [account, setAccount] = useState<string>(),
    [match, setMatch] = useState<Match>(),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState<{
      area: string;
      error: boolean;
      message: string;
    }>();
  const q = useQuery({
    queryKey: ["grant-setup"],
    queryFn: () => adminApi.grants<Setup>("setup"),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const data = q.data;
  if (!data)
    return q.isError ? (
      <button onClick={() => q.refetch()}>
        Could not load settings · Retry
      </button>
    ) : (
      <progress aria-label="Loading settings" />
    );
  async function run(area: string, fn: () => Promise<string>) {
    setFeedback(undefined);
    setBusy(true);
    try {
      const message = await fn();
      if (message) {
        setFeedback({ area, message, error: false });
        await Promise.all([q.refetch(), refresh()]);
      }
    } catch (e) {
      setFeedback({
        area,
        error: true,
        message: e instanceof Error ? e.message : "Please retry.",
      });
    } finally {
      setBusy(false);
    }
  }
  function notice(area: string) {
    return feedback?.area === area ? (
      <p
        role={feedback.error ? "alert" : "status"}
        className={feedback.error ? "warning" : "success"}
      >
        {feedback.message}
      </p>
    ) : null;
  }
  const email = account ?? data.account ?? "";
  function connect(next: string | null) {
    if (
      !confirm(
        next
          ? "Replace the Dashboard Backup tab’s tracking rows with the current pipeline and keep it synced?"
          : "Stop future syncs? Existing spreadsheet data will remain.",
      )
    )
      return;
    void run("sheets", async () => {
      await adminApi.grants("configureSheets", {
        account: next,
        previous: data?.account,
        confirmed: true,
      });
      setAccount(undefined);
      return next
        ? "Account verified. Check the first write below."
        : "Sync disconnected.";
    });
  }
  return (
    <div className="grantSettings">
      <section>
        <h2>Founder account</h2>
        <p>
          {data.founder ? (
            <>
              <strong>{data.founder}</strong> · ••• {data.ending}
            </>
          ) : (
            "No active account linked"
          )}
        </p>
        <p>
          Use the number on the Founder’s individual account in Admin users.
          Confirm ownership directly before linking. Only a Super Admin can
          change this link.
        </p>
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault();
            void run("phone", async () => {
              setMatch(
                await adminApi.grants<Match>("lookupFounder", { phone }),
              );
              return "";
            });
          }}
        >
          <label>
            Full phone number
            <input
              type="tel"
              autoComplete="off"
              required
              disabled={busy}
              value={phone}
              placeholder="+254 7…"
              onChange={(e) => {
                setPhone(e.target.value.replace(/[ ()-]/g, ""));
                setMatch(undefined);
                setFeedback(undefined);
              }}
            />
          </label>
          <button disabled={!phone || busy}>
            <Search aria-hidden /> Find account
          </button>
        </form>
        {match && (
          <div>
            <p>
              <strong>{match.username}</strong> · ••• {match.ending}
            </p>
            {data.founder === match.username ? (
              <p>Already linked.</p>
            ) : (
              <>
                <p>
                  Changing the Founder revokes existing team assignments. The
                  new Founder must appoint the team again.
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Confirm ownership and link " +
                          match.username +
                          " as Founder?",
                      )
                    )
                      void run("phone", async () => {
                        await adminApi.grants("bindFounder", {
                          adminId: match.id,
                          phone,
                          confirmed: true,
                          version: data.version,
                        });
                        setPhone("");
                        setMatch(undefined);
                        return "Founder linked. The Founder can now assign access under Team.";
                      });
                  }}
                >
                  <Check /> Link Founder
                </button>
              </>
            )}
          </div>
        )}
        {notice("phone")}
      </section>
      <section>
        <h2>Google Sheets</h2>
        <p>
          {data.account
            ? backup?.retrying
              ? "Sync failed · retrying automatically"
              : backup?.pending
                ? "Syncing…"
                : backup?.syncedAt
                  ? "Last verified sync · " +
                    new Date(backup.syncedAt).toLocaleString("en-KE", {
                      timeZone: "Africa/Nairobi",
                    }) +
                    " EAT"
                  : "Waiting for first verified sync"
            : "Disconnected"}
        </p>
        <p>
          Share the{" "}
          <a
            href="https://docs.google.com/spreadsheets/d/1PSRQs7vLxCFV4aBDz67OTWTYsxxuDAd_9BO62WmnBSI/edit#gid=1730071684"
            target="_blank"
            rel="noreferrer"
          >
            Foundation workbook <ArrowUpRight size={14} />
          </a>{" "}
          with the dedicated service account as Editor. Google grants file-wide
          access. Protect the historical tabs first.
        </p>
        <p>
          Only Dashboard Backup receives pipeline updates. The server needs
          permission to act as this account. Never paste a private key here.
        </p>
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault();
            connect(email.trim());
          }}
        >
          <label>
            Service account email
            <input
              type="email"
              required
              value={email}
              placeholder="backup@project.iam.gserviceaccount.com"
              disabled={busy}
              onChange={(e) => setAccount(e.target.value)}
            />
          </label>
          <button disabled={busy || !email} className="primary">
            {email === data.account ? "Verify & sync" : "Connect Sheets"}
          </button>
        </form>
        {data.account && (
          <button disabled={busy} onClick={() => connect(null)}>
            Disconnect
          </button>
        )}
        {notice("sheets")}
      </section>
    </div>
  );
}
