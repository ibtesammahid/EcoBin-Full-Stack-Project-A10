import type { Collection, ObjectId } from "mongodb";
import type { AuthenticatedUser } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";

export interface DirectoryUser {
  _id: string | ObjectId;
  role?: unknown;
  isActive?: unknown;
  updatedAt?: Date;
}

export type RequestCollections = Awaited<ReturnType<typeof connectDatabase>>["collections"];

export interface RequestContext {
  collections: RequestCollections;
  users: Collection<DirectoryUser>;
}

export type RequestContextProvider = () => Promise<RequestContext>;

export type RequestActor = AuthenticatedUser;

export async function liveRequestContext(): Promise<RequestContext> {
  const { collections, db } = await connectDatabase();
  return { collections, users: db.collection<DirectoryUser>("user") };
}
