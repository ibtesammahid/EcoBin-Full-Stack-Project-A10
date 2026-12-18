export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export function validPhone(value: unknown): value is string {
  if (typeof value !== "string" || !/^\+?[\d ()-]{7,24}$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function validName(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 2 && value.trim().length <= 100;
}

export function validImgBBImage(value: unknown): value is string {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === "i.ibb.co" && !url.username && !url.password && !url.port &&
    url.pathname.split("/").filter(Boolean).length >= 2 && !url.hash;
}
