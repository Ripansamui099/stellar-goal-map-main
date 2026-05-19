import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { type GoalRow, type UpdateRow, formatTarget, scoreFor } from "@/lib/goals";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/manager/team/$employeeId")({
  component: TeamMemberPage,
});

function TeamMemberPage() {
  const { employeeId } = useParams({ from: "/_authenticated/manager/team/$employeeId" });
  const { user } = useAuth();
  const [member, setMember] = useState<{ full_name: string | null; email: string } | null>(null);
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [updates, setUpdates] = useState<UpdateRow[]>([]);
  const [comments, setComments] = useState<
    Record<string, { id: string; structured_comment: string; created_at: string }[]>
  >({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = async () => {
    const [{ data: prof }, { data: g }] = await Promise.all([
      supabase.from("profiles").select("full_name,email").eq("id", employeeId).maybeSingle(),
      supabase.from("goals").select("*").eq("employee_id", employeeId).eq("status", "approved"),
    ]);
    setMember(prof);
    const goalRows = (g ?? []) as GoalRow[];
    setGoals(goalRows);
    if (goalRows.length) {
      const ids = goalRows.map((x) => x.id);
      const { data: u } = await supabase.from("goal_updates").select("*").in("goal_id", ids);
      const updRows = (u ?? []) as UpdateRow[];
      setUpdates(updRows);
      const updateIds = updRows.map((x) => x.id);
      if (updateIds.length) {
        const { data: c } = await supabase
          .from("checkin_comments")
          .select("*")
          .in("goal_update_id", updateIds);
        const cmap: Record<
          string,
          { id: string; structured_comment: string; created_at: string }[]
        > = {};
        (c ?? []).forEach((row) => {
          (cmap[row.goal_update_id] ??= []).push(row);
        });
        setComments(cmap);
      }
    }
  };
  useEffect(() => {
    load();
  }, [employeeId]);

  const addComment = async (updateId: string) => {
    const text = drafts[updateId]?.trim();
    if (!text || !user) return;
    const { error } = await supabase.from("checkin_comments").insert({
      goal_update_id: updateId,
      manager_id: user.id,
      structured_comment: text,
    });
    if (error) toast.error(error.message);
    else {
      setDrafts({ ...drafts, [updateId]: "" });
      toast.success("Comment added");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          {member?.full_name ?? member?.email ?? "Team member"}
        </h1>
        <p className="text-sm text-muted-foreground">Approved goals & check-in history</p>
      </div>
      {goals.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No approved goals.
          </CardContent>
        </Card>
      )}
      {goals.map((g) => {
        const goalUpdates = updates
          .filter((u) => u.goal_id === g.id)
          .sort((a, b) => a.year - b.year || a.quarter.localeCompare(b.quarter));
        const latest = goalUpdates[goalUpdates.length - 1];
        const score = scoreFor(g, latest);
        return (
          <Card key={g.id}>
            <CardHeader>
              <div className="flex justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-base">{g.title}</CardTitle>
                  <CardDescription>
                    Target: {formatTarget(g)} · Weight: {g.weightage}%
                  </CardDescription>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Latest progress</div>
                  <div className="text-xl font-bold">{score}%</div>
                  <Progress value={score} className="h-1.5 w-32 mt-1" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {goalUpdates.length === 0 ? (
                <p className="text-sm text-muted-foreground">No check-ins yet.</p>
              ) : (
                goalUpdates.map((u) => (
                  <div key={u.id} className="border rounded-lg p-3 space-y-2">
                    <div className="flex justify-between text-sm">
                      <div>
                        <Badge>
                          {u.quarter} {u.year}
                        </Badge>{" "}
                        <span className="ml-2 text-muted-foreground">{u.status_selection}</span>
                      </div>
                      <div className="text-muted-foreground">
                        Actual: {u.actual_value ?? u.actual_date ?? "—"}
                      </div>
                    </div>
                    {u.comment && <p className="text-sm">{u.comment}</p>}
                    <div className="space-y-1">
                      {(comments[u.id] ?? []).map((c) => (
                        <div key={c.id} className="text-xs bg-accent/40 rounded p-2">
                          <b>Manager:</b> {c.structured_comment}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Textarea
                        rows={1}
                        placeholder="Add structured comment…"
                        value={drafts[u.id] ?? ""}
                        onChange={(e) => setDrafts({ ...drafts, [u.id]: e.target.value })}
                      />
                      <Button size="sm" onClick={() => addComment(u.id)}>
                        Post
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
