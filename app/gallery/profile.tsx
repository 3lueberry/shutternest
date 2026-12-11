"use client";

import { Check, Pencil, X } from "lucide-react";
import Image from "next/image";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Feedback } from "@/app/forms";
import { Avatar } from "./avatar";
import { selectAvatar, updateTitle } from "./actions";
import { Modal } from "./modal";
import type { GalleryPhoto, GalleryProfile } from "./types";

export function Profile({ profile, own, photos }: { profile: GalleryProfile; own: boolean; photos: GalleryPhoto[] }) {
  const [choosing, setChoosing] = useState(false);
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const stopEditing = () => {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  };

  return (
    <div className="gallery-heading">
      {own ? (
        <button type="button" className="avatar-button" aria-label="Change profile photo" onClick={() => setChoosing(true)}>
          <Avatar id={profile.avatarId} />
        </button>
      ) : <Avatar id={profile.avatarId} />}
      <div className="profile-text">
        {editing ? <TitleForm title={profile.title} onClose={stopEditing} /> : (
          <div className="title-row">
            <h1 title={profile.title}>{profile.title}</h1>
            {own && (
              <button type="button" ref={editButton} className="icon-button" aria-label="Edit gallery title" onClick={() => setEditing(true)}>
                <Pencil size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        <p className="profile-handle">@{profile.username}</p>
      </div>
      {choosing && <AvatarPicker avatarId={profile.avatarId} photos={photos} onClose={() => setChoosing(false)} />}
    </div>
  );
}

function TitleForm({ title, onClose }: { title: string; onClose: () => void }) {
  const [draft, setDraft] = useState(title);
  const [result, submit, pending] = useActionState(updateTitle, {});
  useEffect(() => {
    if (result.message) onClose();
  }, [result.message, onClose]);

  return (
    <form action={submit} className="title-editor" onKeyDown={(event) => {
      if (event.key === "Escape" && !pending) onClose();
    }}>
      <div className="title-row">
        <input
          className="title-input" name="title" aria-label="Gallery title" aria-invalid={Boolean(result.error)}
          autoFocus onFocus={(event) => event.currentTarget.select()}
          value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={60} required
        />
        <button className="icon-button" aria-label="Save gallery title" disabled={pending}>
          <Check size={20} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" aria-label="Cancel title edit" disabled={pending} onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <Feedback error={result.error} />
    </form>
  );
}

function AvatarPicker({ avatarId, photos, onClose }: { avatarId: string | null; photos: GalleryPhoto[]; onClose: () => void }) {
  const [selected, setSelected] = useState(avatarId ?? "");
  const formId = useId();
  const [result, submit, pending] = useActionState(selectAvatar, {});
  useEffect(() => {
    if (result.message) onClose();
  }, [result.message, onClose]);

  return (
    <Modal title="Choose a profile photo" onClose={onClose} footer={
      <button form={formId} disabled={pending || selected === (avatarId ?? "")}>{pending ? "Saving…" : "Use thumbnail"}</button>
    }>
      <form id={formId} action={submit} className="avatar-form">
        <fieldset className="avatar-choices">
          <legend className="visually-hidden">Profile photo</legend>
          <label className="avatar-option avatar-default">
            <input type="radio" name="photoId" value="" checked={selected === ""} onChange={() => setSelected("")} />
            <Avatar id={null} />
            <span>Default</span>
          </label>
          {photos.map((photo, index) => (
            <label className="avatar-option" key={photo.id}>
              <input
                type="radio" name="photoId" value={photo.id} checked={selected === photo.id}
                aria-label={photo.description || `Photo ${index + 1}`} onChange={() => setSelected(photo.id)}
              />
              <Image src={`/api/photos/${photo.id}`} alt="" width={photo.width} height={photo.height} unoptimized />
            </label>
          ))}
        </fieldset>
        {!photos.length && <p className="muted">Upload a JPEG to add a profile photo.</p>}
        <Feedback {...result} />
      </form>
    </Modal>
  );
}
