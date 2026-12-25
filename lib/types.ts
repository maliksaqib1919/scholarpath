export type DegreeLevel = "UG" | "PG" | "PhD";

export type ExamReadiness = "Not Started" | "Planned" | "Completed";

export type ScholarshipType = "NEED_BASED" | "MERIT_BASED" | "HYBRID";

export type FundingType = "need-based" | "merit-based" | "hybrid";

export type ChancesTier = "High" | "Medium" | "Low";

export type CompetitionLevel = "Very High" | "High" | "Moderate" | "Accessible";

export type ApplicationStatus =
  | "Not Started"
  | "Shortlisted"
  | "In Progress"
  | "Submitted";

export type PriorityTier =
  | "MUST_APPLY"
  | "STRONG_MATCH"
  | "DREAM_REACH"
  | "SAFE_BACKUP";

export type ExamKey =
  | "ielts"
  | "toefl"
  | "det"
  | "sat"
  | "gre"
  | "gmat"
  | "gate"
  | "cents_jee";

export interface ExamScoreEntry {
  taken: boolean;
  score?: number;
}

export type ExamScoresMap = Partial<Record<ExamKey, ExamScoreEntry>>;

export interface ExamRequirements {
  ielts_min: number | null;
  toefl_min: number | null;
  det_min: number | null;
  sat_min: number | null;
  gre_required: boolean;
  gre_min: number | null;
  gmat_required: boolean;
  gmat_min: number | null;
  gate_accepted: boolean;
  cents_min: number | null;
  jee_accepted: boolean;
  no_exam_or_waiver: boolean;
  waiver_note: string;
}

export interface ExamMicroBadge {
  status: "pass" | "warn" | "info";
  text: string;
}

export interface ExamMatchSummary {
  meetsAllExamRequirements: boolean;
  noExamOrWaiver: boolean;
  examScoreDelta: number;
  microBadges: ExamMicroBadge[];
}

export interface StudentProfile {
  fullName?: string;
  currentEducation: string;
  targetLevel: DegreeLevel;
  targetField: string;
  targetIntake: string;
  academicPercentage: number;
  annualFamilyIncomeINR: number;
  hasPassport: boolean;
  examReadiness: ExamReadiness;
  examScores?: ExamScoresMap;
  profileStrength?: number;
}

export interface ImportantDate {
  label: string;
  date: string;
  statusNote?: string;
}

export interface RequiredExam {
  name: string;
  requirement: string;
  mandatory: boolean;
  notes: string;
}

export interface RequiredDocument {
  id: string;
  title: string;
  category: "Identity" | "Academic" | "Financial" | "Application";
  indiaTip: string;
  critical?: boolean;
}

export interface RoadmapMilestone {
  month: string;
  title: string;
  phase: "Preparation" | "Application" | "Assessment" | "Visa & Travel";
  tasks: string[];
}

export interface OfficialContacts {
  official_portal: string;
  admissions_email: string;
  helpdesk_url: string;
  international_office_note: string;
}

export interface StepGuidance {
  step_number: number;
  phase: string;
  title: string;
  description: string;
  estimated_time: string;
}

export interface AiRoadmapMilestone {
  id: string;
  timeframe: string;
  phase: string;
  title: string;
  actionItems: string[];
}

