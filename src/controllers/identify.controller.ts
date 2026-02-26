import { Request, Response, NextFunction } from "express";
import { identifyContact } from "../services/identity.service";
import { IdentifyRequest } from "../models/contact.model";

export async function identify(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body: IdentifyRequest = req.body;

    // Validate: at least one of email / phoneNumber must be present
    if (!body.email && !body.phoneNumber) {
      res.status(400).json({
        error: "At least one of 'email' or 'phoneNumber' must be provided.",
      });
      return;
    }

    const result = await identifyContact(body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
