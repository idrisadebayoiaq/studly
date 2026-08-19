import { supabase } from '@/lib/supabase';
import { cacheGet, cacheSet } from '@/lib/offline-cache';
import type { Course, CourseInput, Task, TaskInput, Note, NoteInput, Exam, ExamInput, Goal, GoalInput, StudySession } from '@/types/academic';
import { clearScheduledPush, scheduleExamReminder, scheduleTaskReminder } from '@/lib/notifications';

// ─── Courses ───
export async function fetchCourses(userId: string) {
  const { data, error } = await supabase
    .from('courses')
    .select('id, user_id, name, code, lecturer, school_id, semester, description, color, created_at, updated_at')
    .eq('user_id', userId)
    .order('name');
  if (error) throw error;
  return data as Course[];
}

export async function fetchCourse(id: string) {
  const { data, error } = await supabase
    .from('courses')
    .select('id, user_id, name, code, lecturer, school_id, semester, description, color, created_at, updated_at')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as Course;
}

export async function createCourse(userId: string, input: CourseInput) {
  const { data, error } = await supabase.from('courses').insert({ ...input, user_id: userId }).select().single();
  if (error) throw error;
  return data as Course;
}

export async function updateCourse(id: string, input: Partial<CourseInput>) {
  const { data, error } = await supabase.from('courses').update(input).eq('id', id).select().single();
  if (error) throw error;
  return data as Course;
}

export async function deleteCourse(id: string) {
  const { error } = await supabase.from('courses').delete().eq('id', id);
  if (error) throw error;
}

// ─── Tasks ───
export async function fetchTasks(userId: string) {
  try {
    const { data, error } = await supabase
      .from('tasks')
      .select('*, courses(*)')
      .eq('user_id', userId)
      .order('due_date', { ascending: true, nullsFirst: false });
    if (error) throw error;
    const tasks = data as Task[];
    await cacheSet(`tasks:${userId}`, tasks);
    return tasks;
  } catch {
    const cached = await cacheGet<Task[]>(`tasks:${userId}`);
    if (cached) return cached;
    throw new Error('Unable to load tasks. Check your connection.');
  }
}

export async function fetchTask(id: string) {
  const { data, error } = await supabase.from('tasks').select('*, courses(*)').eq('id', id).single();
  if (error) throw error;
  return data as Task;
}

export async function fetchTodayTasks(userId: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const { data, error } = await supabase
    .from('tasks')
    .select('*, courses(*)')
    .eq('user_id', userId)
    .neq('status', 'completed')
    .gte('due_date', start.toISOString())
    .lte('due_date', end.toISOString())
    .order('due_date');
  if (error) throw error;
  return data as Task[];
}

export async function createTask(userId: string, input: TaskInput) {
  const { data, error } = await supabase.from('tasks').insert({ ...input, user_id: userId }).select('*, courses(*)').single();
  if (error) throw error;
  const task = data as Task;
  if (task.reminder_at) {
    await scheduleTaskReminder(task.id, userId, task.title, task.reminder_at);
  }
  return task;
}

export async function updateTask(id: string, userId: string, input: Partial<TaskInput>) {
  const { data, error } = await supabase.from('tasks').update(input).eq('id', id).select('*, courses(*)').single();
  if (error) throw error;
  const task = data as Task;
  await clearScheduledPush('task', id);
  if (task.reminder_at && task.status !== 'completed') {
    await scheduleTaskReminder(task.id, userId, task.title, task.reminder_at);
  }
  return task;
}

export async function deleteTask(id: string) {
  await clearScheduledPush('task', id);
  const { error } = await supabase.from('tasks').delete().eq('id', id);
  if (error) throw error;
}

// ─── Notes ───
export async function fetchNotes(userId: string) {
  try {
    const { data, error } = await supabase
      .from('notes')
      .select('*, courses(*)')
      .eq('user_id', userId)
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false });
    if (error) throw error;
    const notes = data as Note[];
    await cacheSet(`notes:${userId}`, notes);
    return notes;
  } catch {
    const cached = await cacheGet<Note[]>(`notes:${userId}`);
    if (cached) return cached;
    throw new Error('Unable to load notes. Check your connection.');
  }
}

export async function createNote(userId: string, input: NoteInput) {
  const { data, error } = await supabase.from('notes').insert({ ...input, user_id: userId }).select('*, courses(*)').single();
  if (error) throw error;
  return data as Note;
}

export async function updateNote(id: string, input: Partial<NoteInput>) {
  const { data, error } = await supabase.from('notes').update(input).eq('id', id).select('*, courses(*)').single();
  if (error) throw error;
  return data as Note;
}

export async function deleteNote(id: string) {
  const { error } = await supabase.from('notes').delete().eq('id', id);
  if (error) throw error;
}

