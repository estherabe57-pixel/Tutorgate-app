/* eslint-disable no-console */
import { readFileSync } from "node:fs";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { packSchema, CurriculumPack } from "./pack-schema";

// Usage:
//   npx tsx curriculum/importer.ts <pack.json> [--dry-run]
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// The importer upserts the full hierarchy (strand -> sub_strand -> topic ->
// content_standard -> learning_indicator) keyed by code, so re-running the
// same pack updates in place. Draft indicators are never auto-published.

async function main() {
  const [fileArg, ...rest] = process.argv.slice(2);
  const dryRun = rest.includes("--dry-run");
  if (!fileArg) {
    console.error("Usage: importer.ts <pack.json> [--dry-run]");
    process.exit(1);
  }

  const raw = JSON.parse(readFileSync(fileArg, "utf-8"));
  const pack = packSchema.parse(raw); // throws on invalid pack

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }
  const sb = createClient(url, key, { auth: { persistSession: false } });

  const stats = { strands: 0, sub_strands: 0, topics: 0, content_standards: 0, indicators: 0, drafts: 0 };
  if (dryRun) console.log("DRY RUN — no rows will be written");

  const ids = await resolveRefs(sb, pack);
  await bumpVersion(sb, ids.curriculum_id, pack.version);

  for (const strand of pack.strands) {
    const strandId = await upsert(sb, "strands", {
      curriculum_id: ids.curriculum_id,
      subject_id: ids.subject_id,
      code: strand.code,
      name: strand.name,
    }, { onConflict: "curriculum_id,subject_id,code" }, dryRun);
    stats.strands++;
    for (const ss of strand.sub_strands) {
      const ssId = await upsert(sb, "sub_strands", {
        strand_id: strandId,
        code: ss.code,
        name: ss.name,
      }, { onConflict: "strand_id,code" }, dryRun);
      stats.sub_strands++;
      for (const topic of ss.topics) {
        const topicId = await upsert(sb, "topics", {
          sub_strand_id: ssId,
          code: topic.code,
          name: topic.name,
          description: topic.description ?? null,
        }, { onConflict: "sub_strand_id,code" }, dryRun);
        stats.topics++;
        for (const cs of topic.content_standards) {
          const csId = await upsert(sb, "content_standards", {
            topic_id: topicId,
            code: cs.code,
            description: cs.description,
          }, { onConflict: "topic_id,code" }, dryRun);
          stats.content_standards++;
          for (const ind of cs.indicators) {
            await upsert(sb, "learning_indicators", {
              content_standard_id: csId,
              code: ind.code,
              description: ind.description,
              cognitive_level: ind.cognitive_level ?? null,
              difficulty: ind.difficulty,
              status: ind.status,
              source_document: pack.source_document,
              source_url: pack.source_url ?? null,
              review_note: ind.review_note ?? (ind.status === "draft" ? "Draft — pending official review" : null),
            }, { onConflict: "content_standard_id,code" }, dryRun);
            stats.indicators++;
            if (ind.status === "draft") stats.drafts++;
          }
        }
      }
    }
  }

  console.log("Import complete:", stats);
  if (stats.drafts > 0) {
    console.log(`${stats.drafts} DRAFT indicator(s) imported — review and publish in the admin UI before they serve tests.`);
  }
}

async function resolveRefs(sb: SupabaseClient, pack: CurriculumPack) {
  const [{ data: country }, { data: curriculum }, { data: grade }, { data: subject }] = await Promise.all([
    sb.from("countries").select("id").eq("code", pack.country_code.toUpperCase()).single(),
    sb.from("curricula").select("id").eq("country_id", (await sb.from("countries").select("id").eq("code", pack.country_code.toUpperCase()).single()).data?.id).eq("code", pack.curriculum_code).single(),
    sb.from("grade_levels").select("id").eq("country_id", (await sb.from("countries").select("id").eq("code", pack.country_code.toUpperCase()).single()).data?.id).eq("code", pack.grade_code).single(),
    sb.from("subjects").select("id").eq("country_id", (await sb.from("countries").select("id").eq("code", pack.country_code.toUpperCase()).single()).data?.id).eq("slug", pack.subject_slug).single(),
  ]);
  if (!country || !curriculum || !grade || !subject) {
    throw new Error(`Missing reference row(s) for ${pack.country_code}/${pack.curriculum_code}/${pack.grade_code}/${pack.subject_slug}. Seed countries/curricula/grades/subjects first.`);
  }
  return { country_id: country.id, curriculum_id: curriculum.id, grade_id: grade.id, subject_id: subject.id };
}

async function bumpVersion(sb: SupabaseClient, curriculumId: string, version: string) {
  const { error } = await sb.from("curricula").update({ version }).eq("id", curriculumId);
  if (error) throw error;
}

async function upsert(sb: SupabaseClient, table: string, row: Record<string, unknown>, opts: { onConflict: string }, dryRun: boolean): Promise<string> {
  if (dryRun) {
    // return a fake uuid so the nested upserts can continue
    return crypto.randomUUID();
  }
  const { data, error } = await sb.from(table).upsert(row, { onConflict: opts.onConflict }).select("id").single();
  if (error) throw new Error(`upsert ${table} failed: ${error.message}`);
  return data.id;
}

main().catch((e) => { console.error(e); process.exit(1); });