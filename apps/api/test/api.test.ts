import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app";

const app = createApp();
const prisma = new PrismaClient();
const suffix = Date.now();
const email = `owner-${suffix}@example.com`;
const otherEmail = `other-${suffix}@example.com`;

const owner = request.agent(app);
const other = request.agent(app);

type Agent = ReturnType<typeof request.agent>;

const signup = (agent: Agent, address: string, name: string) =>
  agent.post("/api/auth/signup").send({
    orgName: name,
    email: address,
    phone: "9810012345",
    password: "Password@123",
    description: "",
  });

let eventId = "";
let eventSlug = "";
let ticketId = "";

describe("auth and organization isolation", () => {
  it("signs an organization up and never returns the password hash", async () => {
    const response = await signup(owner, email, `Owner ${suffix}`);

    expect(response.status).toBe(201);
    expect(response.body.organization.email).toBe(email);
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");

    const me = await owner.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.organization.email).toBe(email);
    // Private JSON should never be reused from a shared browser cache.
    expect(me.headers["cache-control"]).toBe("no-store");
  });

  it("rejects a wrong password with the same message as an unknown email", async () => {
    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "definitely-wrong" });
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: `nobody-${suffix}@example.com`, password: "definitely-wrong" });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it("blocks another organization from reading the event", async () => {
    await owner.post("/api/events").send({
      name: `Test Event ${suffix}`,
      category: "Technology",
      description: "A test event created by the integration suite for the event platform.",
      startsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      endsAt: new Date(Date.now() + 7 * 86400000 + 7200000).toISOString(),
      mode: "OFFLINE",
      venue: "Test Hall",
      organizerName: `Owner ${suffix}`,
      contactEmail: email,
      contactPhone: "9810012345",
      bannerUrl: "",
    }).expect(201).then((response) => {
      eventId = response.body.event.id;
      eventSlug = response.body.event.slug;
    });

    await signup(other, otherEmail, `Other ${suffix}`).expect(201);

    const foreignRead = await other.get(`/api/events/${eventId}`);
    expect(foreignRead.status).toBe(404);

    const foreignUpdate = await other.patch(`/api/events/${eventId}`).send({ name: "Hijacked" });
    expect(foreignUpdate.status).toBe(404);
  });
});

