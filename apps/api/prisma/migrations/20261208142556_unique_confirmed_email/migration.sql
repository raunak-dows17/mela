-- One confirmed registration per email per event, case-insensitive.
CREATE UNIQUE INDEX "registrations_event_email_unique"
ON "Registration" ("eventId", lower("email"))
WHERE "status" = 'CONFIRMED';
