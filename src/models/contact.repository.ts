import pool from "../db/pool";
import { Contact, LinkPrecedence } from "../models/contact.model";

// ─── Finders ────────────────────────────────────────────────────────────────

/** Find all non-deleted contacts matching email OR phoneNumber */
export async function findContactsByEmailOrPhone(
  email: string | null | undefined,
  phoneNumber: string | null | undefined
): Promise<Contact[]> {
  const conditions: string[] = [];
  const values: (string | null)[] = [];

  if (email) {
    values.push(email);
    conditions.push(`email = $${values.length}`);
  }
  if (phoneNumber) {
    values.push(phoneNumber);
    conditions.push(`"phoneNumber" = $${values.length}`);
  }
  if (conditions.length === 0) return [];

  const query = `
    SELECT * FROM "Contact"
    WHERE (${conditions.join(" OR ")})
      AND "deletedAt" IS NULL
    ORDER BY "createdAt" ASC
  `;
  const { rows } = await pool.query<Contact>(query, values);
  return rows;
}

/** Fetch the primary contact and all its secondaries by primary id */
export async function fetchCluster(primaryId: number): Promise<Contact[]> {
  const query = `
    SELECT * FROM "Contact"
    WHERE (id = $1 OR "linkedId" = $1)
      AND "deletedAt" IS NULL
    ORDER BY "createdAt" ASC
  `;
  const { rows } = await pool.query<Contact>(query, [primaryId]);
  return rows;
}

// ─── Mutations ───────────────────────────────────────────────────────────────

/** Insert a new Contact row and return it */
export async function createContact(
  email: string | null | undefined,
  phoneNumber: string | null | undefined,
  linkedId: number | null,
  linkPrecedence: LinkPrecedence
): Promise<Contact> {
  const query = `
    INSERT INTO "Contact" (email, "phoneNumber", "linkedId", "linkPrecedence")
    VALUES ($1, $2, $3, $4)
    RETURNING *
  `;
  const { rows } = await pool.query<Contact>(query, [
    email ?? null,
    phoneNumber ?? null,
    linkedId,
    linkPrecedence,
  ]);
  return rows[0];
}

/** Turn a primary contact into a secondary, linking it to newPrimaryId */
export async function demoteToPrimary(
  contactId: number,
  newPrimaryId: number
): Promise<void> {
  await pool.query(
    `UPDATE "Contact"
     SET "linkedId" = $1, "linkPrecedence" = 'secondary', "updatedAt" = NOW()
     WHERE id = $2`,
    [newPrimaryId, contactId]
  );
}

/**
 * Re-link all secondaries that were pointing to oldPrimaryId
 * so they now point to newPrimaryId.
 */
export async function rebaseSecondaries(
  oldPrimaryId: number,
  newPrimaryId: number
): Promise<void> {
  await pool.query(
    `UPDATE "Contact"
     SET "linkedId" = $1, "updatedAt" = NOW()
     WHERE "linkedId" = $2 AND "deletedAt" IS NULL`,
    [newPrimaryId, oldPrimaryId]
  );
}
