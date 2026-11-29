import { z } from "zod";
import { FieldSchema, Slug, SemVer, Ident } from "./schema";

// ─── Intake Form Schema ──────────────────────────────────────

const IntakeFormMetadataSchema = z.strictObject({
  displayName: z.string(),
  description: z.string(),
  category: z.string().optional(),
  jurisdictionTags: z.array(z.string()),
});

const IntakeSectionSchema = z.strictObject({
  id: Ident,
  title: z.string(),
  description: z.string().optional(),
  fields: z.array(FieldSchema),
});

export const IntakeFormSchema = z.strictObject({
  formId: Slug,
  version: SemVer,
  metadata: IntakeFormMetadataSchema,
  sections: z.array(IntakeSectionSchema).min(1),
  summaryTemplate: z.array(z.string()),
});
