export type AcademicRecordSource = 'student_entered' | 'institution_verified';
export type VerificationStatus = 'unverified' | 'verified';
export const ACADEMIC_SOURCE_LABELS: Record<AcademicRecordSource, string> = {
  student_entered: 'STUDENT ENTERED',
  institution_verified: 'INSTITUTION VERIFIED',
};
export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  unverified: 'UNVERIFIED',
  verified: 'VERIFIED',
};
export type ProgressionStatus =
  | 'in_progress'
  | 'repeated'
  | 'withdrawn'
  | 'completed';
export type MilestoneType =
  | 'admission'
  | 'level_completed'
  | 'graduation'
  | 'award'
  | 'honour'
  | 'other';

export type GradingScaleBand = {
  id: string;
  grading_scale_id: string;
  min_score: number;
  max_score: number;
  letter_grade: string;
  grade_points: number;
  created_at: string;
};

export type GradingScale = {
  id: string;
  institution_id: string | null;
  slug: string;
  name: string;
  max_grade_points: number;
  is_system: boolean;
  status: 'active' | 'archived';
  created_by: string | null;
  created_at: string;
  updated_at: string;
  bands: GradingScaleBand[];
};

export type ResultItem = {
  id: string;
  result_set_id: string;
  institution_id: string;
  source_type: AcademicRecordSource;
  verification_status: VerificationStatus;
  course_offering_id: string | null;
  course_code: string;
  course_title: string;
  credit_units: number;
  score: number;
  letter_grade: string;
  grade_points: number;
  created_at: string;
};

export type ResultSet = {
  id: string;
  user_id: string;
  institution_id: string;
  programme_id: string;
  level_id: string;
  academic_session_id: string;
  semester_id: string;
  grading_scale_id: string;
  title: string;
  notes?: string | null;
  source_type: AcademicRecordSource;
  verification_status: VerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  semester_gpa: number;
  total_credits: number;
  total_quality_points: number;
  created_by: string;
  created_at: string;
  updated_at: string;
  items: ResultItem[];
  grading_scale?: GradingScale | null;
  institution_name?: string | null;
  session_name?: string | null;
  semester_name?: string | null;
  level_name?: string | null;
  programme_name?: string | null;
};

export type GPARecordSummary = {
  semester_gpa: number;
  semester_credits: number;
  weighted_cgpa: number;
  cumulative_credits: number;
  cumulative_quality_points: number;
  result_set_count: number;
  scale_maximum_point: number | null;
};

export type AcademicProgression = {
  id: string;
  user_id: string;
  institution_id: string;
  programme_id: string;
  level_id: string;
  academic_session_id: string;
  semester_id: string;
  progression_status: ProgressionStatus;
  started_on: string | null;
  completed_on: string | null;
  notes: string | null;
  source_type: AcademicRecordSource;
  verification_status: VerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  programme_name?: string | null;
  level_name?: string | null;
  session_name?: string | null;
};

export type AcademicMilestone = {
  id: string;
  user_id: string;
  institution_id: string | null;
  programme_id: string;
  level_id: string;
  academic_session_id: string;
  semester_id: string;
  title: string;
  description: string | null;
  achieved_on: string;
  milestone_type: MilestoneType;
  source_type: AcademicRecordSource;
  verification_status: VerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ResultReport = {
  id: string;
  user_id: string;
  created_by: string;
  result_set_ids: string[];
  snapshot: {
    generated_at: string;
    summary: RawAcademicSummary;
    result_sets: Array<Record<string, unknown>>;
  };
  created_at: string;
};

export type RawAcademicSummary = {
  user_id: string;
  semesters: Array<{
    source_type: AcademicRecordSource;
    verification_status: VerificationStatus;
    institution_id: string;
    programme_id: string;
    academic_session_id: string;
    semester_id: string;
    level_id: string;
    credit_units: number;
    quality_points: number;
    gpa: number;
  }>;
  cumulative: Array<{
    source_type: AcademicRecordSource;
    verification_status: VerificationStatus;
    credit_units: number;
    cgpa: number;
  }>;
};

export type AcademicSummary = {
  gpa: GPARecordSummary;
  result_sets: ResultSet[];
  progressions: AcademicProgression[];
  milestones: AcademicMilestone[];
  generated_at: string;
};

export type ResultItemInput = {
  course_offering_id?: string | null;
  course_code: string;
  course_title: string;
  credit_units: number;
  score: number;
};

export type StudentResultSetInput = {
  institution_id: string;
  programme_id: string;
  level_id: string;
  academic_session_id: string;
  semester_id: string;
  grading_scale_id: string;
  title: string;
  items: ResultItemInput[];
};

export type ProgressionInput = {
  institution_id: string;
  programme_id: string;
  level_id: string;
  academic_session_id: string;
  semester_id: string;
  status: ProgressionStatus;
  started_on?: string | null;
  completed_on?: string | null;
  notes?: string | null;
};

export type MilestoneInput = {
  institution_id: string;
  programme_id: string;
  level_id: string;
  academic_session_id: string;
  semester_id: string;
  milestone_type: MilestoneType;
  title: string;
  description?: string | null;
  achieved_on: string;
};

export type VerifiedResultSetInput = StudentResultSetInput & { user_id: string };
export type VerifiedProgressionInput = ProgressionInput & { user_id: string };
export type VerifiedMilestoneInput = MilestoneInput & { user_id: string };

export function isStudentEditable(record: {
  source_type: AcademicRecordSource;
  verification_status: VerificationStatus;
}) {
  return record.source_type === 'student_entered' && record.verification_status === 'unverified';
}
