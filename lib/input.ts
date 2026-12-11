export const usernamePattern = /^[a-z0-9][a-z0-9-]{1,29}$/;
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validPassword = (value: string) => value.length >= 12 && value.length <= 128;

export function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function galleryPath(username: string) {
  return `/u/${username}`;
}

export const photoIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
