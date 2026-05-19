import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getCycle, activeQuarter, type CycleConfig } from "@/lib/cycle";
import { CheckCircle2, Circle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/dashboard")({
  component: AdminDashboard,
});

function AdminDashboard() {
  const [cycle, setCycle] = useState<CycleConfig | null>(null);
  const [rows, setRows] = useState<
    { id: string; name: string; approved: number; total: number; checkin: boolean }[]
  >([]);

  useEffect(() => {
    (async () => {
      const c = await getCycle();
      setCycle(c);
      const aq = activeQuarter(c);
      const { data: profiles } = await supabase.from("profiles").select("id,full_name,email");
      const { data: goals } = await supabase.from("goals").select("id,employee_id,status");
      const approvedIds = (goals ?? []).filter((g) => g.status === "approved").map((g) => g.id);
      let updByEmp: Set<string> = new Set();
      if (aq && c && approvedIds.length) {
        const { data: ups } = await supabase
          .from("goal_updates")
          .select("goal_id")
          .in("goal_id", approvedIds)
          .eq("quarter", aq)
          .eq("year", c.current_cycle_year);
        const goalToEmp = Object.fromEntries((goals ?? []).map((g) => [g.id, g.employee_id]));
        updByEmp = new Set((ups ?? []).map((u) => goalToEmp[u.goal_id]).filter(Boolean));
      }
      const r = (profiles ?? []).map((p) => {
        const my = (goals ?? []).filter((g) => g.employee_id === p.id);
        return {
          id: p.id,
          name: p.full_name ?? p.email,
          approved: my.filter((g) => g.status === "approved").length,
          total: my.length,
          checkin: updByEmp.has(p.id),
        };
      });
      setRows(r);
    })();
  }, []);

  const aq = activeQuarter(cycle);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Overview</h1>
        <p className="text-sm text-muted-foreground">
          Cycle {cycle?.current_cycle_year} {aq && <Badge className="ml-2">{aq} active</Badge>}
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Completion</CardTitle>
          <CardDescription>Per-employee approval & check-in status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium">{r.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.approved}/{r.total} goals approved
                  </div>
                </div>
                <div className="flex gap-4 text-sm">
                  <span className="flex items-center gap-1">
                    {r.approved > 0 ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground" />
                    )}{" "}
                    Goals
                  </span>
                  {aq && (
                    <span className="flex items-center gap-1">
                      {r.checkin ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground" />
                      )}{" "}
                      {aq}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
