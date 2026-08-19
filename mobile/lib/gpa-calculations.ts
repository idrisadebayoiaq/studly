import type { GradingScaleBand, ResultItemInput } from '@/types/results';

export function lookupGrade(score: number, bands: GradingScaleBand[]) {
  if (!Number.isFinite(score)) return null;
  return (
    [...bands]
      .sort((a, b) => b.min_score - a.min_score)
      .find((band) => score >= band.min_score && score <= band.max_score) ?? null
  );
}

export function calculateWeightedGPA(
  items: Pick<ResultItemInput, 'credit_units' | 'score'>[],
  bands: GradingScaleBand[]
) {
  const calculated = items.map((item) => ({
    credits: Number(item.credit_units),
    band: lookupGrade(Number(item.score), bands),
  }));
  const totalCredits = calculated.reduce(
    (sum, item) => sum + (item.band && item.credits > 0 ? item.credits : 0),
    0
  );
  const totalQualityPoints = calculated.reduce(
    (sum, item) => sum + (item.band && item.credits > 0 ? item.credits * item.band.grade_points : 0),
    0
  );
  return {
    gpa: totalCredits ? totalQualityPoints / totalCredits : 0,
    totalCredits,
    totalQualityPoints,
  };
}

export function calculateWeightedCGPA(
  semesters: { total_credits: number; total_quality_points: number }[]
) {
  const totalCredits = semesters.reduce((sum, semester) => sum + Number(semester.total_credits), 0);
  const totalQualityPoints = semesters.reduce(
    (sum, semester) => sum + Number(semester.total_quality_points),
    0
  );
  return {
    cgpa: totalCredits ? totalQualityPoints / totalCredits : 0,
    totalCredits,
    totalQualityPoints,
  };
}

export function formatGPA(value: number) {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00';
}
