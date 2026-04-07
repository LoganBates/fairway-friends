import { z } from "zod";

import { getCurrentMember } from "@/lib/repository";
import { joinWaitlistFlow } from "@/lib/service";

const schema = z.object({
  seatCount: z.number().int().min(1).max(4),
  guestNames: z.array(z.string()).max(3).optional().default([]),
});

export async function POST(
  request: Request,
  context: RouteContext<"/api/tee-times/[id]/waitlist">,
) {
  const member = await getCurrentMember();

  if (!member) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json());

  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const result = await joinWaitlistFlow(member, {
      teeTimeId: id,
      memberId: member.id,
      seatCount: parsed.data.seatCount,
      guestNames: parsed.data.guestNames,
    });

    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to join the waitlist." },
      { status: 400 },
    );
  }
}