describe("publish and registration", () => {
  it("prepares the page, form and a single seat", async () => {
    await owner
      .put(`/api/events/${eventId}/sections`)
      .send({
        sections: [
          {
            type: "ABOUT",
            isVisible: true,
            content: { body: "This is the integration test description." },
          },
        ],
      })
      .expect(200);

    await owner
      .put(`/api/events/${eventId}/form-fields`)
      .send({
        fields: [
          { key: "college", label: "College", type: "TEXT", isRequired: true },
          {
            key: "track",
            label: "Track",
            type: "SELECT",
            isRequired: true,
            options: ["AI", "Climate"],
          },
        ],
      })
      .expect(200);

    const tickets = await owner.get(`/api/events/${eventId}/tickets`);
    ticketId = tickets.body.tickets[0].id;

    await owner
      .patch(`/api/events/${eventId}/tickets/${ticketId}`)
      .send({ name: "Solo", description: "One seat", capacity: 1 })
      .expect(200);

    await owner.post(`/api/events/${eventId}/publish`).expect(200);

    const publicEvent = await request(app).get(`/api/public/events/${eventSlug}`);
    expect(publicEvent.status).toBe(200);
    expect(publicEvent.body.state).toBe("OPEN");
    expect(publicEvent.body.formFields).toHaveLength(2);
  });

  it("validates a choice field against the configured options", async () => {
    const response = await request(app)
      .post(`/api/public/events/${eventSlug}/register`)
      .send({
        ticketCategoryId: ticketId,
        name: "Invalid Track",
        email: `bad-${suffix}@example.com`,
        phone: "9810012345",
        answers: { college: "IIT Delhi", track: "Astrology" },
      });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.track).toBeTruthy();
  });

  it("registers a participant and rejects a duplicate email", async () => {
    const payload = {
      ticketCategoryId: ticketId,
      name: "Asha Verma",
      email: `asha-${suffix}@example.com`,
      phone: "9810012345",
      answers: { college: "IIT Delhi", track: "AI" },
    };

    const created = await request(app)
      .post(`/api/public/events/${eventSlug}/register`)
      .send(payload);
    expect(created.status).toBe(201);
    expect(created.body.code).toHaveLength(10);

    const duplicate = await request(app)
      .post(`/api/public/events/${eventSlug}/register`)
      .send({ ...payload, name: "Asha Again" });
    expect(duplicate.status).toBe(409);
  });

  it("never oversells the last seat when two people submit together", async () => {
    // One seat is already taken by the test above, so a second seat gives the racers one slot.
    await owner
      .patch(`/api/events/${eventId}/tickets/${ticketId}`)
      .send({ name: "Solo", description: "Two seats for the race", capacity: 2 })
      .expect(200);

    const racePayload = (name: string) => ({
      ticketCategoryId: ticketId,
      name,
      email: `${name.toLowerCase().replace(/\s/g, "")}-${suffix}@example.com`,
      phone: "9810012345",
      answers: { college: "IIT Delhi", track: "Climate" },
    });

    const [first, second] = await Promise.all([
      request(app).post(`/api/public/events/${eventSlug}/register`).send(racePayload("Racer One")),
      request(app).post(`/api/public/events/${eventSlug}/register`).send(racePayload("Racer Two")),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it("finds participants and exports the custom answers as CSV", async () => {
    const list = await owner.get(
      `/api/events/${eventId}/registrations?q=asha&page=1`,
    );
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.registrations[0].answers.college).toBe("IIT Delhi");

    const csv = await owner.get(`/api/events/${eventId}/registrations/export`);
    expect(csv.status).toBe(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.text).toContain("Registration ID,Name,Email");
    expect(csv.text).toContain("College");
    expect(csv.text).toContain("IIT Delhi");
  });

  it("hides the page after unpublishing", async () => {
    await owner.post(`/api/events/${eventId}/unpublish`).expect(200);
    const response = await request(app).get(`/api/public/events/${eventSlug}`);
    expect(response.status).toBe(404);
  });
});

describe("event limits and cancellation", () => {
  it("rejects a date change that would put the end before the start", async () => {
    await owner.patch(`/api/events/${eventId}`).send({ startsAt: "2030-01-01T10:00:00.000Z" }).expect(400);
  });

  it("refuses to set a limit below the people already registered", async () => {
    const list = await owner.get(`/api/events/${eventId}/registrations`);
    const confirmed = list.body.total as number;
    expect(confirmed).toBeGreaterThan(0);

    const response = await owner
      .patch(`/api/events/${eventId}/limits`)
      .send({ maxRegistrations: confirmed - 1 });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain(String(confirmed));
  });

  it("refuses to lower a ticket capacity below the people holding it", async () => {
    const tickets = await owner.get(`/api/events/${eventId}/tickets`);
    const sold = tickets.body.tickets.find((ticket: { registered: number }) => ticket.registered > 0);
    expect(sold).toBeTruthy();

    const response = await owner
      .patch(`/api/events/${eventId}/tickets/${sold.id}`)
      .send({ name: sold.name, description: sold.description ?? "", capacity: sold.registered - 1 });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain("cannot go lower");
  });

  it("answers broken JSON with 400 instead of 500", async () => {
    const response = await owner
      .post("/api/events")
      .set("content-type", "application/json")
      .send('{"name": ');
    expect(response.status).toBe(400);
  });

  it("serves the ticket QR as a png", async () => {
    const list = await owner.get(`/api/events/${eventId}/registrations`);
    const code = list.body.registrations[0].code as string;

    const response = await request(app).get(`/api/public/registrations/${code}/qr`);
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("image/png");
    // Confirmation emails load the QR from the mail client's origin.
    expect(response.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(Number(response.headers["content-length"])).toBeGreaterThan(500);
  });

  it("deletes an image only for the organisation that uploaded it", async () => {
    // 1x1 transparent PNG.
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );

    const upload = await owner
      .post("/api/uploads")
      .attach("file", png, { filename: "pixel.png", contentType: "image/png" });
    expect(upload.status).toBe(201);

    const url = upload.body.url as string;
    const pathname = new URL(url).pathname;

    const foreignDelete = await other.delete("/api/uploads").send({ url });
    expect(foreignDelete.status).toBe(200);
    await request(app).get(pathname).expect(200);

    await owner.delete("/api/uploads").send({ url }).expect(200);
    await request(app).get(pathname).expect(404);
  });

  it("removes the previous image after a banner is replaced", async () => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );

    const upload = (name: string) =>
      owner
        .post("/api/uploads")
        .attach("file", png, { filename: name, contentType: "image/png" });

    const first = await upload("first.png");
    const second = await upload("second.png");
    const firstPath = new URL(first.body.url as string).pathname;

    await owner.patch(`/api/events/${eventId}`).send({ bannerUrl: first.body.url }).expect(200);
    await request(app).get(firstPath).expect(200);

    await owner.patch(`/api/events/${eventId}`).send({ bannerUrl: second.body.url }).expect(200);

    // Cleanup is intentionally fire-and-forget, so give it a moment.
    let gone = false;
    for (let attempt = 0; attempt < 20 && !gone; attempt += 1) {
      gone = (await request(app).get(firstPath)).status === 404;
      if (!gone) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(gone).toBe(true);
  });

  it("cancels an event, takes it offline and blocks publishing and edits", async () => {
    const cancelled = await owner.post(`/api/events/${eventId}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.event.status).toBe("CANCELLED");

    const publicPage = await request(app).get(`/api/public/events/${eventSlug}`);
    expect(publicPage.status).toBe(404);

    await owner.post(`/api/events/${eventId}/publish`).expect(400);
    await owner.patch(`/api/events/${eventId}`).send({ name: "Renamed anyway" }).expect(400);

    // Cancelling twice is harmless, so a double click in the dashboard is safe.
    await owner.post(`/api/events/${eventId}/cancel`).expect(200);
  });
});

afterAll(async () => {
  await prisma.organization.deleteMany({ where: { email: { in: [email, otherEmail] } } });
  await prisma.$disconnect();
});
