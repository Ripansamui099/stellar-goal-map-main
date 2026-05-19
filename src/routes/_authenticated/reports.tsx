import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { progressScore } from "@/lib/progress";
import type { GoalRow, UpdateRow } from "@/lib/goals";

export const Route = createFileRoute("/_authenticated/reports")({
  component: ReportsPage,
});

function toCsv(rows: (string | number | null)[][]): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = v == null ? "" : String(v);
          return s.includes(",") || s.includes('"') || s.includes("\n")
            ? `"${s.replace(/"/g, '""')}"`
            : s;
        })
        .join(","),
    )
    .join("\n");
}

function ReportsPage() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    supabase
      .from("goals")
      .select("id", { count: "exact", head: true })
      .then(({ count }) => setCount(count ?? 0));
  }, []);

  const exportCsv = async () => {
    const [
      { data: goals },
      { data: updates },
      { data: profiles },
      { data: thrust },
      { data: comments },
    ] = await Promise.all([
      supabase.from("goals").select("*"),
      supabase.from("goal_updates").select("*"),
      supabase.from("profiles").select("id,full_name,email"),
      supabase.from("thrust_areas").select("id,name"),
      supabase.from("checkin_comments").select("*"),
    ]);
    const pmap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.full_name ?? p.email]));
    const tmap = Object.fromEntries((thrust ?? []).map((t) => [t.id, t.name]));
    const rows: (string | number | null)[][] = [
      [
        "Employee",
        "Thrust Area",
        "Goal",
        "UoM",
        "Target",
        "Weightage",
        "Status",
        "Q1 Actual",
        "Q1 Score",
        "Q2 Actual",
        "Q2 Score",
        "Q3 Actual",
        "Q3 Score",
        "Q4 Actual",
        "Q4 Score",
        "Comments",
      ],
    ];
    (goals ?? []).forEach((g) => {
      const goal = g as GoalRow;
      const ups = (updates ?? []).filter((u) => u.goal_id === goal.id) as UpdateRow[];
      const byQ: Record<string, UpdateRow | undefined> = {
        Q1: ups.find((u) => u.quarter === "Q1"),
        Q2: ups.find((u) => u.quarter === "Q2"),
        Q3: ups.find((u) => u.quarter === "Q3"),
        Q4: ups.find((u) => u.quarter === "Q4"),
      };
      const score = (u: UpdateRow | undefined) =>
        u
          ? progressScore({
              uom: goal.uom,
              target_value: goal.target_value,
              target_date: goal.target_date,
              actual_value: u.actual_value,
              actual_date: u.actual_date,
            })
          : "";
      const actual = (u: UpdateRow | undefined) =>
        u ? (u.actual_value ?? u.actual_date ?? "") : "";
      const cms = (comments ?? [])
        .filter((c) => ups.some((u) => u.id === c.goal_update_id))
        .map((c) => c.structured_comment)
        .join(" | ");
      rows.push([
        pmap[goal.employee_id] ?? "",
        tmap[goal.thrust_area_id] ?? "",
        goal.title,
        goal.uom,
        goal.target_value ?? goal.target_date ?? "",
        goal.weightage,
        goal.status,
        actual(byQ.Q1),
        score(byQ.Q1),
        actual(byQ.Q2),
        score(byQ.Q2),
        actual(byQ.Q3),
        score(byQ.Q3),
        actual(byQ.Q4),
        score(byQ.Q4),
        cms,
      ]);
    });
    const csv = toCsv(rows);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `goal-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-2xl font-bold">Reports</h1>
      <Card>
        <CardHeader>
          <CardTitle>Achievement export</CardTitle>
          <CardDescription>{count} goals visible to you. Export to CSV.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={exportCsv}>
            <Download className="h-4 w-4 mr-1" /> Download CSV
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
