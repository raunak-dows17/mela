import { Router } from "express";
import { prisma } from "../../db.js";
import { eventIdParam, getOwnedEvent } from "../../lib/event-access.js";
import { requireOrg } from "../../middleware/require-auth.js";

export const sectionsRouter = Router({ mergeParams: true });

sectionsRouter.get("/", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
  const sections = await prisma.eventSection.findMany({
    where: { eventId: event.id },
    orderBy: { position: "asc" },
  });
  res.json({ sections });
});
