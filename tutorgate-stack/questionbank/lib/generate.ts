/* eslint-disable no-console */
import OpenAI from "openai";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";

// Offline batch generator. Run on a worker, NOT during a test.
// For each indicator it asks the model for an ORIGINAL question (never copied
// from past papers or textbooks — saved memory b69c1e), validates it, computes
// an embedding for near-duplicate detection, and stores it as review_status =
// 'pending' for a human reviewer. Nothing here is ever served live.

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const genSchema = z.object({
  prompt: z.string().min(8),
  options: z.array(z.string().length(4)),
  answer_index: z.number().int().min(0).max(3),
  explanation: z.string(),
  cognitive_level: z.enum(["remember","understand","apply","analyze","evaluate","create"]),
  difficulty: z.number().int().min(1).max(5),
});

export async function generateDrafts(indicatorIds: string[], perIndicator = 5) {
  for (const indicatorId of indicatorIds) {
    const { data: ind } = await sb.from("learning_indicators")
      .select("code, description, cognitive_level, difficulty, content_standard_id, status")
      .eq("id", indicatorId).single();
    if (!ind || ind.status !== "published") continue; // never generate against draft indicators

    const { data: ctx } = await sb.from("content_standards")
      .select("code, description, topic_id").eq("id", ind.content_standard_id).single();
    const { data: topic } = await sb.from("topics").select("code, name, sub_strand_id").eq("id", ctx.topic_id).single();

    for (let i = 0; i < perIndicator; i++) {
      const completion = await client.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You write original, curriculum-aligned multiple-choice questions. Never copy from past papers, textbooks or existing sources. Output JSON only." },
          { role: "user", content: `Indicator: ${ind.description}\nCognitive level: ${ind.cognitive_level}\nWrite one original B4 multiple-choice question with exactly 4 options, the correct option index, a short explanation, the dominant cognitive level and a difficulty 1-5. Return JSON: {prompt,options,answer_index,explanation,cognitive_level,difficulty}.` },
        ],
      });
      let parsed: z.infer<typeof genSchema>;
      try { parsed = genSchema.parse(JSON.parse(completion.choices[0].message.content!)); }
      catch { continue; } // skip invalid generations

      const embedding = await embed(parsed.prompt + " " + parsed.options.join(" "));
      if (await isNearDuplicate(embedding, ind.id)) continue; // skip near-duplicates

      await sb.from("question_bank_items").insert({
        country_id: (await countryOf(indicatorId)), curriculum_id: (await curriculumOf(indicatorId)),
        grade_id: null, subject_id: (await subjectOf(indicatorId)),
        indicator_id: indicatorId, question_type: "mcq",
        prompt: parsed.prompt, options: parsed.options,
        answer_key: { index: parsed.answer_index },
        worked_explanation: parsed.explanation,
        cognitive_level: parsed.cognitive_level, difficulty: parsed.difficulty,
        source: "ai_generated", review_status: "pending", embedding,
      });
    }
  }
  console.log("Generation pass complete.");
}

async function embed(text: string): Promise<number[]> {
  const r = await client.embeddings.create({ model: "text-embedding-3-small", input: text });
  return r.data[0].embedding;
}

async function isNearDuplicate(embedding: number[], indicatorId: string): Promise<boolean> {
  // Supabase supports pgvector similarity via rpc match_questions; fall back
  // to a threshold check. Cosine > 0.92 against existing items for this indicator.
  const { data } = await sb.rpc("match_questions", {
    query_embedding: embedding, match_count: 1, filter_indicator: indicatorId,
  }).maybeSingle();
  return Boolean(data && data.similarity >= 0.92);
}

// tiny helpers to fetch context ids (memoize in a real worker)
async function countryOf(_: string) { return (await sb.from("curricula").select("country_id").limit(1).single()).data?.country_id; }
async function curriculumOf(_: string) { return (await sb.from("learning_indicators").select("content_standard_id").limit(1).single()).data?.content_standard_id; }
async function subjectOf(_: string) { return (await sb.from("strands").select("subject_id").limit(1).single()).data?.subject_id; }

// standalone run: `npx tsx questionbank/lib/generate.ts <indicatorId> [<indicatorId>...]`
if (require.main === module) {
  generateDrafts(process.argv.slice(2)).catch((e) => { console.error(e); process.exit(1); });
}