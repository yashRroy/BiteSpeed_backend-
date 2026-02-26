import request from "supertest";
import app from "../src/app";

/**
 * These tests assume a live DATABASE_URL is set and the Contact table exists.
 * Run `npm run migrate` before running tests.
 *
 * For CI, swap the pool with a mock or use a dedicated test DB.
 */

describe("POST /identify", () => {
  it("returns 400 when neither email nor phoneNumber is provided", async () => {
    const res = await request(app).post("/identify").send({});
    expect(res.status).toBe(400);
  });

  it("creates a new primary contact for an unknown email", async () => {
    const res = await request(app)
      .post("/identify")
      .send({ email: `test_${Date.now()}@example.com` });

    expect(res.status).toBe(200);
    expect(res.body.contact.primaryContatctId).toBeDefined();
    expect(res.body.contact.secondaryContactIds).toHaveLength(0);
  });

  it("links two contacts sharing the same phone number", async () => {
    const phone = `99${Date.now()}`;

    // First purchase
    await request(app)
      .post("/identify")
      .send({ email: "lorraine@hillvalley.edu", phoneNumber: phone });

    // Second purchase with new email, same phone
    const res = await request(app)
      .post("/identify")
      .send({ email: "mcfly@hillvalley.edu", phoneNumber: phone });

    expect(res.status).toBe(200);
    expect(res.body.contact.emails).toContain("lorraine@hillvalley.edu");
    expect(res.body.contact.emails).toContain("mcfly@hillvalley.edu");
    expect(res.body.contact.secondaryContactIds.length).toBeGreaterThan(0);
  });

  it("merges two primaries when a request links them", async () => {
    const ts = Date.now();
    const emailA = `george_${ts}@hillvalley.edu`;
    const emailB = `biff_${ts}@hillvalley.edu`;
    const phoneA = `111${ts}`;
    const phoneB = `222${ts}`;

    // Create two independent primaries
    await request(app).post("/identify").send({ email: emailA, phoneNumber: phoneA });
    await request(app).post("/identify").send({ email: emailB, phoneNumber: phoneB });

    // Link them via a request that bridges both
    const res = await request(app)
      .post("/identify")
      .send({ email: emailA, phoneNumber: phoneB });

    expect(res.status).toBe(200);
    expect(res.body.contact.emails).toContain(emailA);
    expect(res.body.contact.emails).toContain(emailB);
    expect(res.body.contact.secondaryContactIds.length).toBeGreaterThan(0);
  });
});
