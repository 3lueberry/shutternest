"use client";

import { useActionState, useEffect } from "react";
import { Feedback } from "@/app/forms";
import { Modal } from "./modal";
import type { FormResult } from "./types";

export function ConfirmDelete({
  title, description, action, onClose, onDeleted,
}: {
  title: string;
  description: string;
  action: (previous: FormResult, form: FormData) => Promise<FormResult>;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [result, submit, pending] = useActionState(action, {});
  useEffect(() => {
    if (result.message) onDeleted();
  }, [result.message, onDeleted]);

  return (
    <Modal title={title} onClose={onClose}>
      <p className="confirm-copy">{description}</p>
      <form action={submit}>
        <Feedback {...result} />
        <div className="modal-actions">
          <button type="button" className="secondary" autoFocus onClick={onClose}>Cancel</button>
          <button className="danger-button" disabled={pending}>{pending ? "Deleting…" : "Delete"}</button>
        </div>
      </form>
    </Modal>
  );
}
