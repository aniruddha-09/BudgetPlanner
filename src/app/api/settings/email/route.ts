import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { emailSchema } from "@/lib/settings-schemas";

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = emailSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid email details", parsed.error.flatten());
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();
  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) return badRequest("Password is incorrect");

  const taken = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (taken && taken.id !== userId) {
    return Response.json({ error: "An account with this email already exists" }, { status: 409 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { email: parsed.data.email },
  });

  return Response.json({ email: parsed.data.email });
}
