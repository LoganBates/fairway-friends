import { z } from "zod";

import { getCurrentMember } from "@/lib/repository";
import { updateMemberProfileFlow } from "@/lib/service";

const schema = z.object({
  displayName: z.string().min(2).max(60),
  phone: z.string().max(25).nullable().optional(),
  smsOptIn: z.boolean(),
});

export async function PATCH(request: Request) {
  const member = await getCurrentMember();

  if (!member) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json());

  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const updatedMember = await updateMemberProfileFlow({
      memberId: member.id,
      displayName: parsed.data.displayName,
      phone: parsed.data.phone ?? null,
      smsOptIn: parsed.data.smsOptIn,
    });

    return Response.json({ member: updatedMember });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to update profile." },
      { status: 400 },
    );
  }
}
