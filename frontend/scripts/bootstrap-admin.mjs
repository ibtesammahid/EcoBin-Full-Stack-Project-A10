import { openAuth } from "../src/lib/auth.ts";

const { ADMIN_NAME: name, ADMIN_EMAIL, ADMIN_PHONE: phone, ADMIN_PASSWORD: password } = process.env;
const email = ADMIN_EMAIL?.trim().toLowerCase();
let runtime;
try {
  if (!name || !email || !phone || !password) throw new Error();
  runtime = await openAuth(email, "ADMIN", false);
  const users = runtime.db.collection("user");
  const existing = await users.findOne({ email });
  if (!existing) {
    const response = await runtime.auth.handler(new Request(new URL("/api/auth/sign-up/email", process.env.BETTER_AUTH_URL), {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: process.env.BETTER_AUTH_URL },
      body: JSON.stringify({ name, email, phone, password, confirmPassword: password }),
    }));
    if (!response.ok && !(await users.findOne({ email, role: "ADMIN" }))) throw new Error();
  }
  if (!(await users.findOne({ email, role: "ADMIN", isActive: true }))) throw new Error();
  console.log("The bootstrap administrator is ready.");
} catch {
  console.error("Admin setup failed. Check configuration, account details and existing account ownership.");
  process.exitCode = 1;
} finally {
  await runtime?.client.close();
}
