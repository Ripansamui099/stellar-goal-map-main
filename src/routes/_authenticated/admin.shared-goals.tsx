import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/shared-goals")({
  component: SharedGoalsPage,
});

function SharedGoalsPage() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<
    { id: string; full_name: string | null; email: string }[]
  >([]);
  const [thrust, setThrust] = useState<{ id: number; name: string }[]>([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    thrust_area_id: 1,
    target_value: 100,
    weightage: 20,
  });
  const [recipients, setRecipients] = useState<Set<string>>(new Set());
  const [primary, setPrimary] = useState<string>("");

  useEffect(() => {
    supabase
      .from("profiles")
      .select("id,full_name,email")
      .then(({ data }) => setProfiles(data ?? []));
    supabase
      .from("thrust_areas")
      .select("id,name")
      .then(({ data }) => setThrust(data ?? []));
  }, []);

  const push = async () => {
    if (!user || !primary || recipients.size === 0) {
      toast.error("Pick primary owner & recipients");
      return;
    }
    // Create primary's goal
    const { data: primaryGoal, error: e1 } = await supabase
      .from("goals")
      .insert({
        employee_id: primary,
        thrust_area_id: form.thrust_area_id,
        title: form.title,
        description: form.description,
        uom: "numeric",
        target_value: form.target_value,
        weightage: form.weightage,
        status: "approved",
        is_shared: true,
        primary_owner_id: primary,
      })
      .select()
      .single();
    if (e1 || !primaryGoal) {
      toast.error(e1?.message ?? "Failed");
      return;
    }
    // Create linked goals
    const others = [...recipients].filter((id) => id !== primary);
    if (others.length) {
      const rows = others.map((id) => ({
        employee_id: id,
        thrust_area_id: form.thrust_area_id,
        title: form.title,
        description: form.description,
        uom: "numeric" as const,
        target_value: form.target_value,
        weightage: form.weightage,
        status: "approved" as const,
        is_shared: true,
        shared_from_goal_id: primaryGoal.id,
        primary_owner_id: primary,
      }));
      const { error: e2 } = await supabase.from("goals").insert(rows);
      if (e2) {
        toast.error(e2.message);
        return;
      }
    }
    toast.success(`Pushed to ${recipients.size} employees`);
    setForm({ title: "", description: "", thrust_area_id: 1, target_value: 100, weightage: 20 });
    setRecipients(new Set());
    setPrimary("");
  };

  const toggle = (id: string) => {
    const n = new Set(recipients);
    if (n.has(id)) {
      n.delete(id);
    } else {
      n.add(id);
    }
    setRecipients(n);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold">Push Shared KPI</h1>
      <Card>
        <CardHeader>
          <CardTitle>Goal template</CardTitle>
          <CardDescription>
            Pushed as approved goals. Primary owner's quarterly updates sync to all recipients.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-3">
          <div className="md:col-span-2">
            <Label>Title</Label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Label>Description</Label>
            <Input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div>
            <Label>Thrust area</Label>
            <Select
              value={form.thrust_area_id.toString()}
              onValueChange={(v) => setForm({ ...form, thrust_area_id: Number(v) })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {thrust.map((t) => (
                  <SelectItem key={t.id} value={t.id.toString()}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Target value</Label>
            <Input
              type="number"
              value={form.target_value}
              onChange={(e) => setForm({ ...form, target_value: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label>Weightage (each)</Label>
            <Input
              type="number"
              min={10}
              max={100}
              value={form.weightage}
              onChange={(e) => setForm({ ...form, weightage: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label>Primary owner</Label>
            <Select value={primary} onValueChange={setPrimary}>
              <SelectTrigger>
                <SelectValue placeholder="Select…" />
              </SelectTrigger>
              <SelectContent>
                {profiles.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name ?? p.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Recipients</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-2">
            {profiles.map((p) => (
              <label
                key={p.id}
                className="flex items-center gap-2 border rounded p-2 cursor-pointer hover:bg-accent/40"
              >
                <Checkbox checked={recipients.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                <span className="text-sm">{p.full_name ?? p.email}</span>
              </label>
            ))}
          </div>
          <Button
            className="mt-4"
            onClick={push}
            disabled={!form.title || !primary || recipients.size === 0}
          >
            Push to {recipients.size} employees
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
