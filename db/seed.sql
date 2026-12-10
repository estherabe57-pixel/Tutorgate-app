-- ============================================================
-- TUTORGATE — seed data (Phase 2)
-- Countries, curricula, grade levels, subjects, exam bodies,
-- institutional domains, commission config, and DRAFT curriculum
-- samples (clearly labelled "draft" — replace with official text).
-- ============================================================

-- ---------- Countries ----------
insert into countries (code, name, currency, sms_provider, payment_provider, launch_status) values
  ('GH','Ghana','GHS','termii','paystack','live'),
  ('NG','Nigeria','NGN','termii','paystack','live'),
  ('KE','Kenya','KES','africastalking','flutterwave','beta'),
  ('ZA','South Africa','ZAR','twilio','stripe','beta'),
  ('CI','Cote d''Ivoire','XOF','termii','flutterwave','planned'),
  ('SN','Senegal','XOF','termii','flutterwave','planned'),
  ('SL','Sierra Leone','SLL','termii','paystack','planned'),
  ('LR','Liberia','LRD','termii','flutterwave','planned'),
  ('UG','Uganda','UGX','africastalking','flutterwave','planned'),
  ('TZ','Tanzania','TZS','africastalking','flutterwave','planned'),
  ('RW','Rwanda','RWF','africastalking','flutterwave','planned'),
  ('ET','Ethiopia','ETB','twilio','flutterwave','planned'),
  ('ZM','Zambia','ZMW','twilio','stripe','planned'),
  ('ZW','Zimbabwe','ZWL','twilio','stripe','planned'),
  ('BW','Botswana','BWP','twilio','stripe','planned'),
  ('NA','Namibia','NAD','twilio','stripe','planned'),
  ('EG','Egypt','EGP','twilio','stripe','planned'),
  ('MA','Morocco','MAD','twilio','stripe','planned'),
  ('GB','United Kingdom','GBP','twilio','stripe','planned'),
  ('US','United States','USD','twilio','stripe','planned'),
  ('CA','Canada','CAD','twilio','stripe','planned'),
  ('DE','Germany','EUR','twilio','stripe','planned'),
  ('AE','United Arab Emirates','AED','twilio','stripe','planned'),
  ('IN','India','INR','twilio','razorpay','planned'),
  ('PK','Pakistan','PKR','twilio','stripe','planned'),
  ('PH','Philippines','PHP','twilio','stripe','planned')
on conflict (code) do nothing;

-- ---------- Curricula ----------
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'NaCCA SBC', 'nacca-sbc', 'NaCCA', 'primary', '2019', 'published' from countries c where c.code='GH';
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'NaCCA CCP', 'nacca-ccp', 'NaCCA', 'jhs', '2020', 'published' from countries c where c.code='GH';
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'GES SHS Core', 'ges-shs-core', 'GES', 'shs', '2020', 'published' from countries c where c.code='GH';
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'NERDC', 'nerdc', 'NERDC', 'all', '2017', 'published' from countries c where c.code='NG';
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'Kenya CBC', 'cbc', 'KICD', 'all', '2019', 'published' from countries c where c.code='KE';
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'CAPS', 'caps', 'DBE', 'all', '2011', 'published' from countries c where c.code='ZA';
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'Cambridge IGCSE', 'igcse', 'Cambridge', 'all', '2023', 'published' from countries c where c.code='GB';
insert into curricula (country_id, name, code, authority, band, version, status)
select c.id, 'US Common Core', 'common-core', 'NGA', 'all', '2010', 'published' from countries c where c.code='US';

-- set Ghana default curriculum
update countries set default_curriculum_id =
  (select id from curricula where code='nacca-sbc' and country_id=(select id from countries where code='GH'))
  where code='GH';

-- ---------- Grade levels: Ghana (KG, Basic 1-9, SHS 1-3) ----------
do $$
declare gh uuid := (select id from countries where code='GH'); g int := 0;
begin
  insert into grade_levels (country_id, code, name, band, sort_order) values
    (gh,'KG1','Kindergarten 1','kg', g), (gh,'KG2','Kindergarten 2','kg', g+1);
  g := g+2;
  for i in 1..9 loop
    insert into grade_levels (country_id, code, name, band, sort_order) values
      (gh, 'B'||i, 'Basic '||i, case when i<=6 then 'primary' else 'jhs' end, g);
    g := g+1;
  end loop;
  for i in 1..3 loop
    insert into grade_levels (country_id, code, name, band, sort_order) values
      (gh, 'SHS'||i, 'SHS '||i, 'shs', g);
    g := g+1;
  end loop;
end $$;

-- ---------- Grade levels: Nigeria (Primary 1-6, JSS1-3, SSS1-3) ----------
do $$
declare ng uuid := (select id from countries where code='NG'); g int := 0;
begin
  for i in 1..6 loop
    insert into grade_levels (country_id, code, name, band, sort_order) values (ng,'P'||i,'Primary '||i,'primary',g); g:=g+1;
  end loop;
  for i in 1..3 loop
    insert into grade_levels (country_id, code, name, band, sort_order) values (ng,'JSS'||i,'JSS '||i,'jhs',g); g:=g+1;
  end loop;
  for i in 1..3 loop
    insert into grade_levels (country_id, code, name, band, sort_order) values (ng,'SSS'||i,'SSS '||i,'shs',g); g:=g+1;
  end loop;
end $$;

