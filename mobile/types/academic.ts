export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export type Course = {
  id: string;
  user_id: string;
  name: string;
  code: string | null;
  lecturer: string | null;
  school_id: string | null;
  semester: string | null;
  description: string | null;
  color: string;
  created_at: string;
  updated_at: string;
};

export type Task = {
  id: string;
  user_id: string;
  course_id: string | null;
  course_offering_id: string | null;
  linked_assignment_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  reminder_at: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
  courses?: Course | null;
};

export type Note = {
  id: string;
  user_id: string;
  course_id: string | null;
  course_offering_id: string | null;
  title: string;
  content: string | null;
  is_pinned: boolean;
  is_favourite: boolean;
  created_at: string;
  updated_at: string;
  courses?: Course | null;
};

export type Exam = {
  id: string;
  user_id: string;
  course_id: string | null;
  course_offering_id: string | null;
  linked_exam_id: string | null;
  source_type: 'personal';
  verification_status: 'unverified';
  title: string;
  exam_date: string;
  location: string | null;
  topics: string | null;
  notes: string | null;
  reminder_at: string | null;
  created_at: string;
  updated_at: string;
  courses?: Course | null;
};

export type Goal = {
  id: string;
  user_id: string;
  course_offering_id: string | null;
  title: string;
  target_value: number | null;
  current_value: number;
  unit: string | null;
  deadline: string | null;
  created_at: string;
  updated_at: string;
};

export type StudySession = {
  id: string;
  user_id: string;
  course_id: string | null;
  course_offering_id: string | null;
  duration_seconds: number;
  started_at: string;
  ended_at: string | null;
  created_at: string;
};

export type CourseAssignment = {
  id: string;
  institution_id: string;
  course_offering_id: string;
  author_id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  status: 'published' | 'archived';
  source_type: 'official';
  verification_status: 'verified';
  published_at: string;
  created_at: string;
  updated_at: string;
};

export type StudentAssignmentState = {
  assignment_id: string;
  institution_id: string;
  user_id: string;
  status: 'todo' | 'in_progress' | 'completed' | 'submitted';
  personal_notes: string | null;
  reminder_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CourseExam = {
  id: string;
  institution_id: string;
  course_offering_id: string;
  author_id: string;
  title: string;
  exam_at: string;
  location: string | null;
  topics: string | null;
  notes: string | null;
  status: 'published' | 'archived';
  source_type: 'official';
  verification_status: 'verified';
  published_at: string;
  created_at: string;
  updated_at: string;
};

export type StudentExamState = {
  exam_id: string;
  institution_id: string;
  user_id: string;
  status: 'upcoming' | 'studying' | 'completed';
  personal_notes: string | null;
  reminder_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type RevisionPlan = {
  id: string;
  user_id: string;
  course_offering_id: string | null;
  title: string;
  target_exam_at: string | null;
  plan_notes: string | null;
  status: 'active' | 'completed' | 'archived';
  created_at: string;
  updated_at: string;
};

export type PastQuestion = {
  id: string;
  user_id: string;
  course_offering_id: string | null;
  title: string;
  exam_year: number | null;
  question_text: string | null;
  notes: string | null;
  media_asset_id: string | null;
  created_at: string;
  updated_at: string;
};

export type NotificationPreferences = {
  user_id: string;
  task_reminders: boolean;
  exam_reminders: boolean;
  lecture_reminders: boolean;
  social_notifications: boolean;
  chat_notifications: boolean;
  community_notifications: boolean;
  push_enabled: boolean;
  updated_at: string;
};

export type AppNotification = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

export type CourseInput = Pick<Course, 'name' | 'code' | 'lecturer' | 'semester' | 'description' | 'color' | 'school_id'>;
export type TaskInput = Pick<
  Task,
  'title' | 'description' | 'due_date' | 'reminder_at' | 'priority' | 'status' | 'course_id' | 'course_offering_id' | 'linked_assignment_id'
>;
export type NoteInput = Pick<Note, 'title' | 'content' | 'course_id' | 'course_offering_id' | 'is_pinned' | 'is_favourite'>;
export type ExamInput = Pick<
  Exam,
  'title' | 'exam_date' | 'location' | 'topics' | 'notes' | 'reminder_at' | 'course_id' | 'course_offering_id' | 'linked_exam_id'
>;
export type GoalInput = Pick<Goal, 'title' | 'target_value' | 'current_value' | 'unit' | 'deadline' | 'course_offering_id'>;
export type RevisionPlanInput = Pick<
  RevisionPlan,
  'title' | 'course_offering_id' | 'target_exam_at' | 'plan_notes' | 'status'
>;
export type PastQuestionInput = Pick<
  PastQuestion,
  'title' | 'course_offering_id' | 'exam_year' | 'question_text' | 'notes' | 'media_asset_id'
>;
