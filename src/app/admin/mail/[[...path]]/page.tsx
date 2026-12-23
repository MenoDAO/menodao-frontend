"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileDown, Inbox, Pencil, Reply, Search, Settings } from "lucide-react";
import { adminApi, type AdminMailbox, type AdminMailDetail, type MailFolder } from "@/lib/admin-api";
import { useAdminStore } from "@/lib/admin-store";

const folders: { id: MailFolder; label: string }[] = [
  { id: "INBOX", label: "Inbox" }, { id: "SENT", label: "Sent" }, { id: "SPAM", label: "Spam" },
];
const control = "rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400";
const action = "inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50";
const messageUrl = (mailbox: string, id: string) => `/admin/mail/${mailbox}/messages/${id}`;
const formatDate = (date: string) => new Date(date).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });

export default function AdminMailPage() {
  const { path = [] } = useParams<{ path?: string[] }>();
  const [folder, setFolder] = useState<MailFolder>("INBOX");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [composing, setComposing] = useState<"new" | "reply" | null>(null);
  const [feedback, setFeedback] = useState("");
  const admin = useAdminStore((state) => state.admin);
  const router = useRouter();
  const client = useQueryClient();
  const key = ["admin-mail", admin?.id];
  const mailboxes = useQuery({ queryKey: [...key, "mailboxes"], queryFn: () => adminApi.listMailboxes(), retry: false });
  const grants = useQuery({queryKey:["grant-access",admin?.id],queryFn:()=>adminApi.grantAccess(),retry:false,enabled:Boolean(admin?.id)});
  const requestedMailbox = path[0];
  const mailbox = requestedMailbox ? mailboxes.data?.find(({ id }) => id === requestedMailbox) : mailboxes.data?.[0];
  const selectedId = path[1] === "messages" ? path[2] : undefined;
  const listing = useInfiniteQuery({
    queryKey: [...key, "list", mailbox?.id, folder, search],
    queryFn: ({ pageParam }) => adminApi.mailMessages(mailbox!.id, folder, search, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.cursor ?? undefined,
    enabled: Boolean(mailbox),
    refetchInterval: 30_000,
    retry: false,
  });
  const detail = useQuery({
    queryKey: [...key, "detail", mailbox?.id, selectedId],
    queryFn: () => adminApi.mailMessage(mailbox!.id, selectedId!),
    enabled: Boolean(mailbox && selectedId),
    retry: false,
    refetchInterval: selectedId ? 15_000 : false,
  });

  const loadedId = detail.data?.id;
  const loadedDirection = detail.data?.direction;
  const mailboxId = mailbox?.id;
  const adminId = admin?.id;
  useEffect(() => {
    if (loadedId && mailboxId && loadedDirection === "INBOUND") {
      void adminApi.markMailRead(mailboxId, loadedId)
        .then(() => client.invalidateQueries({ queryKey: ["admin-mail", adminId, "list"] }))
        .catch(() => undefined);
    }
  }, [loadedId, loadedDirection, mailboxId, adminId, client]);

  const release = useMutation({
    mutationFn: () => adminApi.releaseMail(mailbox!.id, selectedId!),
    onSuccess: () => { setFeedback("Moved to Inbox."); void client.invalidateQueries({ queryKey: key }); },
    onError: (error) => setFeedback(error.message),
  });

  function selectFolder(value: MailFolder) {
    setFolder(value);
    setSearch("");
    setSearchInput("");
    setComposing(null);
    router.push(`/admin/mail/${mailbox?.id}`);
  }

  async function download(attachment: { id: string; name: string }) {
    setFeedback("");
    try {
      const blob = await adminApi.downloadMailAttachment(mailbox!.id, selectedId!, attachment.id);
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = attachment.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      setFeedback("This attachment is unavailable.");
    }
  }

  const message = detail.data;
  const rows = listing.data?.pages.flatMap(({ items }) => items) ?? [];
  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-4 lg:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-white">Email</h1>
        <div className="flex flex-wrap items-center gap-2">
          {admin?.role === "SUPER_ADMIN" && (
            <Link href="/admin/mail/manage" className={control}><Settings className="mr-1 inline size-4" /> Mailbox settings</Link>
          )}
          {mailbox?.canSend && <button className={action} onClick={() => { setFeedback(""); setComposing("new"); }}><Pencil className="size-4" /> Compose</button>}
        </div>
      </header>
      {feedback && <p role="status" className="text-sm text-gray-200">{feedback}</p>}
      {mailboxes.isPending ? <p role="status" className="text-gray-300">Loading mailboxes…</p> :
        !mailbox ? <p className="text-gray-300">{mailboxes.isError ? "Could not load mailboxes." : "This mailbox is unavailable."}</p> : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-300">
              Mailbox
              <select className={control} value={mailbox.id} onChange={(event) => {
                setFolder("INBOX"); setSearch(""); setSearchInput(""); setComposing(null); setFeedback("");
                router.push(`/admin/mail/${event.target.value}`);
              }}>
                {mailboxes.data?.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <nav aria-label="Mail folders" className="flex gap-1">
              {folders.map(({ id, label }) => (
                <button key={id} aria-current={folder === id ? "page" : undefined} className={`rounded-lg px-3 py-2 text-sm ${folder === id ? "bg-emerald-950 text-emerald-200" : "text-gray-300 hover:bg-gray-700"}`} onClick={() => selectFolder(id)}>{label}</button>
              ))}
            </nav>
          </div>
          {composing && (composing === "new" || message) && (
            <Composer key={`${mailbox.id}:${composing}:${selectedId ?? ""}`} mailbox={mailbox}
              reply={composing === "reply" ? message : undefined}
              close={() => setComposing(null)}
              onQueued={(id) => {
                setComposing(null); setFolder("SENT"); setSearch(""); setSearchInput("");
                setFeedback("Message queued for sending.");
                void client.invalidateQueries({ queryKey: key });
                router.push(messageUrl(mailbox.id, id));
              }} />
          )}
          <div className="grid overflow-hidden rounded-xl border border-gray-700 bg-gray-800 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
            <section aria-label="Messages" className={`${selectedId ? "hidden lg:block " : ""}min-w-0 border-gray-700 lg:border-r`}>
              <form className="flex gap-2 border-b border-gray-700 p-3" onSubmit={(event) => { event.preventDefault(); setSearch(searchInput.trim()); }}>
                <input className={`${control} min-w-0 flex-1`} aria-label="Search sender or subject" placeholder="Search sender or subject" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
                <button className={control} aria-label="Search"><Search className="size-4" /></button>
              </form>
              {listing.isPending && <p className="p-4 text-sm text-gray-300">Loading messages…</p>}
              {listing.isError && <p role="alert" className="p-4 text-sm text-red-300">Could not load messages.</p>}
              {!listing.isPending && !listing.isError && !rows.length && <p className="p-4 text-sm text-gray-300">{search ? "No matching messages." : "No messages in this folder."}</p>}
              <ul>
                {rows.map((row) => (
                  <li key={row.id} className="border-b border-gray-700">
                    <Link href={messageUrl(mailbox.id, row.id)} onClick={() => { setComposing(null); setFeedback(""); }} aria-current={row.id === selectedId ? "page" : undefined} className={`block px-4 py-3 hover:bg-gray-700 ${row.id === selectedId ? "bg-gray-700" : ""}`}>
                      <span className="block truncate text-xs text-gray-300">{row.direction === "OUTBOUND" ? row.recipients.join(", ") : row.sender || "Unknown sender"}</span>
                      <span className={`block truncate text-sm ${row.unread ? "font-semibold text-white" : "text-gray-200"}`}>{row.subject || "(No subject)"}</span>
                      <time className="text-xs text-gray-400" dateTime={row.receivedAt}>{formatDate(row.receivedAt)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
              {listing.hasNextPage && <button className={`${control} m-3`} disabled={listing.isFetchingNextPage} onClick={() => void listing.fetchNextPage()}>Load more</button>}
            </section>
            <section aria-label="Selected message" className={`${selectedId ? "" : "hidden lg:block "}min-w-0 p-4 lg:p-6`}>
              <Link href={`/admin/mail/${mailbox.id}`} className="mb-4 inline-flex items-center gap-2 text-sm text-emerald-300 lg:hidden" onClick={() => setComposing(null)}><ArrowLeft className="size-4" /> Back to messages</Link>
              {!selectedId ? <div className="flex min-h-52 items-center justify-center gap-2 text-sm text-gray-300"><Inbox className="size-5" /> Select a message to read</div> :
                detail.isPending ? <p role="status" className="text-gray-300">Loading message…</p> :
                !message ? <p role="alert" className="text-gray-300">This message is unavailable.</p> : (
                <div className="space-y-4">
                  <header className="space-y-2 border-b border-gray-700 pb-4">
                    <h2 className="break-words text-xl font-semibold text-white">{message.subject || "(No subject)"}</h2>
                    <p className="break-all text-sm text-gray-200">From {message.sender || "Unknown sender"}</p>
                    <p className="break-all text-sm text-gray-300">To {(message.direction === "INBOUND" ? message.deliveryAliases : message.recipients).join(", ")}</p>
                    <time className="text-xs text-gray-400" dateTime={message.receivedAt}>{formatDate(message.receivedAt)}</time>
                    {message.outbox?.map((job) => <p key={job.state} className="text-sm text-gray-300">{job.deliveryOutcome ?? ({ ACCEPTED: "Accepted by email provider", UNCERTAIN: "Acceptance uncertain. Review before resending.", FAILED: "Sending failed", SKIPPED: "Send cancelled" }[job.state] ?? "Sending queued")}</p>)}
                  </header>
                  {message.verdict !== "CLEAN" && <p className="rounded-lg border border-amber-700 px-3 py-2 text-sm text-amber-200">This message was flagged for review.</p>}
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-100">{message.text || "No readable text was available."}</p>
                  {message.attachments.length > 0 && <ul aria-label="Attachments" className="space-y-2">
                    {message.attachments.map((file) => <li key={file.id} className="flex flex-wrap items-center gap-2 text-sm text-gray-300">
                      <span className="break-all">{file.name}</span><span>{Math.ceil(file.bytes / 1024)} KB</span>
                      {file.scan === "CLEAN" ? <button className={control} onClick={() => void download(file)} aria-label={`Download ${file.name}`}><FileDown className="size-4" /></button> : <span>Blocked</span>}
                    </li>)}
                  </ul>}
                  {grants.data?.allowed && message.folder === "INBOX" && message.verdict === "CLEAN" && message.direction === "INBOUND" &&
                    <Link className={control} href={`/admin/grants?mailbox=${encodeURIComponent(mailbox.id)}&message=${encodeURIComponent(message.id)}`}>Start grant draft</Link>}
                  {message.folder === "SPAM" ? <button className={control} disabled={release.isPending} onClick={() => release.mutate()}>Move to Inbox</button> :
                    mailbox.canSend && message.direction === "INBOUND" && message.sender &&
                    <button className={action} onClick={() => setComposing("reply")}><Reply className="size-4" /> Reply</button>}
                  {message.thread.length > 1 && <nav aria-label="Thread messages" className="space-y-2 border-t border-gray-700 pt-4">
                    <h3 className="font-semibold text-white">Thread</h3>
                    {message.thread.filter(({ id }) => id !== message.id).map((item) =>
                      <Link key={item.id} className="block break-words text-sm text-emerald-300 hover:underline" href={messageUrl(mailbox.id, item.id)} onClick={() => setComposing(null)}>{item.subject || "(No subject)"} · {formatDate(item.receivedAt)}</Link>)}
                  </nav>}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Composer({ mailbox, reply, close, onQueued }: {
  mailbox: AdminMailbox; reply?: AdminMailDetail; close: () => void; onQueued: (id: string) => void;
}) {
  const [operationId] = useState(() => crypto.randomUUID());
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const sender = reply ? mailbox.aliases.find(({ address }) => reply.deliveryAliases.includes(address.toLowerCase())) :
    (mailbox.aliases.find(({ isDefault }) => isDefault) ?? mailbox.aliases[0]);
  const send = useMutation({
    mutationFn: (body: FormData) => adminApi.sendMail(mailbox.id, body),
    onSuccess: ({ messageId }) => onQueued(messageId),
    onError: (failure) => setError(failure.message),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length > 10 || files.reduce((size, file) => size + file.size, 0) > 25 * 1024 * 1024) {
      setError("Use up to 10 files totaling 25 MB, or include a recipient-restricted sharing link.");
      return;
    }
    const body = new FormData(event.currentTarget);
    body.set("operationId", operationId);
    if (reply) body.set("replyToId", reply.id);
    for (const file of files) body.append("files", file);
    setError("");
    send.mutate(body);
  }

  return (
    <form className="space-y-3 rounded-xl border border-gray-700 bg-gray-800 p-4" onSubmit={submit}>
      <h2 className="text-lg font-semibold text-white">{reply ? "Reply" : "New email"}</h2>
      <label className="grid gap-1 text-sm text-gray-200">From
        <select className={control} name="aliasId" defaultValue={sender?.id ?? ""} required>
          {mailbox.aliases.filter(({ address }) => !reply || reply.deliveryAliases.includes(address.toLowerCase())).map(({ id, address }) => <option key={id} value={id}>{address}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm text-gray-200">To
        <input className={control} name="to" placeholder="Separate multiple addresses with commas" defaultValue={reply?.replyTo ?? reply?.sender} disabled={Boolean(reply)} required />
      </label>
      {!reply && <label className="grid gap-1 text-sm text-gray-200">Subject<input className={control} name="subject" maxLength={400} required /></label>}
      <label className="grid gap-1 text-sm text-gray-200">Message<textarea className={control} name="text" rows={7} maxLength={500000} required /></label>
      <label className="grid gap-1 text-sm text-gray-200">Attachments
        <input className={control} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} />
        <span className="text-xs text-gray-300">Up to 10 PDF, image, or text files totaling 25 MB.</span>
      </label>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className={action} disabled={send.isPending || !sender}>{send.isPending ? "Queuing…" : "Send email"}</button>
        <button type="button" className={control} disabled={send.isPending} onClick={close}>Cancel</button>
      </div>
    </form>
  );
}
