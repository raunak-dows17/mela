import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../../db.js";
import { badRequest } from "../../lib/errors.js";
import { eventIdParam, getOwnedEvent } from "../../lib/event-access.js";
import { requireOrg, validate } from "../../middleware/require-auth.js";
import { formFieldsPayloadSchema, type FieldType } from "@mela/shared";

export const formFieldsRouter = Router({ mergeParams: true });

const RESERVED_KEYS = new Set(["name", "email", "phone", "ticketcategoryid"]);
const OPTION_TYPES: FieldType[] = ["SELECT", "RADIO", "CHECKBOX"];

formFieldsRouter.get("/", async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
  const fields = await prisma.formField.findMany({
    where: { eventId: event.id },
    orderBy: { position: "asc" },
  });
  res.json({ fields });
});

formFieldsRouter.put("/", validate({ body: formFieldsPayloadSchema }), async (req, res) => {
  const event = await getOwnedEvent(requireOrg(req).id, eventIdParam(req));
  const { fields } = req.body as {
    fields: {
      key: string;
      label: string;
      type: FieldType;
      isRequired: boolean;
      placeholder?: string;
      options?: string[];
    }[];
  };

  const reserved = fields.find((field) => RESERVED_KEYS.has(field.key.toLowerCase()));
  if (reserved) {
    throw badRequest(`"${reserved.key}" is reserved for a built-in field`);
  }

  const rows = fields.map((field, position) => ({
    eventId: event.id,
    key: field.key,
    label: field.label,
    type: field.type,
    isRequired: field.isRequired,
    placeholder: field.placeholder || null,
    position,
    options: OPTION_TYPES.includes(field.type)
      ? (field.options as Prisma.InputJsonValue)
      : Prisma.JsonNull,
  }));

  await prisma.$transaction([
    prisma.formField.deleteMany({ where: { eventId: event.id } }),
    prisma.formField.createMany({ data: rows }),
  ]);

  const saved = await prisma.formField.findMany({
    where: { eventId: event.id },
    orderBy: { position: "asc" },
  });

  res.json({ fields: saved });
});