export interface Scholarship {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  country: string;
  countryCode: string;
  flagEmoji: string;
  universityOrBody: string;
  scholarshipType: ScholarshipType;
  fundingType: FundingType;
  degreeLevels: DegreeLevel[];
  supportedFields: string[];
  targetIntakes: string[];
  tuitionWaiverPercent: number;
  applicationFeeINR?: number;
  applicationFeeLabel: string;
  annualStipendSummary: string;
  stipendDetails: string;
  otherBenefits?: string[];
  upfrontBufferINR: number;
  upfrontBufferBreakdown: string;
  minPercentage: number;
  avgSelectedPercentage?: number;
  maxFamilyIncomeINR: number | null;
  passportRequiredForExam?: boolean;
  primaryExamLabel: string;
  requiresMandatoryExam: boolean;
  deadlineLabel: string;
  summary: string;
  importantDates: ImportantDate[];
  requiredExams: RequiredExam[];
  requiredDocuments: RequiredDocument[];
  roadmapTimeline: RoadmapMilestone[];
  officialUrl: string;
  lastVerifiedDate?: string;
  detailedOverview: string;
  acceptanceRate: string;
  competitionLevel: CompetitionLevel;
  officialContacts: OfficialContacts;
  stepByStepGuidance: StepGuidance[];
  selectionTips: string[];
  livingCostCoverage: string;
  examRequirements: ExamRequirements;
}

export interface ScoreBreakdown {
  incomeScore: number;
  examScore: number;
  academicsScore: number;
  profileScore: number;
}

export interface MatchResult {
  scholarship: Scholarship;
  eligible: boolean;
  hardFilterFailures: string[];
  urgentBlockers: string[];
  chancesScore: number;
  chancesTier: ChancesTier;
  scoreBreakdown: ScoreBreakdown;
  highlights: string[];
  examMatch: ExamMatchSummary;
}

export interface AiPriorityInfo {
  priorityTier: PriorityTier;
  priorityLabel: string;
  priorityScore: number;
  aiReason: string;
  daysLeft: number | null;
  deadlineBadgeText: string;
}

export interface UserShortlistEntry {
  status: ApplicationStatus;
  completedSteps: Record<string, boolean>;
  aiRoadmap?: AiRoadmapMilestone[] | null;
}

export type UniversityChanceCategory = "SAFE" | "TARGET" | "DREAM";

export interface UniversityExamRequirements {
  ielts_min: number | null;
  toefl_min: number | null;
  sat_min: number | null;
  gre_min: number | null;
  cents_min: number | null;
  notes: string;
}

export interface University {
  id: string;
  slug: string;
  name: string;
  country: string;
  city: string;
  official_website: string;
  qs_world_ranking: string;
  qs_rank_num: number;
  subject_ranking: string;
  acceptance_rate: string;
  tuition_fee_range: string;
  is_low_tuition: boolean;
  avg_starting_package: string;
  avg_package_inr_lakhs: number;
  placement_rate: string;
  top_recruiters: string[];
  min_gpa_percent: number;
  degree_levels: DegreeLevel[];
  exam_requirements: UniversityExamRequirements;
  linked_scholarships: string[];
}

export interface UniversityMatchResult {
  university: University;
  admissionChance: number;
  category: UniversityChanceCategory;
  categoryLabel: string;
  matchHighlights: string[];
  examStatusText: string;
}

export type CommunityCategory =
  | "Admit / Result"
  | "Scholarship Tips"
  | "SOP & CV Review"
  | "Exam Prep"
  | "Visa & Finance"
  | "Doubts";

export interface CommunityPost {
  id: string;
  user_id: string | null;
  user_account_id?: string | null;
  author_name: string;
  author_username?: string | null;
  author_badge: string;
  title: string;
  content: string;
  category: CommunityCategory;
  country_tag: string | null;
  upvotes_count: number;
  comments_count: number;
  created_at: string;
  user_has_upvoted: boolean;
}

export interface CommunityComment {
  id: string;
  post_id: string;
  user_id: string | null;
  user_account_id?: string | null;
  author_name: string;
  author_username?: string | null;
  content: string;
  created_at: string;
}

export interface AccountCvSnapshot {
  details?: Record<string, string>;
  generatedCv?: unknown;
  formatStyle?: string;
  selectedSlug?: string;
}

export interface AccountProfileData {
  profile?: StudentProfile;
  shortlists?: Record<string, UserShortlistEntry>;
  cv?: AccountCvSnapshot;
}

export interface UserAccountSession {
  id: string;
  username: string;
  displayName: string;
}


