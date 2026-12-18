export function cloudinaryImageUrl(value: unknown, cloudName = process.env.CLOUDINARY_CLOUD_NAME): value is string {
  if (!cloudName || typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === "res.cloudinary.com" &&
    url.pathname.startsWith(`/${cloudName}/image/upload/`) && !url.pathname.endsWith("/") &&
    !url.username && !url.password && !url.port && !url.search && !url.hash;
}
