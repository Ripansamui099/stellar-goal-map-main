import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { getCycle, activeQuarter, type CycleConfig, type Quarter } from "@/lib/cycle";
import { progressScore } from "@/lib/progress";
import { type GoalRow, type UpdateRow, formatTarget } from "@/lib/goals";
import { toast } from "sonner";
import { Save, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/employee/checkins")({
  component: CheckinsPage,
});

interface DraftMap {
  [goalId: string]: {
    actual_value: number | null;
    actual_date: string | null;
    status_selection: "Not Started" | "On Track" | "Completed";
    comment: string;
  };
}

function CheckinsPage() {
  const { user } = useAuth();
  const [cycle, setCycle] = useState<CycleConfig | null>(null);
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [updates, setUpdates] = useState<UpdateRow[]>([]);
  const [quarter, setQuarter] = useState<Quarter | null>(null);
  const [drafts, setDrafts] = useState<DraftMap>({});

  const load = async () => {
    if (!user) return;
    const c = await getCycle();
    setCycle(c);
    const aq = activeQuarter(c);
    setQuarter(aq);
    const { data: g } = await supabase
      .from("goals")
      .select("*")
      .eq("employee_id", user.id)
      .eq("status", "approved")
      .order("created_at");
    const goalRows = (g ?? []) as GoalRow[];
    setGoals(goalRows);
    if (goalRows.length > 0) {
      const { data: u } = await supabase
        .from("goal_updates")
        .select("*")
        .in(
          "goal_id",
          goalRows.map((x) => x.id),
        );
      const updRows = (u ?? []) as UpdateRow[];
      setUpdates(updRows);
      // pre-fill drafts with current quarter update or latest previous
      const cy = c?.current_cycle_year ?? new Date().getFullYear();
      const next: DraftMap = {};
      goalRows.forEach((goal) => {
        const cur = updRows.find((x) => x.goal_id === goal.id && x.quarter === aq && x.year === cy);
        const prev = updRows
          .filter((x) => x.goal_id === goal.id)
          .sort((a, b) =>
            a.year === b.year ? b.quarter.localeCompare(a.quarter) : b.year - a.year,
          )[0];
        const source = cur ?? prev;
        next[goal.id] = {
          actual_value: source?.actual_value ?? (goal.uom === "zero" ? 0 : null),
          actual_date: source?.actual_date ?? null,
          status_selection: source?.status_selection ?? "Not Started",
          comment: source?.comment ?? "",
        };
      });
      setDrafts(next);
    }
  };
  useEffect(() => {
    load();
  }, [user]);

  const save = async (goal: GoalRow) => {
    if (!user || !quarter || !cycle) return;
    const d = drafts[goal.id];
    if (!d) return;
    const payload = {
      goal_id: goal.id,
      quarter,
      year: cycle.current_cycle_year,
      actual_value: goal.uom === "timeline" ? null : d.actual_value,
      actual_date: goal.uom === "timeline" ? d.actual_date : null,
      status_selection: d.status_selection,
      comment: d.comment || null,
      updated_by: user.id,
    };
    const { error } = await supabase
      .from("goal_updates")
      .upsert(payload, { onConflict: "goal_id,quarter,year" });
    if (error) toast.error(error.message);
    else {
      toast.success(`${goal.title} saved`);
      load();
    }
  };

  const computeScore = (goal: GoalRow) => {
    const d = drafts[goal.id];
    if (!d) return 0;
    return progressScore({
      uom: goal.uom,
      target_value: goal.target_value,
      target_date: goal.target_date,
      actual_value: d.actual_value,
      actual_date: d.actual_date,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quarterly Check-in</h1>
        <p className="text-sm text-muted-foreground">
          {quarter ? (
            <>
              Currently logging{" "}
              <Badge className="ml-1">
                {quarter} {cycle?.current_cycle_year}
              </Badge>
            </>
          ) : (
            "No active quarterly window"
          )}
        </p>
      </div>

      {!quarter && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="pt-4 flex items-start gap-2 text-sm">
            <AlertTriangle className="h-4 w-4 text-warning mt-0.5" />
            <div>You're outside any quarterly update window. Saves will be rejected.</div>
          </CardContent>
        </Card>
      )}

      {goals.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No approved goals to update yet.
          </CardContent>
        </Card>
      )}

      {goals.map((g) => {
        const d = drafts[g.id];
        if (!d) return null;
        const score = computeScore(g);
        return (
          <Card key={g.id}>
            <CardHeader>
              <div className="flex justify-between gap-2 flex-wrap items-start">
                <div>
                  <CardTitle className="text-base">{g.title}</CardTitle>
                  <CardDescription>
                    Target: {formatTarget(g)} · Weightage: {g.weightage}% · UoM: {g.uom}
                  </CardDescription>
                </div>
                <div className="text-right min-w-32">
                  <div className="text-xs text-muted-foreground">Live progress</div>
                  <div className="text-2xl font-bold">{score}%</div>
                  <Progress value={score} className="h-1.5 mt-1" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid md:grid-cols-3 gap-3">
              {g.uom === "timeline" ? (
                <div>
                  <Label>Actual completion date</Label>
                  <Input
                    type="date"
                    value={d.actual_date ?? ""}
                    onChange={(e) =>
                      setDrafts({ ...drafts, [g.id]: { ...d, actual_date: e.target.value } })
                    }
                  />
                </div>
              ) : g.uom === "zero" ? (
                <div>
                  <Label>Actual occurrences</Label>
                  <Input
                    type="number"
                    min={0}
                    value={d.actual_value ?? 0}
                    onChange={(e) =>
                      setDrafts({
                        ...drafts,
                        [g.id]: { ...d, actual_value: Number(e.target.value) },
                      })
                    }
                  />
                </div>
              ) : (
                <div>
                  <Label>Actual value{g.uom === "percentage" ? " (%)" : ""}</Label>
                  <Input
                    type="number"
                    step="any"
                    value={d.actual_value ?? ""}
                    onChange={(e) =>
                      setDrafts({
                        ...drafts,
                        [g.id]: {
                          ...d,
                          actual_value: e.target.value === "" ? null : Number(e.target.value),
                        },
                      })
                    }
                  />
                </div>
              )}
              <div>
                <Label>Status</Label>
                <Select
                  value={d.status_selection}
                  onValueChange={(v) =>
                    setDrafts({
                      ...drafts,
                      [g.id]: {
                        ...d,
                        status_selection: v as "Not Started" | "On Track" | "Completed",
                      },
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Not Started">Not Started</SelectItem>
                    <SelectItem value="On Track">On Track</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-3">
                <Label>Comment</Label>
                <Textarea
                  rows={2}
                  value={d.comment}
                  onChange={(e) =>
                    setDrafts({ ...drafts, [g.id]: { ...d, comment: e.target.value } })
                  }
                />
              </div>
              <div className="md:col-span-3 flex justify-end">
                <Button onClick={() => save(g)} disabled={!quarter}>
                  <Save className="h-4 w-4 mr-1" /> Save
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
