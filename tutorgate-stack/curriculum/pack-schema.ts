import { z } from "zod";

// Zod schema for a curriculum pack JSON file.
// A pack covers ONE (country, curriculum, grade, subject) combination.
// Indicator codes that are not sourced from an official document MUST carry
// status: "draft" so they never serve live tests until an admin publishes them.

export const indicatorSchema = z.object({
  code: z.string().min(1),
  description: z.string().min(1),
  cognitive_level: z.enum([
    "remember", "understand", "apply", "analyze", "evaluate", "create",
  ]).nullish(),
  difficulty: z.number().int().min(1).max(5).default(3),
  status: z.enum(["draft", "published", "flagged"]).default("draft"),
  review_note: z.string().optional(),
});

export const contentStandardSchema = z.object({
  code: z.string().min(1),
  description: z.string().min(1),
  indicators: z.array(indicatorSchema).min(1),
});

export const topicSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  content_standards: z.array(contentStandardSchema).min(1),
});

export const subStrandSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  topics: z.array(topicSchema).min(1),
});

export const strandSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  sub_strands: z.array(subStrandSchema).min(1),
});

export const packSchema = z.object({
  country_code: z.string().length(2),
  curriculum_code: z.string().min(1),
  grade_code: z.string().min(1),
  subject_slug: z.string().min(1),
  version: z.string().min(1),
  source_document: z.string(),
  source_url: z.string().url().optional(),
  strands: z.array(strandSchema).min(1),
});

export type CurriculumPack = z.infer<typeof packSchema>;
export type Strand = z.infer<typeof strandSchema>;
export type SubStrand = z.infer<typeof subStrandSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type ContentStandard = z.infer<typeof contentStandardSchema>;
export type Indicator = z.infer<typeof indicatorSchema>;