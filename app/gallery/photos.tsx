"use client";

import { Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useActionState, useEffect, useState } from "react";
import { uploadPhoto } from "@/app/actions";
import { Feedback } from "@/app/forms";
import { removePhoto } from "./actions";
import { ConfirmDelete } from "./confirm";
import { Modal } from "./modal";
import type { GalleryPhoto } from "./types";

export function Photos({
  photos, username, own, uploadAllowed,
}: { photos: GalleryPhoto[]; username: string; own: boolean; uploadAllowed: boolean }) {
  const [uploading, setUploading] = useState(false);
  const [current, setCurrent] = useState<GalleryPhoto | null>(null);

  return (
    <>
      <div className="section-bar">
        <p className="muted">{photos.length} {photos.length === 1 ? "photo" : "photos"}</p>
        {own && (
          <div className="upload-controls">
            {!uploadAllowed && <span className="muted" id="uploads-disabled">Uploads disabled</span>}
            <button
              type="button" disabled={!uploadAllowed}
              aria-describedby={!uploadAllowed ? "uploads-disabled" : undefined}
              onClick={() => setUploading(true)}
            >
              <Plus size={18} aria-hidden="true" /> Upload photo
            </button>
          </div>
        )}
      </div>
      {photos.length ? (
        <ul className="photo-grid" aria-label="Photos">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <button
                type="button" className="photo-tile"
                aria-label={photo.description ? `Open photo: ${photo.description}` : `Open photo ${index + 1}`}
                onClick={() => setCurrent(photo)}
              >
                <Image src={`/api/photos/${photo.id}`} alt={photo.description} width={photo.width} height={photo.height} unoptimized />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <section className="empty">
          <span className="empty-icon" aria-hidden="true" />
          <h2>No photos yet</h2>
          <p>{own && uploadAllowed ? "Upload a JPEG to start your gallery." : "There are no photos in this gallery."}</p>
        </section>
      )}
      {uploading && <UploadDialog username={username} onClose={() => setUploading(false)} />}
      {current && <PhotoViewer photo={current} own={own} onClose={() => setCurrent(null)} />}
    </>
  );
}

function UploadDialog({ username, onClose }: { username: string; onClose: () => void }) {
  const [result, submit, pending] = useActionState(uploadPhoto.bind(null, username), {});
  const [description, setDescription] = useState("");
  useEffect(() => {
    if (result.message) onClose();
  }, [result.message, onClose]);

  return (
    <Modal title="Upload photo" onClose={onClose}>
      <form action={submit} className="fields dialog-fields">
        <label>JPEG file
          <input aria-describedby="file-hint" name="photo" type="file" accept="image/jpeg,.jpg,.jpeg" required />
          <small id="file-hint">Maximum file size: 5 MB.</small>
        </label>
        <label>Description <span className="optional">(optional)</span>
          <input name="description" maxLength={160} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <Feedback {...result} />
        <div className="modal-actions"><button disabled={pending}>{pending ? "Uploading…" : "Upload JPEG"}</button></div>
      </form>
    </Modal>
  );
}

function PhotoViewer({ photo, own, onClose }: { photo: GalleryPhoto; own: boolean; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Modal
        title={photo.description || "Photo"} media dismissOutside onClose={onClose}
        tools={own && (
          <button type="button" className="icon-button delete-icon" aria-label="Delete photo" onClick={() => setConfirm(true)}>
            <Trash2 size={21} aria-hidden="true" />
          </button>
        )}
      >
        <Image
          src={`/api/photos/${photo.id}`} alt={photo.description} width={photo.width} height={photo.height}
          unoptimized className="viewer-photo"
        />
      </Modal>
      {confirm && (
        <ConfirmDelete
          title="Delete this photo?"
          description="It will be removed from your gallery. If it’s your profile photo, your thumbnail will return to the default."
          action={removePhoto.bind(null, photo.id)} onClose={() => setConfirm(false)} onDeleted={onClose}
        />
      )}
    </>
  );
}
