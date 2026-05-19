import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { type GoalRow, statusColor, formatTarget } from "@/lib/goals";
import { getCycle, activeQuarter, type CycleConfig } from "@/lib/cycle";
import { Check, X, Pencil, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/manager/dashboard")({
  component: ManagerDashboard,
});

interface TeamMember {
  id: string;
  full_name: string | null;
  email: string;
}

function ManagerDashboard() {
  const { user } = useAuth();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [pending, setPending] = useState<GoalRow[]>([]);
  const [thrust, setThrust] = useState<Record<number, string>>({});
  const [editGoal, setEditGoal] = useState<GoalRow | null>(null);
  const [editVals, setEditVals] = useState<{
    title: string;
    description: string;
    weightage: number;
    target_value: number | null;
    target_date: string | null;
    thrust_area_id: number;
    reason: string;
  }>({
    title: "",
    description: "",
    weightage: 10,
    target_value: null,
    target_date: null,
    thrust_area_id: 1,
    reason: "",
  });
  const [cycle, setCycle] = useState<CycleConfig | null>(null);
  const [thrustOptions, setThrustOptions] = useState<{ id: number; name: string }[]>([]);
  const [completionData, setCompletionData] = useState<
    Record<string, { approved: number; total: number; checkin: boolean }>
  >({});

  const load = async () => {
    if (!user) return;
    const c = await getCycle();
    setCycle(c);
    const aq = activeQuarter(c);
    const [{ data: members }, { data: t }] = await Promise.all([
      supabase.from("profiles").select("id,full_name,email").eq("manager_id", user.id),
      supabase.from("thrust_areas").select("id,name"),
    ]);
    const m = (members ?? []) as TeamMember[];
    setTeam(m);
    setThrustOptions(t ?? []);
    setThrust(Object.fromEntries((t ?? []).map((x) => [x.id, x.name])));

    if (m.length > 0) {
      const ids = m.map((x) => x.id);
      const [{ data: pg }, { data: allGoals }] = await Promise.all([
        supabase.from("goals").select("*").in("employee_id", ids).eq("status", "pending_approval"),
        supabase.from("goals").select("id,employee_id,status").in("employee_id", ids),
      ]);
      setPending((pg ?? []) as GoalRow[]);

      const comp: Record<string, { approved: number; total: number; checkin: boolean }> = {};
      m.forEach((mb) => {
        comp[mb.id] = { approved: 0, total: 0, checkin: false };
      });
      (allGoals ?? []).forEach((g) => {
        const row = comp[g.employee_id];
        if (row) {
          row.total++;
          if (g.status === "approved") row.approved++;
        }
      });

      if (aq && c) {
        const approvedIds = (allGoals ?? [])
          .filter((g) => g.status === "approved")
          .map((g) => g.id);
        if (approvedIds.length) {
          const { data: ups } = await supabase
            .from("goal_updates")
            .select("goal_id,quarter,year")
            .in("goal_id", approvedIds)
            .eq("quarter", aq)
            .eq("year", c.current_cycle_year);
          const goalToEmp = Object.fromEntries((allGoals ?? []).map((g) => [g.id, g.employee_id]));
          (ups ?? []).forEach((u) => {
            const emp = goalToEmp[u.goal_id];
            if (emp && comp[emp]) comp[emp].checkin = true;
          });
        }
      }
      setCompletionData(comp);
    }
  };
  useEffect(() => {
    load();
  }, [user]);

  const openEdit = (g: GoalRow) => {
    setEditGoal(g);
    setEditVals({
      title: g.title,
      description: g.description ?? "",
      weightage: g.weightage,
      target_value: g.target_value,
      target_date: g.target_date,
      thrust_area_id: g.thrust_area_id,
      reason: "",
    });
  };

  const approve = async (g: GoalRow) => {
    // optional inline-edit then approve
    let payload: Partial<GoalRow> = { status: "approved" };
    if (editGoal?.id === g.id) {
      payload = {
        ...payload,
        title: editVals.title,
        description: editVals.description,
        weightage: editVals.weightage,
        target_value: editVals.target_value,
        target_date: editVals.target_date,
        thrust_area_id: editVals.thrust_area_id,
      };
    }
    const { error } = await supabase.from("goals").update(payload).eq("id", g.id);
    if (error) toast.error(error.message);
    else {
      toast.success("Approved");
      setEditGoal(null);
      load();
    }
  };

  const rework = async (g: GoalRow) => {
    const { error } = await supabase.from("goals").update({ status: "draft" }).eq("id", g.id);
    if (error) toast.error(error.message);
    else {
      toast.success("Sent back to employee");
      load();
    }
  };

  const aq = activeQuarter(cycle);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Manager Dashboard</h1>
        <p className="text-sm text-muted-foreground">Review approvals and team check-ins.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pending approvals ({pending.length})</CardTitle>
          <CardDescription>
            Approve or send back for rework. Inline-edit fields if needed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">Nothing to approve right now.</p>
          ) : (
            <div className="space-y-3">
              {pending.map((g) => {
                const member = team.find((m) => m.id === g.employee_id);
                return (
                  <div key={g.id} className="border rounded-lg p-3">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <div className="font-medium">
                          {g.title}{" "}
                          <Badge variant="outline" className="ml-1">
                            {thrust[g.thrust_area_id]}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {member?.full_name ?? member?.email} · Target: {formatTarget(g)} · Weight:{" "}
                          {g.weightage}%
                        </div>
                        {g.description && <p className="text-sm mt-1">{g.description}</p>}
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEdit(g)}>
                          <Pencil className="h-3 w-3 mr-1" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => rework(g)}>
                          <X className="h-3 w-3 mr-1" /> Rework
                        </Button>
                        <Button size="sm" onClick={() => approve(g)}>
                          <Check className="h-3 w-3 mr-1" /> Approve
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Team status</CardTitle>
          <CardDescription>
            {aq ? `Showing ${aq} check-in completion` : "No active quarter"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {team.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No direct reports yet. Admin can assign team members on the Users page.
            </p>
          ) : (
            <div className="space-y-2">
              {team.map((m) => {
                const c = completionData[m.id] ?? { approved: 0, total: 0, checkin: false };
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 p-3 border rounded-lg"
                  >
                    <div>
                      <div className="font-medium">{m.full_name ?? m.email}</div>
                      <div className="text-xs text-muted-foreground">
                        {c.approved} approved · {c.total} total goals
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {aq &&
                        (c.checkin ? (
                          <span className="text-xs text-success flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> {aq} done
                          </span>
                        ) : (
                          <span className="text-xs text-warning flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {aq} pending
                          </span>
                        ))}
                      <Button size="sm" variant="outline" asChild>
                        <Link to="/manager/team/$employeeId" params={{ employeeId: m.id }}>
                          Open
                        </Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={editGoal !== null} onOpenChange={(o) => !o && setEditGoal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit & approve</DialogTitle>
          </DialogHeader>
          {editGoal && (
            <div className="space-y-3">
              <div>
                <Label>Title</Label>
                <Input
                  value={editVals.title}
                  onChange={(e) => setEditVals({ ...editVals, title: e.target.value })}
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  rows={2}
                  value={editVals.description}
                  onChange={(e) => setEditVals({ ...editVals, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Weightage</Label>
                  <Input
                    type="number"
                    min={10}
                    max={100}
                    value={editVals.weightage}
                    onChange={(e) =>
                      setEditVals({ ...editVals, weightage: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label>Thrust area</Label>
                  <Select
                    value={editVals.thrust_area_id.toString()}
                    onValueChange={(v) => setEditVals({ ...editVals, thrust_area_id: Number(v) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {thrustOptions.map((t) => (
                        <SelectItem key={t.id} value={t.id.toString()}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {editGoal.uom !== "zero" && editGoal.uom !== "timeline" && (
                <div>
                  <Label>Target value</Label>
                  <Input
                    type="number"
                    step="any"
                    value={editVals.target_value ?? ""}
                    onChange={(e) =>
                      setEditVals({
                        ...editVals,
                        target_value: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </div>
              )}
              {editGoal.uom === "timeline" && (
                <div>
                  <Label>Target date</Label>
                  <Input
                    type="date"
                    value={editVals.target_date ?? ""}
                    onChange={(e) => setEditVals({ ...editVals, target_date: e.target.value })}
                  />
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditGoal(null)}>
              Cancel
            </Button>
            <Button onClick={() => editGoal && approve(editGoal)}>Save & approve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
