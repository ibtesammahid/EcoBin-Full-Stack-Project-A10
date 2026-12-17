import { app } from "./app.js";
import { connectDatabase } from "./db.js";

async function start() {
  const port = Number(process.env.PORT ?? 5000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error("Set PORT to a valid TCP port.");
    process.exitCode = 1;
    return;
  }
  const { client } = await connectDatabase();
  const server = app.listen(port, () => {
    const address = server.address();
    if (address && typeof address !== "string") console.log(`ECOBIN API listening on port ${address.port}`);
  });
  server.once("error", async () => {
    console.error("HTTP listener failed. Check PORT and whether it is available.");
    process.exitCode = 1;
    await client.close();
  });
  const shutdown = () => {
    server.close(() => { void client.close(); });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch(() => {
  console.error("Database startup failed. Check MONGODB_URI, database names, connectivity and index permissions.");
  process.exitCode = 1;
});
