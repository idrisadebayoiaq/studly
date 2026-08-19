const assert = require('node:assert/strict');
const { parseTimetableText } = require('../lib/timetable-ocr-parser.js');

const sample = `
Monday
09:00-10:30 CSC101 Introduction to Computing Room LT1
10:45-12:15 MTH102 Calculus Hall A2
Tuesday
2:00pm-3:30pm PHY201 Mechanics Lab B3
Wednesday
08:00 to 09:00 ENG100 Writing
`;

const entries = parseTimetableText(sample, 0.82);
assert.equal(entries.length, 4);
assert.deepEqual(
  entries.map((e) => [e.day_of_week, e.start_time, e.end_time, e.course_code]),
  [
    [1, '09:00', '10:30', 'CSC101'],
    [1, '10:45', '12:15', 'MTH102'],
    [2, '14:00', '15:30', 'PHY201'],
    [3, '08:00', '09:00', 'ENG100'],
  ]
);
assert.equal(entries[0].reminder_minutes, 10);
assert.equal(entries[0].confidence, 0.82);

assert.equal(parseTimetableText('No schedule here', 0.5).length, 0);

const clamped = parseTimetableText('Friday\n1pm-2pm Seminar', 1.5);
assert.equal(clamped[0].confidence, 1);
assert.equal(clamped[0].day_of_week, 5);
assert.equal(clamped[0].start_time, '13:00');
assert.equal(clamped[0].end_time, '14:00');

console.log('timetable-ocr-parser: all deterministic checks passed');
