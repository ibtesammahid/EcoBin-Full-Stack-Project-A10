import type { ErrorRequestHandler } from "express";
import { MongoServerError } from "mongodb";

export class InputError extends Error {
  constructor(public readonly field: string, message: string) {
    super(message);
  }
}

export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

export const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof InputError) {
    response.status(400).json({ error: { code: "INVALID_INPUT", field: error.field, message: error.message } });
    return;
  }
  if (error instanceof MongoServerError && error.code === 11000) {
    response.status(409).json({ error: { code: "CONFLICT", message: "A record with that identifier already exists." } });
    return;
  }
  if (error instanceof Error && "type" in error) {
    switch (error.type) {
      case "entity.parse.failed":
        response.status(400).json({ error: { code: "INVALID_JSON", message: "Supply a valid JSON object or array." } });
        return;
      case "entity.too.large":
        response.status(413).json({ error: { code: "BODY_TOO_LARGE", message: "The request body exceeds the size limit." } });
        return;
      case "charset.unsupported":
      case "encoding.unsupported":
        response.status(415).json({ error: { code: "UNSUPPORTED_ENCODING", message: "Use a supported request encoding." } });
        return;
    }
  }
  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." } });
};
