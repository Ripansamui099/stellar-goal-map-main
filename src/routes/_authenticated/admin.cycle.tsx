import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getCycle, type CycleConfig } from "@/lib/cycle";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/cycle")({
  component: CyclePage,
});

function CyclePage() {
  const [c, setC] = useState<CycleConfig | null>(null);
  useEffect(() => {
    getCycle().then(setC);
  }, []);

  const save = async () => {
    if (!c) return;
    const { error } = await supabase.from("cycle_config").update(c).eq("id", 1);
    if (error) toast.error(error.message);
    else toast.success("Saved");
  };

  if (!c) return <div>Loading…</div>;
  const field = (k: keyof CycleConfig, label: string, type = "date") => (
    <div>
      <Label>{label}</Label>
      <Input
        type={type}
        value={c[k] as string | number}
        onChange={(e) =>
          setC({ ...c, [k]: type === "number" ? Number(e.target.value) : e.target.value })
        }
      />
    </div>
  );

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-2xl font-bold">Cycle Configuration</h1>
      <Card>
        <CardHeader>
          <CardTitle>Windows</CardTitle>
          <CardDescription>
            Goal creation and quarterly windows for the active cycle.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          {field("current_cycle_year", "Year", "number")}
          <div />
          {field("goal_creation_start", "Goal start")}
          {field("goal_creation_end", "Goal end")}
          {field("q1_start", "Q1 start")}
          {field("q1_end", "Q1 end")}
          {field("q2_start", "Q2 start")}
          {field("q2_end", "Q2 end")}
          {field("q3_start", "Q3 start")}
          {field("q3_end", "Q3 end")}
          {field("q4_start", "Q4 start")}
          {field("q4_end", "Q4 end")}
          <div className="col-span-2">
            <Button onClick={save}>Save</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
