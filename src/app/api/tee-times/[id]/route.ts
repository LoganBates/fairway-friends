import { getTeeTime } from "@/lib/repository";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/tee-times/[id]">,
) {
  const { id } = await context.params;
  const teeTime = await getTeeTime(id);

  if (!teeTime) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json({ teeTime });
}

