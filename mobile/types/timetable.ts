import type { Course } from '@/types/academic';

export type TimetableSource = 'scan' | 'manual' | 'import';

export type Timetable = {
  id: string;
  user_id: string;
  semester_start: string;
  semester_end: string;
  is_active: boolean;
  source_method: TimetableSource | null;
  timezone: string;
  source_job_id: string | null;
  created_at: string;
  updated_at: string;
};

export type TimetableEntry = {
  id: string;
  timetable_id: string;
  user_id: string;
  course_id: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  course_code: string | null;
  room: string | null;
  lecturer: string | null;
  recurrence_rule: string;
  recurrence_end: string | null;
  reminder_minutes: number;
  created_at: string;
  updated_at: string;
  courses?: Course | null;
};

export type TimetableEntryDraft = {
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  course_code?: string;
  room?: string;
  lecturer?: string;
  reminder_minutes?: number;
  confidence?: number;
};

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export type TimetableException = {
  id: string;
  entry_id: string;
  exception_date: string;
  type: 'cancelled' | 'modified';
  override_start: string | null;
  override_end: string | null;
  override_room: string | null;
};

export type TimetableOcrJob = {
  id: string;
  user_id: string;
  media_asset_id: string;
  status:
    | 'queued'
    | 'processing'
    | 'review_ready'
    | 'reviewed'
    | 'failed'
    | 'confirmed'
    | 'cancelled';
  provider: string | null;
  raw_text: string | null;
  extracted_entries: TimetableEntryDraft[];
  overall_confidence: number | null;
  error_code: string | null;
  error_message: string | null;
  reviewed_at: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
};
