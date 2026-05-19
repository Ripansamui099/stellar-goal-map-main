import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { GoalDialog, type GoalDraft } from "@/components/GoalDialog";
import { formatTarget, statusColor, scoreFor, type GoalRow, type UpdateRow } from "@/lib/goals";
import { getCycle, goalCreationOpen, activeQuarter, type CycleConfig } from "@/lib/cycle";
import { weightedScore } from "@/lib/progress";
import { Plus, Pencil, Send, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/employee/dashboard")({
  component: EmployeeDashboard,
});

function EmployeeDashboard() {
  const { user, profile } = useAuth();
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [updates, setUpdates] = useState<UpdateRow[]>([]);
  const [cycle, setCycle] = useState<CycleConfig | null>(null);
  const [thrust, setThrust] = useState<Record<number, string>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GoalDraft | undefined>(undefined);
  const navigate = useNavigate();

  const load = async () => {
    if (!user) return;
    const [g, u, c, t] = await Promise.all([
      supabase.from("goals").select("*").eq("employee_id", user.id).order("created_at"),
      supabase.from("goal_updates").select("*").eq("updated_by", user.id),
      getCycle(),
      supabase.from("thrust_areas").select("id,name"),
    ]);
    setGoals((g.data ?? []) as GoalRow[]);
    setUpdates((u.data ?? []) as UpdateRow[]);
    setCycle(c);
    setThrust(Object.fromEntries((t.data ?? []).map((x) => [x.id, x.name])));
  };
  useEffect(() => {
    load();
  }, [user]);

  const totalWeight = goals
    .filter((g) => g.status !== "rejected")
    .reduce((s, g) => s + g.weightage, 0);
  const canCreate = goalCreationOpen(cycle);
  const editableGoals = goals.filter((g) => g.status === "draft" || g.status === "rejected");
  const lockedCount = goals.length - editableGoals.length;
  const overallScore = useMemo(() => {
    const approved = goals.filter((g) => g.status === "approved");
    const items = approved.map((g) => {
      const updatesForGoal = updates
        .filter((u) => u.goal_id === g.id)
        .sort((a, b) => (a.year === b.year ? a.quarter.localeCompare(b.quarter) : a.year - b.year));
      const latest = updatesForGoal[updatesForGoal.length - 1];
      return { weightage: g.weightage, score: scoreFor(g, latest) };
    });
    return weightedScore(items);
  }, [goals, updates]);

  const submit = async () => {
    if (totalWeight !== 100) {
      toast.error(`Total weightage must equal 100% (currently ${totalWeight}%)`);
      return;
    }
    if (editableGoals.length === 0) {
      toast.error("Nothing to submit.");
      return;
    }
    if (editableGoals.length > 8) {
      toast.error("Max 8 goals.");
      return;
    }
    const ids = editableGoals.map((g) => g.id);
    const { error } = await supabase
      .from("goals")
      .update({ status: "pending_approval" })
      .in("id", ids);
    if (error) toast.error(error.message);
    else {
      toast.success("Submitted for approval");
      load();
    }
  };

  const removeGoal = async (id: string) => {
    if (!confirm("Delete this goal?")) return;
    const { error } = await supabase.from("goals").delete().eq("id", id);
    if (error) toast.error(error.message);
    else load();
  };

  const openCreate = () => {
    if (goals.length >= 8) {
      toast.error("Max 8 goals allowed");
      return;
    }
    setEditing(undefined);
    setDialogOpen(true);
  };
  const openEdit = (g: GoalRow) => {
    setEditing({
      id: g.id,
      thrust_area_id: g.thrust_area_id,
      title: g.title,
      description: g.description ?? "",
      uom: g.uom,
      target_value: g.target_value,
      target_date: g.target_date,
      weightage: g.weightage,
    });
    setDialogOpen(true);
  };

  const aq = activeQuarter(cycle);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Hi, {profile?.full_name ?? profile?.email}</h1>
          <p className="text-sm text-muted-foreground">
            Manage your goals for cycle {cycle?.current_cycle_year}.
          </p>
        </div>
        <div className="flex gap-2">
          {aq && (
            <Button asChild variant="outline">
              <Link to="/employee/checkins">Q{aq[1]} Check-in</Link>
            </Button>
          )}
          <Button onClick={openCreate} disabled={!canCreate || goals.length >= 8}>
            <Plus className="h-4 w-4 mr-1" /> New Goal
          </Button>
        </div>
      </div>

      {!canCreate && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="pt-4 flex items-start gap-2 text-sm">
            <AlertTriangle className="h-4 w-4 text-warning mt-0.5" />
            <div>
              Goal creation window is closed. Window: <b>{cycle?.goal_creation_start}</b> →{" "}
              <b>{cycle?.goal_creation_end}</b>.
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total weightage</CardDescription>
            <CardTitle className="text-3xl">{totalWeight}%</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={totalWeight} />
            <p className="text-xs text-muted-foreground mt-2">Must equal 100% to submit</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Goals</CardDescription>
            <CardTitle className="text-3xl">
              {goals.length}
              <span className="text-base text-muted-foreground">/8</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {lockedCount} locked · {editableGoals.length} editable
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overall progress</CardDescription>
            <CardTitle className="text-3xl">{overallScore}%</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={overallScore} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>My goals</CardTitle>
          {editableGoals.length > 0 && (
            <Button onClick={submit} disabled={totalWeight !== 100}>
              <Send className="h-4 w-4 mr-1" /> Submit for approval
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {goals.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No goals yet. Click "New Goal" to start.
            </p>
          ) : (
            <div className="space-y-2">
              {goals.map((g) => {
                const isEditable = g.status === "draft" || g.status === "rejected";
                return (
                  <div
                    key={g.id}
                    className="flex items-start gap-3 p-3 border rounded-lg hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{g.title}</span>
                        <Badge variant="outline" className="text-xs">
                          {thrust[g.thrust_area_id] ?? "—"}
                        </Badge>
                        <span className={`text-xs px-2 py-0.5 rounded ${statusColor(g.status)}`}>
                          {g.status.replace("_", " ")}
                        </span>
                        {g.is_shared && <Badge className="text-xs">Shared KPI</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        UoM: {g.uom} · Target: {formatTarget(g)} · Weightage: <b>{g.weightage}%</b>
                      </div>
                      {g.description && (
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                          {g.description}
                        </p>
                      )}
                    </div>
                    {isEditable && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(g)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => removeGoal(g.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {user && (
        <GoalDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          employeeId={user.id}
          initial={editing}
          onSaved={load}
        />
      )}
    </div>
  );
}
