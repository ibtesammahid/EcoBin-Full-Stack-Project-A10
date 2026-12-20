import { positiveInteger } from "../categories/validation.js";
import { enumValue } from "./validation.js";

export function pagination(query: Record<string, unknown>, defaultLimit = 10) {
  const page = positiveInteger(query.page, "page", 1, 1_000_000);
  const limit = positiveInteger(query.limit ?? query.pageSize, "limit", defaultLimit, 50);
  return { page, pageSize: limit };
}

export function direction(value: unknown, ascending = "oldest", descending = "newest", fallback = descending): 1 | -1 {
  return enumValue(value ?? fallback, "sort", [ascending, descending]) === ascending ? 1 : -1;
}

export function listResult<T>(data: T[], page: number, limit: number, total: number) {
  const meta = { page, limit, total, totalPages: Math.ceil(total / limit) };
  return { data, meta, page, pageSize: limit, total, totalPages: meta.totalPages };
}
