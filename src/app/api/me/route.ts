import { requireIdentity } from "../../../../cursor/identity";
import { isProjectAdmin, viewerLabel } from "@/lib/access";

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return Response.json(
    {
      name: viewerLabel(identity),
      email: identity.email,
      admin: isProjectAdmin(identity),
      simulated: identity.simulated,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
