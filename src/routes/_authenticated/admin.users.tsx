import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/users")({
  component: UsersPage,
});

type Role = "employee" | "manager" | "admin";

function UsersPage() {
  const [profiles, setProfiles] = useState<
    { id: string; full_name: string | null; email: string; manager_id: string | null }[]
  >([]);
  const [roles, setRoles] = useState<Record<string, Role[]>>({});

  const load = async () => {
    const [{ data: p }, { data: r }] = await Promise.all([
      supabase.from("profiles").select("id,full_name,email,manager_id").order("email"),
      supabase.from("user_roles").select("user_id,role"),
    ]);
    setProfiles(p ?? []);
    const rmap: Record<string, Role[]> = {};
    (r ?? []).forEach((row) => {
      (rmap[row.user_id] ??= []).push(row.role as Role);
    });
    setRoles(rmap);
  };
  useEffect(() => {
    load();
  }, []);

  const setRole = async (userId: string, newRole: Role) => {
    await supabase.from("user_roles").delete().eq("user_id", userId);
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: newRole });
    if (error) toast.error(error.message);
    else {
      toast.success("Role updated");
      load();
    }
  };

  const setManager = async (userId: string, managerId: string | null) => {
    const { error } = await supabase
      .from("profiles")
      .update({ manager_id: managerId })
      .eq("id", userId);
    if (error) toast.error(error.message);
    else {
      toast.success("Manager assigned");
      load();
    }
  };

  const managers = profiles.filter(
    (p) => roles[p.id]?.includes("manager") || roles[p.id]?.includes("admin"),
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Users & Roles</h1>
      <Card>
        <CardHeader>
          <CardTitle>Team members</CardTitle>
          <CardDescription>Assign roles and reporting lines.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {profiles.map((p) => {
              const role: Role = roles[p.id]?.includes("admin")
                ? "admin"
                : roles[p.id]?.includes("manager")
                  ? "manager"
                  : "employee";
              return (
                <div
                  key={p.id}
                  className="grid grid-cols-1 md:grid-cols-4 items-center gap-2 p-3 border rounded"
                >
                  <div>
                    <div className="font-medium">{p.full_name ?? p.email}</div>
                    <div className="text-xs text-muted-foreground">{p.email}</div>
                  </div>
                  <div>
                    <Badge>{role}</Badge>
                  </div>
                  <Select value={role} onValueChange={(v) => setRole(p.id, v as Role)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employee">Employee</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={p.manager_id ?? "none"}
                    onValueChange={(v) => setManager(p.id, v === "none" ? null : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Manager" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— none —</SelectItem>
                      {managers
                        .filter((m) => m.id !== p.id)
                        .map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.full_name ?? m.email}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
