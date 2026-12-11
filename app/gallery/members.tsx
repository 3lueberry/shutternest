"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { Feedback } from "@/app/forms";
import { createMember, editMember, removeMember } from "./admin-actions";
import { ConfirmDelete } from "./confirm";
import { Modal } from "./modal";
import type { AdminMember } from "./types";

type OpenDialog = { kind: "create" } | { kind: "edit" | "delete"; member: AdminMember };

export function Members({ members, actorId, viewed }: { members: AdminMember[]; actorId: string; viewed: string }) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const onClose = () => setDialog(null);

  return (
    <>
      <div className="section-bar">
        <h2>Members</h2>
        <button type="button" onClick={() => setDialog({ kind: "create" })}>
          <Plus size={18} aria-hidden="true" /> Create new user
        </button>
      </div>
      <p className="table-hint muted" id="member-table-hint">Scroll across to see all columns.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Member accounts" aria-describedby="member-table-hint">
        <table className="members-table">
          <thead><tr>
            <th scope="col">Username</th>
            <th scope="col">Email</th>
            <th scope="col">Active</th>
            <th scope="col">Allow upload</th>
            <th scope="col">Actions</th>
          </tr></thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.id}>
                <th scope="row">@{member.username}</th>
                <td>{member.email}</td>
                <td><span className={member.active ? "positive-state" : "muted"}>{member.active ? "Active" : "Disabled"}</span></td>
                <td>{member.uploadAllowed ? "Allow" : "Deny"}</td>
                <td><div className="row-actions">
                  {(!member.privileged || member.id === actorId) && (
                    <button type="button" className="icon-button" aria-label={`Edit @${member.username}`} onClick={() => setDialog({ kind: "edit", member })}>
                      <Pencil size={17} aria-hidden="true" />
                    </button>
                  )}
                  {!member.privileged && (
                    <button type="button" className="icon-button delete-icon" aria-label={`Delete @${member.username}`} onClick={() => setDialog({ kind: "delete", member })}>
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  )}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dialog?.kind === "create" && <MemberForm viewed={viewed} onClose={onClose} />}
      {dialog?.kind === "edit" && <MemberForm member={dialog.member} viewed={viewed} onClose={onClose} />}
      {dialog?.kind === "delete" && (
        <ConfirmDelete
          title={`Delete @${dialog.member.username}?`}
          description="This permanently removes the account, its gallery, and its photos."
          action={removeMember.bind(null, dialog.member.id, viewed)} onClose={onClose} onDeleted={onClose}
        />
      )}
    </>
  );
}

function MemberForm({ member, viewed, onClose }: { member?: AdminMember; viewed: string; onClose: () => void }) {
  const [email, setEmail] = useState(member?.email ?? "");
  const [username, setUsername] = useState(member?.username ?? "");
  const [active, setActive] = useState(member?.active ?? true);
  const [uploadAllowed, setUploadAllowed] = useState(member?.uploadAllowed ?? true);
  const [result, submit, pending] = useActionState(member ? editMember.bind(null, member.id, viewed) : createMember, {});
  useEffect(() => {
    if (result.message) onClose();
  }, [result.message, onClose]);

  return (
    <Modal title={member ? "Edit user" : "Create new user"} onClose={onClose}>
      <form action={submit} className="fields dialog-fields">
        <label>Username
          <input
            autoComplete="off" name="username" required minLength={2} maxLength={30}
            pattern={"[a-z0-9][a-z0-9\\-]{1,29}"} value={username} onChange={(event) => setUsername(event.target.value)}
            aria-describedby="username-hint"
          />
          <small id="username-hint">Use 2–30 lowercase letters, numbers or hyphens.</small>
        </label>
        <label>Email
          <input autoComplete="off" name="email" type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        {!member && (
          <label>Temporary password
            <input aria-describedby="password-hint" autoComplete="new-password" name="password" type="password" required minLength={12} maxLength={128} />
            <small id="password-hint">At least 12 characters. The user replaces it on first sign-in.</small>
          </label>
        )}
        <div className="checkboxes">
          <label><input name="active" type="checkbox" checked={active} disabled={member?.privileged} onChange={(event) => setActive(event.target.checked)} /> Active account</label>
          <label><input name="uploadAllowed" type="checkbox" checked={uploadAllowed} onChange={(event) => setUploadAllowed(event.target.checked)} /> Allow uploads</label>
        </div>
        <Feedback {...result} />
        <div className="modal-actions">
          <button disabled={pending}>{pending ? "Saving…" : member ? "Save changes" : "Create user"}</button>
        </div>
      </form>
    </Modal>
  );
}
