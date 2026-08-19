import assert from 'node:assert/strict';

const grade = (score, bands) =>
  [...bands].sort((a, b) => b.min - a.min).find((band) => score >= band.min)?.point;
const gpa = (items, bands) => {
  const credits = items.reduce((sum, item) => sum + item.credits, 0);
  return items.reduce((sum, item) => sum + item.credits * grade(item.score, bands), 0) / credits;
};

const fivePoint = [
  { min: 70, point: 5 },
  { min: 60, point: 4 },
  { min: 50, point: 3 },
  { min: 45, point: 2 },
  { min: 40, point: 1 },
  { min: 0, point: 0 },
];
const fourPoint = [
  { min: 80, point: 4 },
  { min: 70, point: 3 },
  { min: 60, point: 2 },
  { min: 50, point: 1 },
  { min: 0, point: 0 },
];

assert.equal(gpa([{ credits: 3, score: 75 }, { credits: 2, score: 60 }], fivePoint), 4.6);
assert.equal(gpa([{ credits: 3, score: 82 }, { credits: 1, score: 55 }], fourPoint), 3.25);
assert.equal(grade(40, fivePoint), 1);
assert.equal(grade(49, fourPoint), 0);
console.log('GPA verification passed for 5.0 and 4.0 scales.');
