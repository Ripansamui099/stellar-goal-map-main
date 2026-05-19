import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

type Uom = "numeric" | "percentage" | "timeline" | "zero";

export interface GoalDraft {
  id?: string;
  thrust_area_id: number | null;
  title: string;
  description: string;
  uom: Uom;
  target_value: number | null;
  target_date: string | null;
  weightage: number;
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  employeeId: string;
  initial?: GoalDraft;
  onSaved: () => void;
  /** when editing as manager/admin, allow even when not in draft */
  managerEdit?: boolean;
  reasonRequired?: boolean;
}

export function GoalDialog({ open, onOpenChange, employeeId, initial, onSaved }: Props) {
  const [thrustAreas, setThrustAreas] = useState<{ id: number; name: string }[]>([]);
  const [g, setG] = useState<GoalDraft>(
    initial ?? {
      thrust_area_id: null,
      title: "",
      description: "",
      uom: "numeric",
      target_value: null,
      target_date: null,
      weightage: 10,
    },
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open)
      supabase
        .from("thrust_areas")
        .select("id,name")
        .order("id")
        .then(({ data }) => setThrustAreas(data ?? []));
  }, [open]);
  useEffect(() => {
    if (initial) setG(initial);
  }, [initial]);

  const validate = (): string | null => {
    if (!g.title.trim()) return "Title is required";
    if (!g.thrust_area_id) return "Pick a thrust area";
    if (g.weightage < 10 || g.weightage > 100) return "Weightage must be between 10 and 100";
    if (g.uom === "timeline" && !g.target_date) return "Pick a target date";
    if (
      (g.uom === "numeric" || g.uom === "percentage") &&
      (g.target_value == null || isNaN(g.target_value))
    )
      return "Target value required";
    return null;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) {
      toast.error(err);
      return;
    }
    setBusy(true);
    const payload = {
      employee_id: employeeId,
      thrust_area_id: g.thrust_area_id!,
      title: g.title.trim(),
      description: g.description.trim() || null,
      uom: g.uom,
      target_value: g.uom === "zero" ? 0 : g.uom === "timeline" ? null : g.target_value,
      target_date: g.uom === "timeline" ? g.target_date : null,
      weightage: g.weightage,
    };
    const result = g.id
      ? await supabase.from("goals").update(payload).eq("id", g.id)
      : await supabase.from("goals").insert({ ...payload, status: "draft" });
    setBusy(false);
    if (result.error) {
      toast.error(result.error.message);
      return;
    }
    toast.success(g.id ? "Goal updated" : "Goal created");
    onOpenChange(false);
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{g.id ? "Edit goal" : "New goal"}</DialogTitle>
          <DialogDescription>Define a measurable outcome with a clear target.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <Label>Thrust area</Label>
            <Select
              value={g.thrust_area_id?.toString() ?? ""}
              onValueChange={(v) => setG({ ...g, thrust_area_id: Number(v) })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select…" />
              </SelectTrigger>
              <SelectContent>
                {thrustAreas.map((t) => (
                  <SelectItem key={t.id} value={t.id.toString()}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Title</Label>
            <Input value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              rows={3}
              value={g.description}
              onChange={(e) => setG({ ...g, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Unit of measure</Label>
              <Select
                value={g.uom}
                onValueChange={(v) =>
                  setG({ ...g, uom: v as Uom, target_value: v === "zero" ? 0 : g.target_value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="numeric">Numeric</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                  <SelectItem value="timeline">Timeline (date)</SelectItem>
                  <SelectItem value="zero">Zero target</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Weightage (%)</Label>
              <Input
                type="number"
                min={10}
                max={100}
                value={g.weightage}
                onChange={(e) => setG({ ...g, weightage: Number(e.target.value) })}
              />
            </div>
          </div>
          {(g.uom === "numeric" || g.uom === "percentage") && (
            <div>
              <Label>Target value{g.uom === "percentage" ? " (%)" : ""}</Label>
              <Input
                type="number"
                step="any"
                value={g.target_value ?? ""}
                onChange={(e) =>
                  setG({
                    ...g,
                    target_value: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </div>
          )}
          {g.uom === "timeline" && (
            <div>
              <Label>Target date</Label>
              <Input
                type="date"
                value={g.target_date ?? ""}
                onChange={(e) => setG({ ...g, target_date: e.target.value })}
              />
            </div>
          )}
          {g.uom === "zero" && (
            <p className="text-xs text-muted-foreground">
              Target is fixed at 0. Achievement = actual is 0.
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
