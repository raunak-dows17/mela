import type { z } from "zod";
import { registrationQuerySchema } from "@mela/shared";

export type RegistrationQuery = z.infer<typeof registrationQuerySchema>;
