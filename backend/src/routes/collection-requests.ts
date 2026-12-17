import { Router } from "express";
import { findAccessibleCollectionRequest } from "../auth/access.js";
import { authenticate } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { businessId } from "../http/validation.js";

export const collectionRequestRouter = Router();

collectionRequestRouter.get("/:id", authenticate, async (request, response, next) => {
  const user = request.authUser;
  if (!user) {
    response.status(401).json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } });
    return;
  }

  let id: ReturnType<typeof businessId>;
  try {
    id = businessId(request.params.id, "id");
  } catch (error) {
    next(error);
    return;
  }

  try {
    const { collections } = await connectDatabase();
    const record = await findAccessibleCollectionRequest(collections.collectionRequests, id, user);
    if (!record) {
      response.status(404).json({ error: { code: "NOT_FOUND", message: "Collection request not found." } });
      return;
    }
    response.json(record);
  } catch (error) {
    next(error);
  }
});
