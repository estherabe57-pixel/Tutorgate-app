// ============================================================
// TUTORGATE — TypeScript types mirroring the Supabase schema.
// Generate with `supabase gen types typescript` for full coverage;
// these hand-written types cover the core domain.
// ============================================================

export type UserRole = 'parent' | 'student' | 'teacher' | 'admin' | 'reviewer';
export type VerificationLevel = 'none' | 'phone' | 'school_email';
export type CurriculumStatus = 'draft' | 'published' | 'retired';
export type IndicatorStatus = 'draft' | 'published' | 'flagged';
export type CognitiveLevel = 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create';
export type TestType = 'diagnostic' | 'topic' | 'general' | 'exam_practice' | 'weekly';
export type AttemptStatus = 'in_progress' | 'submitted' | 'abandoned';
export type QuestionType = 'mcq' | 'true_false' | 'fill_blank' | 'short_answer' | 'essay' | 'matching' | 'numeric' | 'image';
export type QuestionSource = 'ai_generated' | 'teacher_authored';
export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'needs_edit';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'disputed' | 'refunded';
export type EscrowStatus = 'held' | 'released' | 'refunded';
export type PaymentStatus = 'pending' | 'paid' | 'refunded' | 'failed';
export type PayoutStatus = 'pending' | 'paid' | 'failed';
export type TeacherStatus = 'draft' | 'pending' | 'active' | 'suspended' | 'banned';
export type ReferralStatus = 'pending' | 'completed' | 'fraud';
export type ModerationStatus = 'open' | 'reviewing' | 'actioned' | 'dismissed';
export type LaunchStatus = 'planned' | 'beta' | 'live';

export interface Country {
  id: string;
  code: string;
  name: string;
  currency: string;
  default_curriculum_id: string | null;
  sms_provider: string | null;
  payment_provider: string | null;
  launch_status: LaunchStatus;
}

export interface Curriculum {
  id: string;
  country_id: string;
  name: string;
  code: string;
  authority: string | null;
  band: string | null;
  version: string | null;
  status: CurriculumStatus;
}

export interface GradeLevel {
  id: string;
  country_id: string;
  code: string;
  name: string;
  band: string;
  sort_order: number;
}

export interface Subject {
  id: string;
  country_id: string;
  slug: string;
  name: string;
  is_core: boolean;
}

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  country_id: string | null;
  curriculum_id: string | null;
  avatar_url: string | null;
  consent_accepted: boolean;
}

export interface Ward {
  id: string;
  parent_id: string;
  nickname: string;
  grade_id: string | null;
  country_id: string | null;
  curriculum_id: string | null;
  consent_logged: boolean;
}

export interface TeacherProfile {
  id: string;
  user_id: string;
  bio: string | null;
  languages: string[];
  online: boolean;
  in_person: boolean;
  hourly_rate: number | null;
  currency: string;
  teaching_style: string | null;
  profile_complete_pct: number;
  featured: boolean;
  verified_level: VerificationLevel;
  status: TeacherStatus;
  payout_recipient_ref: string | null;
  rating_avg: number;
  rating_count: number;
}

export interface LearningIndicator {
  id: string;
  content_standard_id: string;
  code: string;
  description: string;
  cognitive_level: CognitiveLevel | null;
  difficulty: number;
  prerequisites: string[];
  status: IndicatorStatus;
  source_document: string | null;
  review_note: string | null;
}

export interface QuestionBankItem {
  id: string;
  country_id: string;
  curriculum_id: string;
  grade_id: string | null;
  subject_id: string;
  strand_id: string | null;
  sub_strand_id: string | null;
  topic_id: string | null;
  indicator_id: string | null;
  question_type: QuestionType;
  prompt: string;
  options: unknown | null;
  answer_key: unknown;
  worked_explanation: string | null;
  common_mistake_note: string | null;
  difficulty: number;
  cognitive_level: CognitiveLevel | null;
  estimated_time_sec: number;
  marks: number;
  source: QuestionSource;
  review_status: ReviewStatus;
  reviewer_id: string | null;
  reviewed_at: string | null;
}

export interface TestSession {
  id: string;
  ward_id: string;
  test_type: TestType;
  subject_id: string | null;
  grade_id: string | null;
  curriculum_id: string | null;
  country_id: string | null;
  topic_ids: string[];
  indicator_ids: string[];
  difficulty: number;
  duration_minutes: number;
  scheduled_at: string | null;
  started_at: string | null;
  submitted_at: string | null;
  status: AttemptStatus;
  randomized: boolean;
  tab_switch_count: number;
}

export interface TestAttempt {
  id: string;
  session_id: string;
  ward_id: string;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  status: AttemptStatus;
  mastery_summary: Record<string, 'red' | 'amber' | 'green'> | null;
}

export interface Booking {
  id: string;
  parent_id: string;
  teacher_id: string;
  subject_id: string | null;
  grade_id: string | null;
  scheduled_at: string;
  duration_minutes: number;
  price: number;
  currency: string;
  commission_pct: number;
  status: BookingStatus;
  escrow_status: EscrowStatus;
  lesson_link: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
}

export interface Review {
  id: string;
  booking_id: string;
  reviewer_id: string;
  teacher_id: string;
  rating: number;
  body: string | null;
}

export interface Conversation {
  id: string;
  parent_id: string;
  teacher_id: string;
  subject_id: string | null;
  last_message: string | null;
  last_message_at: string | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  contact_flag: boolean;
}

export interface Referral {
  id: string;
  code: string;
  referrer_id: string;
  referee_id: string | null;
  status: ReferralStatus;
  reward: string | null;
}