export type DegreeLevel = "UG" | "PG" | "PhD";

export type ExamReadiness = "Not Started" | "Planned" | "Completed";

export type ScholarshipType = "NEED_BASED" | "MERIT_BASED" | "HYBRID";

export type FundingType = "need-based" | "merit-based" | "hybrid";

export type ChancesTier = "High" | "Medium" | "Low";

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
}
