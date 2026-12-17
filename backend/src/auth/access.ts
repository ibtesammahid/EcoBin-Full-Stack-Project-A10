import type { Collection, Filter, ObjectId } from "mongodb";
import type { CollectionRequest } from "../domain.js";
import type { AuthenticatedUser } from "./jwt.js";

export function collectionRequestScope(user: AuthenticatedUser): Filter<CollectionRequest> {
  if (user.role === "ADMIN") return {};
  if (user.role === "OPERATOR") return { operatorId: user.id };
  return { customerId: user.id };
}

export function findAccessibleCollectionRequest(
  collection: Collection<CollectionRequest>,
  id: ObjectId,
  user: AuthenticatedUser,
) {
  return collection.findOne({ _id: id, ...collectionRequestScope(user) });
}
