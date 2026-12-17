import cors, { type CorsOptions } from "cors";

function normalizeOrigin(value: string) {
  const url = new URL(value.trim());
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash) {
    throw new Error("CORS origins must be exact HTTP(S) origins without a path.");
  }
  return url.origin;
}

export function allowedClientOrigins(env: NodeJS.ProcessEnv = process.env) {
  const configured = [env.CLIENT_URL ?? "http://localhost:3000", ...(env.CLIENT_URLS ?? "").split(",")]
    .map(value => value.trim())
    .filter(Boolean);
  return new Set(configured.map(normalizeOrigin));
}

export function createCorsMiddleware(env: NodeJS.ProcessEnv = process.env) {
  const origins = allowedClientOrigins(env);
  const options: CorsOptions = {
    origin(origin, callback) {
      callback(null, !origin || origins.has(origin));
    },
    allowedHeaders: ["Content-Type", "Authorization"],
  };
  return cors(options);
}