-- ---------- Subjects: Ghana ----------
insert into subjects (country_id, slug, name, is_core)
select c.id, s.slug, s.name, s.is_core
from countries c
join (values
  ('mathematics','Mathematics',true),
  ('english','English Language',true),
  ('integrated-science','Integrated Science',true),
  ('social-studies','Social Studies',true),
  ('computing','Computing',true),
  ('rme','Religious and Moral Education',true),
  ('creative-arts','Creative Arts',true),
  ('ghanaian-language','Ghanaian Language',true),
  ('french','French',false),
  ('career-technology','Career Technology',true),
  ('physics','Physics',false),
  ('chemistry','Chemistry',false),
  ('biology','Biology',false)
) as s(slug, name, is_core) on c.code='GH'
on conflict do nothing;

-- ---------- Subjects: Nigeria ----------
insert into subjects (country_id, slug, name, is_core)
select c.id, s.slug, s.name, s.is_core
from countries c
join (values
  ('mathematics','Mathematics',true),
  ('english','English Language',true),
  ('basic-science','Basic Science',true),
  ('basic-technology','Basic Technology',true),
  ('social-studies','Social Studies',true),
  ('civic-education','Civic Education',true),
  ('computer-studies','Computer Studies',true),
  ('french','French',false),
  ('physics','Physics',false),
  ('chemistry','Chemistry',false),
  ('biology','Biology',false)
) as s(slug, name, is_core) on c.code='NG'
on conflict do nothing;

-- ---------- Exam bodies ----------
insert into exam_bodies (name, code) values
  ('BECE','BECE'),('WASSCE','WASSCE'),('WAEC','WAEC'),
  ('NECO','NECO'),('JAMB','JAMB'),('KCSE','KCSE'),
  ('IGCSE','IGCSE'),('SAT','SAT'),('A-Levels','ALEVEL')
on conflict (code) do nothing;

-- ---------- Institutional domains (school email allowlist) ----------
insert into institutional_domains (country_id, domain, is_allowlisted)
select c.id, d, true
from countries c
join (values
  ('GH','ges.gov.gh'),('GH','edu.gh'),('GH','moeg.gov.gh'),
  ('NG','edu.ng'),('NG','moe.gov.ng'),
  ('KE','go.ke'),('KE','ac.ke'),
  ('ZA','school.za'),('ZA','gov.za'),
  ('GB','sch.uk'),('GB','ac.uk'),
  ('US','edu'),('US','k12.us')
) as x(code, d) on c.code = x.code
on conflict do nothing;

-- ---------- DRAFT curriculum sample: Ghana Basic 4 Mathematics ----------
-- All entries below are DRAFT pending official NaCCA text. Replace via
-- the Phase 3 importer with verified indicator codes from the official SBC document.
do $$
declare
  gh uuid := (select id from countries where code='GH');
  sbc uuid := (select id from curricula where code='nacca-sbc' and country_id=gh);
  math uuid := (select id from subjects where country_id=gh and slug='mathematics');
  b4  uuid := (select id from grade_levels where country_id=gh and code='B4');
  strand_id uuid; ss_id uuid; topic_id uuid; cs_id uuid;
begin
  insert into strands (curriculum_id, subject_id, code, name, sort_order)
    values (sbc, math, 'draft-N1', 'Number', 1) returning id into strand_id;
  insert into sub_strands (strand_id, code, name, sort_order)
    values (strand_id, 'draft-N1.1', 'Whole Numbers', 1) returning id into ss_id;
  insert into topics (sub_strand_id, code, name, description, sort_order)
    values (ss_id, 'draft-N1.1.1', 'Counting and place value',
            'DRAFT — placeholder topic pending official NaCCA wording', 1) returning id into topic_id;
  insert into content_standards (topic_id, code, description)
    values (topic_id, 'draft-B4.1.1', 'DRAFT content standard — review against official SBC') returning id into cs_id;
  insert into learning_indicators
    (content_standard_id, code, description, cognitive_level, difficulty, status, source_document, review_note)
    values
    (cs_id, 'draft-B4.1.1.1', 'DRAFT indicator — review against official NaCCA SBC Basic 4 document', 'remember', 2, 'draft', 'NaCCA SBC (pending supply)', 'Replace with official indicator text before publishing'),
    (cs_id, 'draft-B4.1.1.2', 'DRAFT indicator — review against official NaCCA SBC Basic 4 document', 'apply', 3, 'draft', 'NaCCA SBC (pending supply)', 'Replace with official indicator text before publishing');
end $$;

-- ---------- DRAFT curriculum sample: Nigeria Primary 5 Mathematics ----------
do $$
declare
  ng uuid := (select id from countries where code='NG');
  nerdc uuid := (select id from curricula where code='nerdc' and country_id=ng);
  math uuid := (select id from subjects where country_id=ng and slug='mathematics');
  strand_id uuid; ss_id uuid; topic_id uuid; cs_id uuid;
begin
  insert into strands (curriculum_id, subject_id, code, name, sort_order)
    values (nerdc, math, 'draft-NUM', 'Numbers and Numeration', 1) returning id into strand_id;
  insert into sub_strands (strand_id, code, name, sort_order)
    values (strand_id, 'draft-WN', 'Whole Numbers', 1) returning id into ss_id;
  insert into topics (sub_strand_id, code, name, description, sort_order)
    values (ss_id, 'draft-PV', 'Place value', 'DRAFT — placeholder topic pending official NERDC wording', 1) returning id into topic_id;
  insert into content_standards (topic_id, code, description)
    values (topic_id, 'draft-P5.1', 'DRAFT content standard — review against official NERDC') returning id into cs_id;
  insert into learning_indicators
    (content_standard_id, code, description, cognitive_level, difficulty, status, source_document, review_note)
    values
    (cs_id, 'draft-P5.1.1', 'DRAFT indicator — review against official NERDC Primary 5 document', 'understand', 2, 'draft', 'NERDC (pending supply)', 'Replace with official indicator text before publishing');
end $$;