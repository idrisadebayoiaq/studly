export type ParsedTimetableEntry = {
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  course_code?: string;
  room?: string;
  lecturer?: string;
  reminder_minutes: number;
  confidence: number;
};

const dayMap: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

function normalizeTime(hour: string, minute: string, meridiem?: string) {
  let value = Number(hour);
  const mins = Number(minute || '0');
  if (meridiem?.toLowerCase() === 'pm' && value < 12) value += 12;
  if (meridiem?.toLowerCase() === 'am' && value === 12) value = 0;
  if (value > 23 || mins > 59) return null;
  return `${String(value).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** Deterministic OCR text → draft timetable rows. Keep in sync with Edge Function + .js test mirror. */
export function parseTimetableText(text: string, confidence: number): ParsedTimetableEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const results: ParsedTimetableEntry[] = [];
  let currentDay: number | null = null;

  const timePattern =
    /(\d{1,2})(?::?(\d{2}))?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::?(\d{2}))?\s*(am|pm)?/i;

  for (const line of lines) {
    const lower = line.toLowerCase();
    const dayKey = Object.keys(dayMap).find((day) =>
      new RegExp(`\\b${day}\\b`, 'i').test(lower)
    );
    if (dayKey) currentDay = dayMap[dayKey];

    const match = line.match(timePattern);
    if (!match || currentDay === null) continue;
    const start = normalizeTime(match[1], match[2] || '00', match[3] || match[6]);
    const end = normalizeTime(match[4], match[5] || '00', match[6] || match[3]);
    if (!start || !end || end <= start) continue;

    let description = line
      .replace(match[0], ' ')
      .replace(new RegExp(`\\b(${Object.keys(dayMap).join('|')})\\b`, 'ig'), ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const courseCode = description.match(/\b[A-Z]{2,6}\s?-?\d{2,4}[A-Z]?\b/i)?.[0];
    const roomMatch = description.match(
      /\b(?:room|rm|hall|lab|lt)\s*[:#-]?\s*([A-Z0-9-]{1,12})\b/i
    );
    const room = roomMatch?.[0];
    if (room) description = description.replace(room, ' ').replace(/\s+/g, ' ').trim();
    if (!description) description = courseCode || 'Class';

    results.push({
      day_of_week: currentDay,
      start_time: start,
      end_time: end,
      subject: description.slice(0, 200),
      course_code: courseCode,
      room,
      reminder_minutes: 10,
      confidence: Number(Math.max(0, Math.min(1, confidence)).toFixed(4)),
    });
  }

  return results.slice(0, 200);
}
