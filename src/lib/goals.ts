import { progressScore, type Uom } from "@/lib/progress";

export interface GoalRow {
  id: string;
  employee_id: string;
  thrust_area_id: number;
  title: string;
  description: string | null;
  uom: Uom;
  target_value: number | null;
  target_date: string | null;
  weightage: number;
  status: "draft" | "pending_approval" | "approved" | "rejected";
  is_shared: boolean;
  shared_from_goal_id: string | null;
  primary_owner_id: string | null;
}

export interface UpdateRow {
  id: string;
  goal_id: string;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  year: number;
  actual_value: number | null;
  actual_date: string | null;
  status_selection: "Not Started" | "On Track" | "Completed";
  comment: string | null;
  updated_by: string;
}

export function statusColor(s: GoalRow["status"]): string {
  switch (s) {
    case "draft":
      return "bg-muted text-muted-foreground";
    case "pending_approval":
      return "bg-warning/20 text-warning-foreground border border-warning/40";
    case "approved":
      return "bg-success/20 text-success-foreground border border-success/40";
    case "rejected":
      return "bg-destructive/15 text-destructive border border-destructive/30";
  }
}

export function formatTarget(g: GoalRow): string {
  if (g.uom === "zero") return "0";
  if (g.uom === "timeline") return g.target_date ?? "—";
  if (g.uom === "percentage") return `${g.target_value ?? "—"}%`;
  return g.target_value?.toString() ?? "—";
}

export function scoreFor(g: GoalRow, u: UpdateRow | undefined): number {
  if (!u) return 0;
  return progressScore({
    uom: g.uom,
    target_value: g.target_value,
    target_date: g.target_date,
    actual_value: u.actual_value,
    actual_date: u.actual_date,
  });
}
