import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { passwordSchema } from "@/lib/settings-schemas";

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = passwordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid password details", parsed.error.flatten());
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    return badRequest("Current password is incorrect");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(parsed.data.nextPassword, 12) },
  });

  return Response.json({ ok: true });
}
