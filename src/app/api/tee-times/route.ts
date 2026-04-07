import { z } from "zod";

import { getCurrentMember, listTeeTimes } from "@/lib/repository";
import { createTeeTimeFlow } from "@/lib/service";

const createSchema = z.object({
  courseName: z.string().min(2).max(80),
  startAt: z.string().min(1),
  notes: z.string().max(300).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const teeTimes = await listTeeTimes({
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });

  return Response.json({ teeTimes });
}

export async function POST(request: Request) {
  const member = await getCurrentMember();

  if (!member) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json());

  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const teeTime = await createTeeTimeFlow(member, parsed.data);
    return Response.json({ teeTime }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to create tee time." },
      { status: 400 },
    );
  }
}

