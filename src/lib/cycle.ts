import { supabase } from "@/integrations/supabase/client";

export interface CycleConfig {
  id: number;
  current_cycle_year: number;
  goal_creation_start: string;
  goal_creation_end: string;
  q1_start: string;
  q1_end: string;
  q2_start: string;
  q2_end: string;
  q3_start: string;
  q3_end: string;
  q4_start: string;
  q4_end: string;
}

export type Quarter = "Q1" | "Q2" | "Q3" | "Q4";

export async function getCycle(): Promise<CycleConfig | null> {
  const { data } = await supabase.from("cycle_config").select("*").eq("id", 1).maybeSingle();
  return data as CycleConfig | null;
}

export function isWithin(today: Date, start: string, end: string): boolean {
  const t = today.getTime();
  return t >= new Date(start).getTime() && t <= new Date(end + "T23:59:59").getTime();
}

export function goalCreationOpen(c: CycleConfig | null, today = new Date()): boolean {
  if (!c) return false;
  return isWithin(today, c.goal_creation_start, c.goal_creation_end);
}

export function activeQuarter(c: CycleConfig | null, today = new Date()): Quarter | null {
  if (!c) return null;
  if (isWithin(today, c.q1_start, c.q1_end)) return "Q1";
  if (isWithin(today, c.q2_start, c.q2_end)) return "Q2";
  if (isWithin(today, c.q3_start, c.q3_end)) return "Q3";
  if (isWithin(today, c.q4_start, c.q4_end)) return "Q4";
  return null;
}

export function quarterWindow(c: CycleConfig, q: Quarter): { start: string; end: string } {
  return {
    start: c[`${q.toLowerCase()}_start` as keyof CycleConfig] as string,
    end: c[`${q.toLowerCase()}_end` as keyof CycleConfig] as string,
  };
}
