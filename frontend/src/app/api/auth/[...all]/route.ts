import { connection } from "next/server";
import { getAuth } from "@/lib/auth";

async function handle(request: Request) {
  await connection();
  try {
    const { auth } = await getAuth();
    return await auth.handler(request);
  } catch {
    return Response.json({ message: "Account service unavailable. Try again later." }, { status: 503 });
  }
}

export { handle as GET, handle as POST };
