import { describe, expect, it } from "vitest";
import { buildAnswersSchema } from "@mela/shared";

const fields = [
  { key: "year", type: "NUMBER" as const, isRequired: false },
  { key: "college", type: "TEXT" as const, isRequired: false },
  { key: "track", type: "SELECT" as const, isRequired: false, options: ["Design", "Engineering"] },
];

describe("buildAnswersSchema", () => {
  it("drops an empty optional number instead of storing 0", () => {
    const parsed = buildAnswersSchema(fields).parse({ year: "", college: "IIT Delhi" });
    expect(parsed).toEqual({ college: "IIT Delhi" });
  });

  it("still coerces a filled number", () => {
    const parsed = buildAnswersSchema(fields).parse({ year: "3" });
    expect(parsed.year).toBe(3);
  });

  it("rejects a required number left blank", () => {
    const schema = buildAnswersSchema([{ key: "age", type: "NUMBER" as const, isRequired: true }]);
    expect(schema.safeParse({ age: "" }).success).toBe(false);
  });

  it("treats the NaN produced by an empty number input as blank", () => {
    const parsed = buildAnswersSchema(fields).parse({ year: Number.NaN });
    expect(parsed).toEqual({});
  });
});
