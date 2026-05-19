import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/admin/audit")({
  component: AuditPage,
});

interface LogRow {
  id: string;
  goal_id: string | null;
  changed_by: string | null;
  field_changed: string;
  old_value: string | null;
  new_value: string | null;
  reason: string | null;
  created_at: string;
}

function AuditPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [users, setUsers] = useState<Record<string, string>>({});
  const [goals, setGoals] = useState<Record<string, string>>({});
  useEffect(() => {
    (async () => {
      const [{ data: l }, { data: p }, { data: g }] = await Promise.all([
        supabase
          .from("audit_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase.from("profiles").select("id,full_name,email"),
        supabase.from("goals").select("id,title"),
      ]);
      setLogs((l ?? []) as LogRow[]);
      setUsers(Object.fromEntries((p ?? []).map((x) => [x.id, x.full_name ?? x.email])));
      setGoals(Object.fromEntries((g ?? []).map((x) => [x.id, x.title])));
    })();
  }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Audit Trail</h1>
      <Card>
        <CardHeader>
          <CardTitle>Changes to approved goals</CardTitle>
          <CardDescription>Showing last 200 entries.</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No audit entries yet.</p>
          ) : (
            <div className="space-y-2">
              {logs.map((l) => (
                <div key={l.id} className="border rounded p-3 text-sm">
                  <div className="flex justify-between flex-wrap gap-2">
                    <div>
                      <Badge variant="outline">{l.field_changed}</Badge>{" "}
                      <span className="ml-2">{goals[l.goal_id ?? ""] ?? "(deleted goal)"}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(l.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    By {users[l.changed_by ?? ""] ?? "—"}
                  </div>
                  <div className="text-xs mt-1">
                    <span className="line-through text-destructive">{l.old_value ?? "—"}</span> →{" "}
                    <span className="text-success">{l.new_value ?? "—"}</span>
                  </div>
                  {l.reason && <div className="text-xs italic mt-1">Reason: {l.reason}</div>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
