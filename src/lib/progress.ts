// UoM-driven progress score (display only)
export type Uom = "numeric" | "percentage" | "timeline" | "zero";

export interface ProgressInput {
  uom: Uom;
  target_value: number | null;
  target_date: string | null;
  actual_value: number | null;
  actual_date: string | null;
  higher_is_better?: boolean; // default true
}

export function progressScore(i: ProgressInput): number {
  const higherBetter = i.higher_is_better !== false;
  switch (i.uom) {
    case "numeric":
    case "percentage": {
      if (i.actual_value == null || i.target_value == null || i.target_value === 0) return 0;
      const ratio = higherBetter
        ? i.actual_value / i.target_value
        : i.target_value / i.actual_value;
      return Math.max(0, Math.min(100, Math.round(ratio * 100)));
    }
    case "timeline": {
      if (!i.actual_date || !i.target_date) return 0;
      return new Date(i.actual_date) <= new Date(i.target_date) ? 100 : 0;
    }
    case "zero": {
      if (i.actual_value == null) return 0;
      return i.actual_value === 0 ? 100 : 0;
    }
  }
}

export function weightedScore(goals: { weightage: number; score: number }[]): number {
  const total = goals.reduce((s, g) => s + g.weightage, 0);
  if (total === 0) return 0;
  const w = goals.reduce((s, g) => s + g.weightage * g.score, 0);
  return Math.round(w / total);
}
