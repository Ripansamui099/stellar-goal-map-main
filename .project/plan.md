## Goal Setting & Tracking Portal — Build Plan

A role-based goal management portal (employee / manager / admin) with quarterly check-ins, weightage validation, shared goals, audit trail, and reporting. Backend on Lovable Cloud (Postgres + Auth + RLS).

### Scope for v1 (this build)

**Phase 1 — Must-have**
- Auth (email/password + Google) with role-based routing
- Profiles with `role` + `manager_id` hierarchy (role stored in separate `user_roles` table per security best practice)
- Goal CRUD with full client-side validation (weightage sum = 100, ≥10 per goal, max 8, UoM rules)
- Submit → Approve / Return-for-Rework workflow
- Shared / departmental KPI goals (push to multiple employees, primary owner syncs actuals)

**Phase 2 — Must-have**
- Quarterly check-in entry (Q1–Q4) with live progress score computation (4 UoM formulas)
- Manager check-in comments (structured)
- Team check-in completion view
- Cycle window enforcement (frontend + RLS date checks via `cycle_config`)

**Governance — Must-have**
- CSV export of achievement report (manager: team, admin: all)
- Completion dashboard (approval + quarterly update status per employee)
- Audit log (DB trigger on `goals` post-approval) + admin viewer
- Admin: unlock approved goal with reason, edit cycle config, push shared goals

**Not in v1** (good-to-have, deferred): Entra ID SSO, email/Teams notifications, escalation rules engine, analytics charts. Hooks left in schema where relevant.

### Database

Migrations create: enums (`app_role`, `goal_uom`, `goal_status`, `quarter`), tables (`profiles`, `user_roles`, `thrust_areas` seeded, `goals`, `goal_updates`, `checkin_comments`, `audit_logs`, `cycle_config` singleton seeded for current year), `has_role()` SECURITY DEFINER fn, `handle_new_user()` trigger, goal-audit trigger, shared-goal actual-sync trigger. RLS on every table with role + ownership + cycle-window checks.

### Routing

```
/login                       public auth (email+password, Google)
/                            redirect by role
/employee/dashboard          my goals, create/edit, submit, quarterly update
/manager/dashboard           pending approvals, team progress, check-ins
/manager/team/$employeeId    drill into one report
/admin/dashboard             overview + completion
/admin/cycle                 cycle config
/admin/shared-goals          push departmental KPI
/admin/audit                 audit trail
/reports                     export CSV (manager+admin)
```

Role-gated via `_authenticated` layout + per-route `beforeLoad` role check using router context.

### Tech notes

- Server-side data fetching via `createServerFn` + `requireSupabaseAuth` (per stack guidelines)
- Validation with Zod (client) + RLS/triggers (server)
- shadcn/ui components, Tailwind tokens
- CSV export client-side from query result

### Demo data

Seed script (admin can run): creates 1 admin + 1 manager + 2 employee accounts with hierarchy, thrust areas, current cycle config. Demo credentials shown on `/login`.

### Deliverables

Full source + SQL migrations + RLS policies + seeded thrust areas & cycle config + demo accounts.

---

Given the scope, this is a sizeable build (~25–35 files). I'll implement Phase 1 + Phase 2 + Governance in sequence in a single pass. Good-to-haves are excluded from v1 — confirm if you want any pulled in.
