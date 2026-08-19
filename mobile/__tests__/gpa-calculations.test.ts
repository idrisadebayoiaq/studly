import { lookupGrade, calculateWeightedGPA, calculateWeightedCGPA, formatGPA } from '@/lib/gpa-calculations';

const bands = [
  { id: '1', scale_id: 's', grade_letter: 'A', min_score: 70, max_score: 100, grade_points: 5.0, created_at: '' },
  { id: '2', scale_id: 's', grade_letter: 'B', min_score: 60, max_score: 69, grade_points: 4.0, created_at: '' },
  { id: '3', scale_id: 's', grade_letter: 'C', min_score: 50, max_score: 59, grade_points: 3.0, created_at: '' },
  { id: '4', scale_id: 's', grade_letter: 'D', min_score: 45, max_score: 49, grade_points: 2.0, created_at: '' },
  { id: '5', scale_id: 's', grade_letter: 'F', min_score: 0, max_score: 44, grade_points: 0.0, created_at: '' },
];

describe('lookupGrade', () => {
  it('returns the matching band for a score', () => {
    expect(lookupGrade(75, bands)?.grade_letter).toBe('A');
    expect(lookupGrade(65, bands)?.grade_letter).toBe('B');
    expect(lookupGrade(55, bands)?.grade_letter).toBe('C');
    expect(lookupGrade(47, bands)?.grade_letter).toBe('D');
    expect(lookupGrade(30, bands)?.grade_letter).toBe('F');
  });

  it('returns null for NaN', () => {
    expect(lookupGrade(NaN, bands)).toBeNull();
  });

  it('handles boundary scores', () => {
    expect(lookupGrade(70, bands)?.grade_letter).toBe('A');
    expect(lookupGrade(69, bands)?.grade_letter).toBe('B');
  });
});

describe('calculateWeightedGPA', () => {
  it('calculates correctly for multiple courses', () => {
    const items = [
      { credit_units: 3, score: 75 },
      { credit_units: 4, score: 55 },
      { credit_units: 2, score: 30 },
    ];
    const result = calculateWeightedGPA(items, bands);
    // (3*5 + 4*3 + 2*0) / (3+4+2) = 27/9 = 3.0
    expect(result.gpa).toBeCloseTo(3.0, 2);
    expect(result.totalCredits).toBe(9);
  });

  it('returns 0 for empty items', () => {
    const result = calculateWeightedGPA([], bands);
    expect(result.gpa).toBe(0);
    expect(result.totalCredits).toBe(0);
  });
});

describe('calculateWeightedCGPA', () => {
  it('combines semesters correctly', () => {
    const semesters = [
      { total_credits: 15, total_quality_points: 60 },
      { total_credits: 18, total_quality_points: 63 },
    ];
    const result = calculateWeightedCGPA(semesters);
    expect(result.cgpa).toBeCloseTo(123 / 33, 2);
    expect(result.totalCredits).toBe(33);
  });

  it('returns 0 for empty semesters', () => {
    expect(calculateWeightedCGPA([]).cgpa).toBe(0);
  });
});

describe('formatGPA', () => {
  it('formats to 2 decimal places', () => {
    expect(formatGPA(3.6667)).toBe('3.67');
    expect(formatGPA(4)).toBe('4.00');
  });

  it('handles non-finite values', () => {
    expect(formatGPA(Infinity)).toBe('0.00');
    expect(formatGPA(NaN)).toBe('0.00');
  });
});
