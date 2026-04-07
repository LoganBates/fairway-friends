import { z } from "zod";

import { getCurrentMember } from "@/lib/repository";
import { cancelSeatsFlow } from "@/lib/service";

const schema = z.object({
  seatIds: z.array(z.string()).min(1),
});

export async function POST(
  request: Request,
  context: RouteContext<"/api/tee-times/[id]/cancel">,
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
    const result = await cancelSeatsFlow(member, {
      teeTimeId: id,
      memberId: member.id,
      seatIds: parsed.data.seatIds,
    });

    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to cancel seats." },
      { status: 400 },
    );
  }
}

