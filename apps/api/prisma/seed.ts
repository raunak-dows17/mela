import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { defaultSections } from "@mela/shared";

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number, hour = 9) => {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const registrationCode = () =>
  Array.from({ length: 10 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");

const firstNames = [
  "Aarav", "Vivaan", "Aditya", "Ananya", "Diya", "Ishaan", "Kabir", "Meera",
  "Neha", "Rohan", "Sneha", "Tanya", "Utkarsh", "Varun", "Yash", "Zoya",
  "Arjun", "Bhavya", "Chirag", "Devika", "Eshan", "Farhan", "Gauri", "Harsh",
  "Ira", "Jatin", "Kritika", "Lakshay", "Manav", "Nidhi", "Om", "Pooja",
  "Rahul", "Sakshi", "Tanmay", "Uday", "Vidhi", "Yamini", "Aman", "Bhoomi",
];

const lastNames = [
  "Sharma", "Verma", "Patel", "Reddy", "Nair", "Iyer", "Gupta", "Singh",
  "Mehta", "Joshi", "Kulkarni", "Das", "Bose", "Chopra", "Malhotra", "Rao",
  "Sethi", "Bansal", "Kaur", "Yadav",
];

const colleges = [
  "IIT Delhi", "DTU", "NSUT", "BITS Pilani", "NIT Trichy", "VIT Vellore",
  "SRM University", "IIIT Hyderabad", "Amity University", "Christ University",
];

const years = ["1st Year", "2nd Year", "3rd Year", "4th Year", "Postgraduate", "Other"];

const pick = <T>(items: readonly T[]) => items[randomInt(items.length)];

const techfestSections = [
  { type: "ABOUT" as const, content: { body: "TechFest 2027 is three days of talks, workshops and late-night demos across AI, climate tech and developer tooling. Built by students, open to everyone.\n\nExpect 40+ speakers, hands-on labs and a hardware alley where teams ship something real before the weekend ends." } },
  { type: "HIGHLIGHTS" as const, content: { items: ["40+ speakers across 6 tracks", "Hands-on AI and robotics labs", "24-hour build night with mentors", "Startup alley with 30 teams"] } },
  { type: "SCHEDULE" as const, content: { items: [
    { time: "09:00", title: "Registration and opening keynote", speaker: "Dr. Nandita Rao", description: "Doors open at 8:30. Keynote starts sharp at 9." },
    { time: "11:00", title: "Building agents that actually ship", speaker: "Aditya Menon", description: "A practical walkthrough of evals, guardrails and cost control." },
    { time: "14:00", title: "Hardware alley showcase", speaker: "", description: "Twenty student teams demo their builds." },
    { time: "18:00", title: "Build night kickoff", speaker: "", description: "Teams of four, one night, one working demo." },
  ] } },
  { type: "SPEAKERS" as const, content: { items: [
    { name: "Dr. Nandita Rao", role: "Head of Research, Sama Labs", bio: "Works on low-resource language models and open datasets.", imageUrl: "" },
    { name: "Aditya Menon", role: "Staff Engineer, Quilt", bio: "Builds developer platforms and spends too much time on CI.", imageUrl: "" },
    { name: "Sara Iqbal", role: "Founder, Loop Studio", bio: "Designs tools for hardware teams.", imageUrl: "" },
  ] } },
  { type: "SPONSORS" as const, content: { items: [
    { name: "Sama Labs", url: "https://example.com", logoUrl: "" },
    { name: "Quilt", url: "https://example.com", logoUrl: "" },
    { name: "Loop Studio", url: "https://example.com", logoUrl: "" },
  ] } },
  { type: "VENUE" as const, content: { name: "Bharat Mandapam", address: "Pragati Maidan, New Delhi 110001", mapUrl: "https://maps.google.com/?q=Bharat+Mandapam", notes: "Metro: Supreme Court station, 8 minute walk. Parking is limited, please carpool." } },
  { type: "FAQS" as const, content: { items: [
    { question: "Is there a registration fee?", answer: "No. Every ticket is free, but seats are limited per category." },
    { question: "Can I attend only one day?", answer: "Yes, your pass works for all three days but you can come and go as you like." },
    { question: "Do you provide food?", answer: "Lunch and snacks are included for all registered participants." },
  ] } },
  { type: "CONTACT" as const, content: { email: "hello@techfest.example", phone: "+91 98100 11223", note: "For sponsor queries, write to partnerships@techfest.example." } },
];

const workshopSections = [
  { type: "ABOUT" as const, content: { body: "A focused, hands-on workshop on building and maintaining a design system that survives real product pressure. We will cover tokens, component APIs and the boring governance work nobody talks about." } },
  { type: "HIGHLIGHTS" as const, content: { items: ["Live component audit", "Token pipeline from Figma to code", "Take-home checklist"] } },
  { type: "SCHEDULE" as const, content: { items: [
    { time: "10:00", title: "Why most design systems stall", speaker: "Sara Iqbal", description: "" },
    { time: "12:00", title: "Live audit of a messy component library", speaker: "Sara Iqbal", description: "" },
    { time: "15:00", title: "Q&A and take-home plan", speaker: "", description: "" },
  ] } },
  { type: "SPEAKERS" as const, content: { items: [{ name: "Sara Iqbal", role: "Founder, Loop Studio", bio: "Fifteen years of product design across hardware and fintech.", imageUrl: "" }] } },
  { type: "VENUE" as const, content: { name: "Online", address: "Zoom link shared after registration", mapUrl: "", notes: "Recording is shared with registered participants only." } },
  { type: "FAQS" as const, content: { items: [{ question: "Do I need design experience?", answer: "Basic familiarity with components helps, but the workshop starts from fundamentals." }] } },
  { type: "CONTACT" as const, content: { email: "workshops@loop.example", phone: "+91 98100 44556", note: "" } },
];

const hackathonSections = [
  { type: "ABOUT" as const, content: { body: "A 36-hour winter hackathon for students building climate and civic tools. Mentors from product and engineering teams are available through the night." } },
  { type: "HIGHLIGHTS" as const, content: { items: ["36 hours, teams of 2-4", "Mentor office hours every 6 hours", "Top three teams get incubation support"] } },
  { type: "SCHEDULE" as const, content: { items: [{ time: "10:00", title: "Problem statements released", speaker: "", description: "" }, { time: "12:00", title: "Hacking begins", speaker: "", description: "" }, { time: "22:00", title: "Demo night", speaker: "", description: "" }] } },
  { type: "FAQS" as const, content: { items: [{ question: "Can I join alone?", answer: "Yes, we help solo participants form teams on day one." }] } },
  { type: "CONTACT" as const, content: { email: "hack@campus.example", phone: "+91 98100 77889", note: "" } },
];

const commonFields = [
  { key: "college", label: "College / University", type: "TEXT" as const, isRequired: true, placeholder: "IIT Delhi", position: 0 },
  { key: "course", label: "Course / Branch", type: "TEXT" as const, isRequired: false, placeholder: "Computer Science", position: 1 },
  { key: "year", label: "Year of study", type: "SELECT" as const, isRequired: true, options: years, position: 2 },
  { key: "github", label: "GitHub profile", type: "TEXT" as const, isRequired: false, placeholder: "https://github.com/you", position: 3 },
];

async function createEvent(input: {
  slug: string;
  name: string;
  description: string;
  category: string;
  startsAt: Date;
  endsAt: Date;
  mode: "ONLINE" | "OFFLINE";
  venue: string | null;
  onlineUrl: string | null;
  status: "DRAFT" | "PUBLISHED";
  bannerUrl: string;
  maxRegistrations: number;
  regOpensAt: Date;
  regClosesAt: Date;
  template: "EDITORIAL" | "POSTER";
  accentColor: string;
  fontFamily: string;
  sections: { type: string; content: Prisma.InputJsonValue }[];
  fields?: typeof commonFields;
  tickets: { name: string; description: string; capacity: number }[];
  registrations: number;
  registeredBefore: Date;
}) {
  const event = await prisma.event.create({
    data: {
      organizationId: orgId,
      slug: input.slug,
      name: input.name,
      description: input.description,
      category: input.category,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      mode: input.mode,
      venue: input.venue,
      onlineUrl: input.onlineUrl,
      organizerName: "Lumen Events Collective",
      contactEmail: "team@lumen.example",
      contactPhone: "+91 98100 10101",
      bannerUrl: input.bannerUrl,
      status: input.status,
      publishedAt: input.status === "PUBLISHED" ? new Date() : null,
      regOpensAt: input.regOpensAt,
      regClosesAt: input.regClosesAt,
      maxRegistrations: input.maxRegistrations,
      template: input.template,
      accentColor: input.accentColor,
      fontFamily: input.fontFamily,
    },
  });

  const defaults = defaultSections();
  const byType = new Map(input.sections.map((s) => [s.type, s.content]));
  await prisma.eventSection.createMany({
    data: defaults.map((section, position) => ({
      eventId: event.id,
      type: section.type,
      position,
      isVisible: true,
      content: (byType.get(section.type) ?? section.content) as Prisma.InputJsonValue,
    })),
  });

  await prisma.formField.createMany({
    data: (input.fields ?? commonFields).map((field) => ({
      eventId: event.id,
      key: field.key,
      label: field.label,
      type: field.type,
      isRequired: field.isRequired,
      placeholder: "placeholder" in field ? field.placeholder : null,
      options: "options" in field ? (field.options as Prisma.InputJsonValue) : undefined,
      position: field.position,
    })),
  });

  const categories = [];
  for (const [position, ticket] of input.tickets.entries()) {
    categories.push(
      await prisma.ticketCategory.create({
        data: {
          eventId: event.id,
          name: ticket.name,
          description: ticket.description,
          capacity: ticket.capacity,
          position,
        },
      }),
    );
  }

  const seen = new Set<string>();
  const rows: Prisma.RegistrationCreateManyInput[] = [];
  for (let i = 0; i < input.registrations; i++) {
    const first = pick(firstNames);
    const last = pick(lastNames);
    let email = `${first}.${last}${i}@example.com`.toLowerCase();
    while (seen.has(email)) {
      email = `${first}.${last}${i}${randomInt(99)}@example.com`.toLowerCase();
    }
    seen.add(email);

    const category = input.tickets.length > 1
      ? i % 10 === 0
        ? categories[2] ?? categories[0]
        : i % 4 === 0
          ? categories[1]
          : categories[0]
      : categories[0];

    const daysBack = randomInt(1, 25);
    const createdAt = new Date(
      Math.min(input.registeredBefore.getTime() - daysBack * DAY + randomInt(DAY), Date.now()),
    );

    rows.push({
      eventId: event.id,
      ticketCategoryId: category.id,
      code: registrationCode(),
      name: `${first} ${last}`,
      email,
      phone: `9${randomInt(100000000, 999999999)}`,
      answers: {
        college: pick(colleges),
        course: pick(["Computer Science", "Information Technology", "Electronics", "Design", "Mechanical"]),
        year: pick(years),
        github: i % 3 === 0 ? `https://github.com/${first.toLowerCase()}${i}` : "",
      },
      createdAt,
    });
  }

  await prisma.registration.createMany({ data: rows });
  console.log(`  ${input.name} (${input.slug}) - ${rows.length} registrations`);
  return event;
}

let orgId = "";

async function main() {
  const demoEmail = "demo@mela.test";
  await prisma.organization.deleteMany({ where: { email: demoEmail } });

  const org = await prisma.organization.create({
    data: {
      name: "Lumen Events Collective",
      email: demoEmail,
      phone: "+91 98100 10101",
      passwordHash: await bcrypt.hash("Demo@1234", 12),
      description:
        "A student-run events collective hosting technology, design and climate events across Delhi NCR.",
      logoUrl: null,
    },
  });
  orgId = org.id;

  console.log("Seeding Lumen Events Collective");

  await createEvent({
    slug: "techfest-2027",
    name: "TechFest 2027",
    description:
      "Three days of talks, workshops and late-night demos across AI, climate tech and developer tooling.",
    category: "Technology",
    startsAt: daysFromNow(45, 9),
    endsAt: daysFromNow(45, 18),
    mode: "OFFLINE",
    venue: "Bharat Mandapam, Pragati Maidan, New Delhi",
    onlineUrl: null,
    status: "PUBLISHED",
    bannerUrl:
      "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1800&q=80",
    maxRegistrations: 400,
    regOpensAt: daysFromNow(-20),
    regClosesAt: daysFromNow(43),
    template: "POSTER",
    accentColor: "#E4572E",
    fontFamily: "sans",
    sections: techfestSections,
    tickets: [
      { name: "General", description: "Access to all talks and the expo floor.", capacity: 250 },
      { name: "Student Pass", description: "Discounted student entry with valid ID.", capacity: 120 },
      { name: "VIP", description: "Front-row seating, speaker dinner and swag.", capacity: 30 },
    ],
    registrations: 150,
    registeredBefore: new Date(),
  });

  await createEvent({
    slug: "design-systems-workshop",
    name: "Design Systems Workshop",
    description:
      "A hands-on workshop on building a design system that survives real product pressure.",
    category: "Design",
    startsAt: daysFromNow(12, 10),
    endsAt: daysFromNow(12, 16),
    mode: "ONLINE",
    venue: null,
    onlineUrl: "https://zoom.us/j/example",
    status: "PUBLISHED",
    bannerUrl:
      "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1800&q=80",
    maxRegistrations: 120,
    regOpensAt: daysFromNow(-10),
    regClosesAt: daysFromNow(10),
    template: "EDITORIAL",
    accentColor: "#2F6F4E",
    fontFamily: "serif",
    sections: workshopSections,
    tickets: [
      { name: "General", description: "Live workshop seat.", capacity: 100 },
      { name: "Team Lead", description: "Seat plus a follow-up review call.", capacity: 20 },
    ],
    registrations: 22,
    registeredBefore: new Date(),
  });

  await createEvent({
    slug: "winter-hackathon-2026",
    name: "Winter Hackathon 2026",
    description:
      "A 36-hour winter hackathon for students building climate and civic tools with mentor support.",
    category: "Hackathon",
    startsAt: daysFromNow(-18, 10),
    endsAt: daysFromNow(-16, 22),
    mode: "OFFLINE",
    venue: "Campus Innovation Centre, New Delhi",
    onlineUrl: null,
    status: "PUBLISHED",
    bannerUrl:
      "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1800&q=80",
    maxRegistrations: 200,
    regOpensAt: daysFromNow(-40),
    regClosesAt: daysFromNow(-20),
    template: "POSTER",
    accentColor: "#1F3A5F",
    fontFamily: "sans",
    sections: hackathonSections,
    tickets: [
      { name: "General", description: "Hacker pass for all 36 hours.", capacity: 150 },
      { name: "Mentor Pass", description: "Mentor access and judging duties.", capacity: 50 },
    ],
    registrations: 80,
    registeredBefore: daysFromNow(-20),
  });

  const counts = await prisma.registration.count();
  console.log(`Done. ${counts} registrations across 3 events.`);
  console.log("Login with demo@mela.test / Demo@1234");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
