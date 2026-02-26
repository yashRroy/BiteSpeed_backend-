import { Contact, IdentifyRequest, IdentifyResponse } from "../models/contact.model";
import {
  findContactsByEmailOrPhone,
  fetchCluster,
  createContact,
  demoteToPrimary,
  rebaseSecondaries,
} from "../models/contact.repository";

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Resolve the true primary of a contact (follow linkedId if secondary) */
function resolvePrimaryId(contact: Contact, all: Contact[]): number {
  return contact.linkPrecedence === "primary"
    ? contact.id
    : (contact.linkedId as number);
}

/** Build the API response shape from a cluster of contacts */
function buildResponse(cluster: Contact[]): IdentifyResponse {
  const primary = cluster.find((c) => c.linkPrecedence === "primary")!;
  const secondaries = cluster.filter((c) => c.linkPrecedence === "secondary");

  const emails = [
    primary.email,
    ...secondaries.map((c) => c.email).filter((e) => e && e !== primary.email),
  ].filter(Boolean) as string[];

  const phoneNumbers = [
    primary.phoneNumber,
    ...secondaries
      .map((c) => c.phoneNumber)
      .filter((p) => p && p !== primary.phoneNumber),
  ].filter(Boolean) as string[];

  return {
    contact: {
      primaryContatctId: primary.id,
      emails: [...new Set(emails)],
      phoneNumbers: [...new Set(phoneNumbers)],
      secondaryContactIds: secondaries.map((c) => c.id),
    },
  };
}

// ─── Core Service ─────────────────────────────────────────────────────────────

export async function identifyContact(
  body: IdentifyRequest
): Promise<IdentifyResponse> {
  const { email, phoneNumber } = body;

  // 1. Find all contacts that share the incoming email or phone
  const matched = await findContactsByEmailOrPhone(email, phoneNumber);

  // ── Case A: No existing contacts → create brand-new primary ──────────────
  if (matched.length === 0) {
    const newContact = await createContact(email, phoneNumber, null, "primary");
    return buildResponse([newContact]);
  }

  // 2. Collect all unique primary ids from the matched contacts
  const primaryIds = new Set<number>();
  for (const c of matched) {
    primaryIds.add(resolvePrimaryId(c, matched));
  }

  // 3. Fetch the full clusters for every primary id we found
  const clusterMap = new Map<number, Contact[]>();
  for (const pid of primaryIds) {
    const cluster = await fetchCluster(pid);
    clusterMap.set(pid, cluster);
  }

  // 4. Determine the oldest primary (winner)
  const primaries = [...primaryIds]
    .map((pid) => clusterMap.get(pid)!.find((c) => c.id === pid)!)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

  const winnerPrimary = primaries[0];

  // ── Case B: Multiple primaries → merge losers under winner ────────────────
  if (primaries.length > 1) {
    for (const loser of primaries.slice(1)) {
      // Rebase loser's secondaries first, then demote loser itself
      await rebaseSecondaries(loser.id, winnerPrimary.id);
      await demoteToPrimary(loser.id, winnerPrimary.id);
    }
  }

  // 5. Reload the now-merged cluster
  const finalCluster = await fetchCluster(winnerPrimary.id);

  // ── Case C: Incoming data is genuinely new → create secondary ─────────────
  const allEmails = new Set(finalCluster.map((c) => c.email).filter(Boolean));
  const allPhones = new Set(
    finalCluster.map((c) => c.phoneNumber).filter(Boolean)
  );

  const hasNewEmail = email && !allEmails.has(email);
  const hasNewPhone = phoneNumber && !allPhones.has(phoneNumber);

  if (hasNewEmail || hasNewPhone) {
    await createContact(email, phoneNumber, winnerPrimary.id, "secondary");
    const refreshedCluster = await fetchCluster(winnerPrimary.id);
    return buildResponse(refreshedCluster);
  }

  return buildResponse(finalCluster);
}
