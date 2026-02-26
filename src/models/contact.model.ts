export type LinkPrecedence = "primary" | "secondary";

export interface Contact {
  id: number;
  phoneNumber: string | null;
  email: string | null;
  linkedId: number | null;
  linkPrecedence: LinkPrecedence;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

// Shape of the /identify request body
export interface IdentifyRequest {
  email?: string | null;
  phoneNumber?: string | null;
}

// Shape of the /identify response
export interface IdentifyResponse {
  contact: {
    primaryContatctId: number;   // intentional typo matches spec
    emails: string[];
    phoneNumbers: string[];
    secondaryContactIds: number[];
  };
}
