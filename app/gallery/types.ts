export type GalleryPhoto = { id: string; width: number; height: number; description: string };
export type GalleryProfile = { username: string; title: string; avatarId: string | null };
export type MemberPreview = Pick<GalleryProfile, "username" | "avatarId">;
export type AdminMember = { id: string; username: string; email: string; active: boolean; uploadAllowed: boolean; privileged: boolean };
export type FormResult = { error?: string; message?: string };
