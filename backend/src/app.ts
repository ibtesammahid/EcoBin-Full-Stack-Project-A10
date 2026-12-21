import "dotenv/config";
import express from "express";
import { chatRouter } from "./routes/chat.js";
import { collectionRequestRouter } from "./routes/collection-requests.js";
import { adminCategoryRouter, categoryRouter } from "./routes/categories.js";
import { adminAreaRouter, areaRouter } from "./routes/areas.js";
import { adminOperatorRouter } from "./routes/operators.js";
import { adminRecyclingCenterRouter, recyclingCenterRouter } from "./routes/recycling-centers.js";
import { createCorsMiddleware } from "./http/cors.js";
import { handleError } from "./http/errors.js";
import { uploadRouter } from "./routes/uploads.js";
import { profileRouter } from "./routes/profile.js";
import { notificationRouter } from "./routes/notifications.js";
import { paymentsRouter } from "./routes/payments.js";
import { pickupRouter } from "./routes/pickup.js";
import { operatorRequestsRouter, trackingRouter } from "./routes/tracking.js";
import { recyclingRouter } from "./routes/recycling.js";
import { adminRequestsRouter } from "./routes/admin-requests.js";
import { dashboardRouter } from "./routes/dashboard.js";

export const app = express();

app.use(createCorsMiddleware());
app.use("/api/uploads", uploadRouter);
app.use(express.json());
app.use("/api/ai", chatRouter);
app.use("/api/users", profileRouter);

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api/categories", categoryRouter);
app.use("/api/admin/categories", adminCategoryRouter);
app.use("/api/areas", areaRouter);
app.use("/api/admin/areas", adminAreaRouter);
app.use("/api/admin/operators", adminOperatorRouter);
app.use("/api/recycling-centers", recyclingCenterRouter);
app.use("/api/admin/recycling-centers", adminRecyclingCenterRouter);
app.use("/api/collection-requests", collectionRequestRouter);
app.use("/api/admin/requests", adminRequestsRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/requests", pickupRouter);
app.use("/api/operator", recyclingRouter);
app.use("/api/operator/requests", operatorRequestsRouter);
app.use("/api/requests/my", trackingRouter);
app.use("/api/dashboard", dashboardRouter);

app.get("/", (_request, response) => {
  response.json({ success: true, message: "ECOBIN Server is running successfully!" });
});

app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found." } });
});
app.use(handleError);

export default app;


