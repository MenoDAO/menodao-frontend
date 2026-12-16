"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type MailboxSetup, type ManagedMailbox } from "@/lib/admin-api";
import { useAdminStore } from "@/lib/admin-store";

const field = "w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-white";
const label = "grid gap-1 text-sm text-gray-200";

export default function ManageMailPage() {
  const admin = useAdminStore((state) => state.admin);
  const [id, setId] = useState("");
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["admin-mail", admin?.id, "management"],
    queryFn: () => adminApi.manageMailboxes(),
    enabled: admin?.role === "SUPER_ADMIN",
    retry: false,
  });
  const selected = query.data?.mailboxes.find((item) => item.id === id);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 lg:p-6">
      <Link href="/admin/mail" className="text-sm text-emerald-300 hover:underline">Back to Email</Link>
      <h1 className="text-2xl font-semibold text-white">Mailbox settings</h1>
      {admin?.role !== "SUPER_ADMIN" ? <p className="text-gray-300">Mailbox settings are available to super admins.</p> :
        query.isPending ? <p role="status" className="text-gray-300">Loading mailbox settings…</p> :
        !query.data ? <p role="alert" className="text-gray-300">Mailbox settings are unavailable.</p> : (
          <>
            <label className={label}>Mailbox
              <select className={field} value={id} onChange={(event) => setId(event.target.value)}>
                <option value="">Create mailbox</option>
                {query.data.mailboxes.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
              </select>
            </label>
            <MailboxForm key={id} selected={selected} admins={query.data.admins} onSaved={(row) => {
              setId(row.id);
              void client.invalidateQueries({ queryKey: ["admin-mail"] });
            }} />
          </>
        )}
    </div>
  );
}

function MailboxForm({ selected, admins, onSaved }: {
  selected?: ManagedMailbox;
  admins: { id: string; username: string }[];
  onSaved: (row: ManagedMailbox) => void;
}) {
  const [alias, setAlias] = useState<ManagedMailbox["aliases"][number] | undefined>();
  const [member, setMember] = useState<ManagedMailbox["memberships"][number] | undefined>();
  const [section, setSection] = useState<"general" | "alias" | "access" | "alerts">("general");
  const save = useMutation({ mutationFn: (input: MailboxSetup) => adminApi.saveMailbox(selected?.id, input), onSuccess: onSaved });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: MailboxSetup = {
      label: form.get("label")?.toString() ?? selected?.label ?? "",
      type: form.get("type")?.toString() ?? selected?.type ?? "STAFF",
      active: section === "general" ? form.has("active") : Boolean(selected?.active),
    };
    if (section === "alias") input.alias = {
      address: String(form.get("aliasAddress")), active: form.has("aliasActive"), isDefault: form.has("aliasDefault"),
    };
    if (section === "access") input.membership = {
      adminId: String(form.get("adminId")), canRead: form.has("canRead"), canSend: form.has("canSend"),
    };
    if (section === "alerts") input.destination = {
      address: String(form.get("destination")), enabled: form.has("enabled"), verified: form.has("verified"),
    };
    save.mutate(input);
  }

  return (
    <div className="space-y-4">
      {selected && <nav aria-label="Mailbox settings sections" className="flex flex-wrap gap-2">
        {([["general", "General"], ["alias", "Work addresses"], ["access", "Admin access"], ["alerts", "Personal alerts"]] as const).map(([value, text]) =>
          <button key={value} aria-current={section === value ? "page" : undefined}
            className={`rounded-md px-3 py-2 text-sm ${section === value ? "bg-emerald-950 text-emerald-200" : "text-gray-300 hover:bg-gray-800"}`}
            onClick={() => { setSection(value); save.reset(); }}>{text}</button>)}
      </nav>}
      <form key={`${section}:${alias?.id ?? ""}:${member?.adminId ?? ""}`} className="space-y-4 rounded-xl border border-gray-700 bg-gray-800 p-4" onSubmit={submit}>
        {section === "general" && <>
          <label className={label}>Name<input className={field} name="label" defaultValue={selected?.label} maxLength={100} required /></label>
          <label className={label}>Mailbox type<select className={field} name="type" defaultValue={selected?.type ?? "STAFF"} disabled={Boolean(selected)}>
            <option value="STAFF">Staff</option><option value="FOUNDER">Founder</option><option value="SUPPORT">Support</option>
          </select></label>
          <label className="block text-sm text-gray-200"><input type="checkbox" name="active" defaultChecked={selected?.active} /> Active</label>
        </>}
        {section === "alias" && <>
          <ul className="space-y-2 text-sm text-gray-300">
            {selected?.aliases.map((item) => <li key={item.id}><button type="button" className="text-emerald-300 hover:underline" onClick={() => setAlias(item)}>{item.address}</button> · {item.active ? "Active" : "Inactive"}{item.isDefault ? " · Default sender" : ""}</li>)}
          </ul>
          {alias && <button type="button" className="text-sm text-emerald-300" onClick={() => setAlias(undefined)}>Add another work address</button>}
          <label className={label}>Work address<input className={field} name="aliasAddress" type="email" defaultValue={alias?.address} readOnly={Boolean(alias)} required /></label>
          <label className="block text-sm text-gray-200"><input type="checkbox" name="aliasActive" defaultChecked={alias?.active} /> Active</label>
          <label className="block text-sm text-gray-200"><input type="checkbox" name="aliasDefault" defaultChecked={alias?.isDefault} /> Default sender</label>
        </>}
        {section === "access" && <>
          <ul className="space-y-2 text-sm text-gray-300">
            {selected?.memberships.map((item) => <li key={item.adminId}><button type="button" className="text-emerald-300 hover:underline" onClick={() => setMember(item)}>{admins.find(({ id }) => id === item.adminId)?.username ?? "Inactive admin"}</button> · {item.canSend ? "Read and send" : item.canRead ? "Read" : "Revoked"}</li>)}
          </ul>
          {member && <button type="button" className="text-sm text-emerald-300" onClick={() => setMember(undefined)}>Assign another admin</button>}
          <label className={label}>Admin account<select className={field} name="adminId" defaultValue={member?.adminId ?? ""} required>
            <option value="">Select an admin</option>
            {admins.map(({ id, username }) => <option key={id} value={id}>{username}</option>)}
            {member && !admins.some(({ id }) => id === member.adminId) && <option value={member.adminId}>Inactive admin</option>}
          </select></label>
          <label className="block text-sm text-gray-200"><input name="canRead" type="checkbox" defaultChecked={member?.canRead} /> Read messages</label>
          <label className="block text-sm text-gray-200"><input name="canSend" type="checkbox" defaultChecked={member?.canSend} /> Send as this mailbox</label>
        </>}
        {section === "alerts" && <>
          <label className={label}>Personal destination<input className={field} name="destination" type="email" defaultValue={selected?.destination?.address} required /></label>
          <label className="block text-sm text-gray-200"><input name="verified" type="checkbox" /> I verified ownership of this address</label>
          <label className="block text-sm text-gray-200"><input name="enabled" type="checkbox" defaultChecked={selected?.destination?.enabled} /> Send new mail alerts</label>
          {selected?.destination?.verifiedAt && <p className="text-sm text-gray-300">The saved destination has been verified.</p>}
        </>}
        {save.isError && <p role="alert" className="text-sm text-red-300">{save.error.message}</p>}
        {save.isSuccess && <p role="status" className="text-sm text-emerald-200">Mailbox settings saved.</p>}
        <button disabled={save.isPending} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{save.isPending ? "Saving…" : "Save settings"}</button>
      </form>
    </div>
  );
}
