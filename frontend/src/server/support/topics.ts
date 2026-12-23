import { z } from "zod";
import { phoneSchema } from "../auth/validation";

/** What a reseller or supplier can ask Gloma Online about. Shared by the help form and the server. */
export const HELP_TOPICS = ["Orders and delivery", "Payments and payouts", "Products and stock", "My account", "Something else"] as const;

export const helpSchema = z.object({
  topic: z.enum(HELP_TOPICS, { message: "Choose what it is about." }),
  subject: z.string().trim().min(4, "Write a short title.").max(120, "Keep the title under 120 characters."),
  message: z.string().trim().min(15, "Tell us a little more (at least 15 characters).").max(4000, "Keep it under 4000 characters."),
  orderRef: z.string().trim().max(40).optional().default(""),
  phone: z.string().trim().max(20).regex(/^[+\d\s-]*$/, "Use digits only.").optional().default(""),
});
export type HelpRequest = z.infer<typeof helpSchema>;

/** What someone who buys can ask about. They have no account, so they leave a name and a mobile number. */
export const CUSTOMER_TOPICS = ["Orders and delivery", "Wrong or damaged item", "Returns and refunds", "Something else"] as const;
export const customerHelpSchema = z.object({
  topic: z.enum(CUSTOMER_TOPICS, { message: "Choose what it is about." }),
  message: z.string().trim().min(15, "Tell us a little more (at least 15 characters).").max(4000, "Keep it under 4000 characters."),
  orderRef: z.string().trim().max(40).optional().default(""),
  name: z.string().trim().min(2, "Enter your name.").max(100, "Enter your name."),
  phone: phoneSchema,
  email: z.union([z.literal(""), z.email("Enter a valid email address.").max(254, "That email is too long.")]).optional().default(""),
});
export type CustomerHelpRequest = z.infer<typeof customerHelpSchema>;
