/**
 * Shared data model for SlideBanai (used by both client and server).
 *
 * Rebuilt from how the client/server code uses these types. Plain Zod
 * schemas + TypeScript types, no database dependency.
 */
import { z } from "zod";

// ---------- Enums ----------
export const subscriptionTypeEnum = z.enum(["free", "pro", "single_purchase"]);
export const collaboratorRoleEnum = z.enum(["viewer", "editor"]);
export const slideTypeEnum = z.enum(["title", "section", "content", "quote", "conclusion"]);

export type SubscriptionType = z.infer<typeof subscriptionTypeEnum>;
export type CollaboratorRole = z.infer<typeof collaboratorRoleEnum>;

// ---------- Users ----------
export const insertUserSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
  firebase_uid: z.string().nullable().optional(),
});
export type InsertUser = z.infer<typeof insertUserSchema>;

export type User = {
  id: number;
  username: string;
  email: string;
  password: string;
  name?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  firebase_uid?: string | null;
  subscription_type: SubscriptionType;
  subscription_expiry?: Date | null;
  credits: number;
  created_at: Date | null;
};

// ---------- Presentations ----------
export const insertPresentationSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  owner_id: z.number(),
  template_id: z.number().nullable().optional(),
  thumbnail_url: z.string().nullable().optional(),
  is_public: z.boolean().optional(),
});
export type InsertPresentation = z.infer<typeof insertPresentationSchema>;

export type Presentation = InsertPresentation & {
  id: number;
  slides_count: number;
  created_at: Date | null;
  updated_at: Date | null;
};

// ---------- Slides ----------
export const insertSlideSchema = z.object({
  presentation_id: z.number(),
  slide_number: z.number(),
  title: z.string().nullable().optional(),
  content: z.string().nullable().optional(),
  slide_type: z.string().nullable().optional(),
  layout_type: z.string().nullable().optional(),
  background_color: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});
export type InsertSlide = z.infer<typeof insertSlideSchema>;

export type Slide = InsertSlide & {
  id: number;
  created_at: Date | null;
  updated_at: Date | null;
};

// ---------- Collaborators ----------
export const insertCollaboratorSchema = z.object({
  presentation_id: z.number(),
  user_id: z.number(),
  role: collaboratorRoleEnum,
});
export type InsertCollaborator = z.infer<typeof insertCollaboratorSchema>;

export type Collaborator = InsertCollaborator & {
  id: number;
  created_at: Date | null;
};

// ---------- AI Coach sessions ----------
export const insertCoachSessionSchema = z.object({
  user_id: z.number(),
  presentation_id: z.number().nullable().optional(),
  content_coverage: z.number().nullable().optional(),
  pace_score: z.number().nullable().optional(),
  clarity_score: z.number().nullable().optional(),
  eye_contact_score: z.number().nullable().optional(),
  feedback: z.string().nullable().optional(),
});
export type InsertCoachSession = z.infer<typeof insertCoachSessionSchema>;

export type CoachSession = InsertCoachSession & {
  id: number;
  created_at: Date | null;
};