// ─── Exams ───
export async function fetchExams(userId: string) {
  try {
    const { data, error } = await supabase
      .from('exams')
      .select('*, courses(*)')
      .eq('user_id', userId)
      .order('exam_date');
    if (error) throw error;
    const exams = data as Exam[];
    await cacheSet(`exams:${userId}`, exams);
    return exams;
  } catch {
    const cached = await cacheGet<Exam[]>(`exams:${userId}`);
    if (cached) return cached;
    throw new Error('Unable to load exams. Check your connection.');
  }
}

export async function fetchExam(id: string) {
  const { data, error } = await supabase.from('exams').select('*, courses(*)').eq('id', id).single();
  if (error) throw error;
  return data as Exam;
}

export async function createExam(userId: string, input: ExamInput) {
  const { data, error } = await supabase.from('exams').insert({ ...input, user_id: userId }).select('*, courses(*)').single();
  if (error) throw error;
  const exam = data as Exam;
  if (exam.reminder_at) {
    await scheduleExamReminder(exam.id, userId, exam.title, exam.reminder_at);
  }
  return exam;
}

export async function updateExam(id: string, userId: string, input: Partial<ExamInput>) {
  const { data, error } = await supabase.from('exams').update(input).eq('id', id).select('*, courses(*)').single();
  if (error) throw error;
  const exam = data as Exam;
  await clearScheduledPush('exam', id);
  if (exam.reminder_at) {
    await scheduleExamReminder(exam.id, userId, exam.title, exam.reminder_at);
  }
  return exam;
}

export async function deleteExam(id: string) {
  await clearScheduledPush('exam', id);
  const { error } = await supabase.from('exams').delete().eq('id', id);
  if (error) throw error;
}

// ─── Goals ───
export async function fetchGoals(userId: string) {
  const { data, error } = await supabase
    .from('goals')
    .select(
      'id, user_id, course_offering_id, title, target_value, current_value, unit, deadline, created_at, updated_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as Goal[];
}

export async function createGoal(userId: string, input: GoalInput) {
  const { data, error } = await supabase.from('goals').insert({ ...input, user_id: userId }).select().single();
  if (error) throw error;
  return data as Goal;
}

export async function updateGoal(id: string, input: Partial<GoalInput>) {
  const { data, error } = await supabase.from('goals').update(input).eq('id', id).select().single();
  if (error) throw error;
  return data as Goal;
}

export async function deleteGoal(id: string) {
  const { error } = await supabase.from('goals').delete().eq('id', id);
  if (error) throw error;
}

export async function createStudySession(
  userId: string,
  durationSeconds: number,
  courseId?: string | null,
  courseOfferingId?: string | null
) {
  const ended = new Date();
  const started = new Date(ended.getTime() - durationSeconds * 1000);
  const payload = {
    user_id: userId,
    course_id: courseId ?? null,
    course_offering_id: courseOfferingId ?? null,
    duration_seconds: durationSeconds,
    started_at: started.toISOString(),
    ended_at: ended.toISOString(),
  };
  // Generated DB types may lag schema; course_offering_id is live on study_sessions.
  const { data, error } = await supabase.from('study_sessions').insert(payload as never).select().single();
  if (error) throw error;
  return data as StudySession;
}

export async function fetchStudySessions(userId: string, days = 30) {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const { data, error } = await supabase
    .from('study_sessions')
    .select('*, courses(name, code)')
    .eq('user_id', userId)
    .gte('started_at', since)
    .order('started_at', { ascending: false });
  if (error) throw error;
  return data as (StudySession & { courses?: { name: string; code: string | null } | null })[];
}

export async function fetchHomeStats(userId: string) {
  const [tasks, goals, sessions] = await Promise.all([
    supabase.from('tasks').select('id, status').eq('user_id', userId),
    supabase.from('goals').select('id, target_value, current_value').eq('user_id', userId),
    supabase
      .from('study_sessions')
      .select('duration_seconds')
      .eq('user_id', userId)
      .gte('started_at', new Date(Date.now() - 7 * 86400000).toISOString()),
  ]);

  const allTasks = tasks.data ?? [];
  const completed = allTasks.filter((t) => t.status === 'completed').length;
  const studySeconds = (sessions.data ?? []).reduce((s, x) => s + x.duration_seconds, 0);
  const goalList = goals.data ?? [];
  const goalProgress =
    goalList.length > 0
      ? Math.round(
          goalList.reduce((s, g) => {
            if (!g.target_value) return s;
            return s + Math.min(100, ((g.current_value ?? 0) / g.target_value) * 100);
          }, 0) / goalList.length
        )
      : 0;

  return {
    tasksCompleted: completed,
    tasksTotal: allTasks.length,
    studyHours: Math.floor(studySeconds / 3600),
    studyMinutes: Math.floor((studySeconds % 3600) / 60),
    goalProgress,
  };
}
