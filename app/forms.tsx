"use client";

import { useActionState, useState } from "react";
import { changePassword, signIn } from "./actions";

export function Feedback({ error, message }: { error?: string; message?: string }) {
  return error ? <p className="feedback error" role="alert">{error}</p>
    : message ? <p className="feedback success" role="status">{message}</p>
    : null;
}

export function SignInForm() {
  const [result, action, pending] = useActionState(signIn, {});
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="fields">
      <label>Email
        <input
          autoComplete="username"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          maxLength={254}
        />
      </label>
      <label>Password<input autoComplete="current-password" name="password" type="password" required maxLength={128} /></label>
      <Feedback {...result} />
      <button disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [result, action, pending] = useActionState(changePassword, {});
  return (
    <form action={action} className="fields">
      <label>Temporary or current password
        <input autoComplete="current-password" name="currentPassword" type="password" required maxLength={128} />
      </label>
      <label>New password
        <input autoComplete="new-password" name="newPassword" type="password" required minLength={12} maxLength={128} />
      </label>
      <label>Confirm new password
        <input autoComplete="new-password" name="confirmPassword" type="password" required minLength={12} maxLength={128} />
      </label>
      <Feedback {...result} />
      <button disabled={pending}>{pending ? "Saving…" : "Update password"}</button>
    </form>
  );
}
