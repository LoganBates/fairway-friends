import { z } from "zod";

import { getCurrentMember } from "@/lib/repository";
import { updateGuestNameFlow } from "@/lib/service";

const schema = z.object({
  guestName: z.string().min(1).max(60),
});

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/seats/[seatId]">,
) {
  const member = await getCurrentMember();

  if (!member) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { seatId } = await context.params;
  const parsed = schema.safeParse(await request.json());

  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const teeTime = await updateGuestNameFlow({
      seatId,
      memberId: member.id,
      guestName: parsed.data.guestName,
    });

    return Response.json({ teeTime });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to update guest name." },
      { status: 400 },
    );
  }
}

