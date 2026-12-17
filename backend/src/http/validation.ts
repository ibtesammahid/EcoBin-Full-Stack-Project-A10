import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { InputError } from "./errors.js";

export function objectFields(input: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("body", "Supply a JSON object.");
  }
  if (Object.keys(input).some(key => !allowed.includes(key))) {
    throw new InputError("body", "The request contains an unsupported field.");
  }
  return input as Record<string, unknown>;
}

export function enumValue<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  const match = allowed.find(option => option === value);
  if (match === undefined) throw new InputError(field, `Use one of: ${allowed.join(", ")}.`);
  return match;
}

export function businessId(value: unknown, field: string): ObjectId {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) {
    throw new InputError(field, "Supply a 24-character hexadecimal ID.");
  }
  return new ObjectId(value);
}

export function validateBody<T>(parse: (input: unknown) => T): RequestHandler {
  return (request, response, next) => {
    response.locals.validatedBody = parse(request.body);
    next();
  };
}
