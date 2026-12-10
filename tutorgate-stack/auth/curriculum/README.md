# Curriculum packs

A pack is one JSON file covering a single **(country, curriculum, grade, subject)** combination.
The importer (`importer.ts`) validates a pack with Zod and upserts the full hierarchy into Supabase:

```
strand → sub_strand → topic → content_standard → learning_indicator
```

## Rules (mandatory)

- **Never invent official indicator codes.** If you do not have the official text, set `status: "draft"` and add a `review_note`. Draft indicators are imported but **never serve live tests** until an admin publishes them.
- Every pack must declare its `source_document` (and `source_url` when available) so the provenance is traceable.
- Re-running the same pack updates rows in place (upsert by code); it does not duplicate.

## Pack shape

```json
{
  "country_code": "GH",
  "curriculum_code": "nacca-sbc",
  "grade_code": "B4",
  "subject_slug": "mathematics",
  "version": "2024-pilot",
  "source_document": "NaCCA SBC Basic 4 Mathematics (official)",
  "source_url": "https://nacca.gov.gh",
  "strands": [
    { "code": "N1", "name": "Number", "sub_strands": [
      { "code": "N1.1", "name": "Whole Numbers", "topics": [
        { "code": "N1.1.1", "name": "Counting", "content_standards": [
          { "code": "B4.1.1", "description": "...", "indicators": [
            { "code": "B4.1.1.1", "description": "...", "cognitive_level": "apply", "difficulty": 3, "status": "published" }
          ]}
        ]}
      ]}
    ]}
  ]
}
```

`cognitive_level` is one of: remember, understand, apply, analyze, evaluate, create.
`difficulty` is 1–5. `indicator.status` is `draft` | `published` | `flagged`.

## Running the importer

```bash
# from your Next.js project root
npx tsx tutorgate-stack/curriculum/importer.ts \
  tutorgate-stack/curriculum/packs/ghana-basic4-mathematics.json --dry-run

npx tsx tutorgate-stack/curriculum/importer.ts \
  tutorgate-stack/curriculum/packs/ghana-basic4-mathematics.json
```

Requires env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
Run `seed.sql` first so the referenced country/curriculum/grade/subject rows exist.

## Packs included

- `ghana-basic4-mathematics.json` — Ghana NaCCA SBC, Basic 4 (draft)
- `ghana-basic4-english.json` — Ghana NaCCA SBC, Basic 4 (draft)
- `nigeria-primary5-mathematics.json` — Nigeria NERDC, Primary 5 (draft)

All three are **draft** samples. Replace their indicator text with official NaCCA/NERDC wording and flip `status` to `published` once an admin reviews them.

## Adding a new country pack

1. Seed the country, curriculum, grade levels and subjects (extend `seed.sql`).
2. Author a pack JSON following the shape above, sourcing text only from official documents.
3. Run the importer, then review the draft indicators in the admin curriculum editor before publishing.
