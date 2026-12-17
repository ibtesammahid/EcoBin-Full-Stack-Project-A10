import "dotenv/config";
import express from "express";
import { collectionRequestRouter } from "./routes/collection-requests.js";
import { categoryRouter } from "./routes/categories.js";
import { createCorsMiddleware } from "./http/cors.js";
import { handleError } from "./http/errors.js";

export const app = express();

app.use(createCorsMiddleware());
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});
app.use("/api/categories", categoryRouter);
app.use("/api/collection-requests", collectionRequestRouter);

app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found." } });
});
app.use(handleError);
