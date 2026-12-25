import { monthQuerySchema } from "@/lib/validations";
import { badRequest, requireUserId, unauthorized } from "@/lib/auth-guard";
import { getDashboard } from "@/server/dashboard";
import { materializeRecurring } from "@/server/recurring";

export async function GET(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  await materializeRecurring(userId);

  const url = new URL(request.url);
  const parsed = monthQuerySchema.safeParse({
    month: url.searchParams.get("month") ?? undefined,
  });
  if (!parsed.success) {
    return badRequest("Invalid month", parsed.error.flatten());
  }

  const data = await getDashboard(userId, parsed.data.month);
  return Response.json(data);
}
