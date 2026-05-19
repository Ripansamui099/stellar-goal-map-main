
-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('employee', 'manager', 'admin');
CREATE TYPE public.goal_uom AS ENUM ('numeric', 'percentage', 'timeline', 'zero');
CREATE TYPE public.goal_status AS ENUM ('draft', 'pending_approval', 'approved', 'rejected');
CREATE TYPE public.quarter AS ENUM ('Q1', 'Q2', 'Q3', 'Q4');

-- ============ UTIL TRIGGER FN ============
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  manager_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ USER_ROLES ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- has_role security definer
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

-- get manager_id helper (security definer to avoid recursive policy)
CREATE OR REPLACE FUNCTION public.get_manager_id(_user_id UUID)
RETURNS UUID LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT manager_id FROM public.profiles WHERE id = _user_id;
$$;

-- is_manager_of helper
CREATE OR REPLACE FUNCTION public.is_manager_of(_manager UUID, _employee UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _employee AND manager_id = _manager);
$$;

-- profiles policies
CREATE POLICY "users_view_own_profile" ON public.profiles FOR SELECT
  USING (auth.uid() = id);
CREATE POLICY "managers_view_team_profile" ON public.profiles FOR SELECT
  USING (manager_id = auth.uid());
CREATE POLICY "admins_view_all_profiles" ON public.profiles FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "users_update_own_profile" ON public.profiles FOR UPDATE
  USING (auth.uid() = id);
CREATE POLICY "admins_update_profiles" ON public.profiles FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins_insert_profiles" ON public.profiles FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- user_roles policies
CREATE POLICY "users_view_own_roles" ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "admins_manage_roles" ON public.user_roles FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- new user trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'employee');
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ THRUST_AREAS ============
CREATE TABLE public.thrust_areas (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.thrust_areas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated_read_thrust" ON public.thrust_areas FOR SELECT
  USING (auth.uid() IS NOT NULL);
CREATE POLICY "admin_manage_thrust" ON public.thrust_areas FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.thrust_areas (name) VALUES
  ('Revenue Growth'),
  ('Customer Satisfaction'),
  ('Operational Excellence'),
  ('Innovation'),
  ('People & Culture');

-- ============ GOALS ============
CREATE TABLE public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  thrust_area_id INT NOT NULL REFERENCES public.thrust_areas(id),
  title TEXT NOT NULL,
  description TEXT,
  uom public.goal_uom NOT NULL,
  target_value DOUBLE PRECISION,
  target_date DATE,
  weightage INT NOT NULL CHECK (weightage >= 10 AND weightage <= 100),
  status public.goal_status NOT NULL DEFAULT 'draft',
  is_shared BOOLEAN NOT NULL DEFAULT false,
  shared_from_goal_id UUID REFERENCES public.goals(id) ON DELETE SET NULL,
  primary_owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_goals_updated BEFORE UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_goals_employee ON public.goals(employee_id);
CREATE INDEX idx_goals_status ON public.goals(status);
CREATE INDEX idx_goals_shared_from ON public.goals(shared_from_goal_id);

-- goals policies
CREATE POLICY "employees_view_own_goals" ON public.goals FOR SELECT
  USING (auth.uid() = employee_id);
CREATE POLICY "managers_view_team_goals" ON public.goals FOR SELECT
  USING (public.is_manager_of(auth.uid(), employee_id));
CREATE POLICY "admins_view_all_goals" ON public.goals FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "employees_insert_own_goals" ON public.goals FOR INSERT
  WITH CHECK (auth.uid() = employee_id AND status = 'draft');
CREATE POLICY "admins_insert_goals" ON public.goals FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "managers_insert_team_goals" ON public.goals FOR INSERT
  WITH CHECK (public.is_manager_of(auth.uid(), employee_id));

CREATE POLICY "employees_update_own_draft" ON public.goals FOR UPDATE
  USING (auth.uid() = employee_id AND status IN ('draft', 'rejected'));
CREATE POLICY "managers_update_team_goals" ON public.goals FOR UPDATE
  USING (public.is_manager_of(auth.uid(), employee_id));
CREATE POLICY "admins_update_goals" ON public.goals FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "employees_delete_own_draft" ON public.goals FOR DELETE
  USING (auth.uid() = employee_id AND status = 'draft');
CREATE POLICY "admins_delete_goals" ON public.goals FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));

-- ============ GOAL_UPDATES ============
CREATE TABLE public.goal_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  quarter public.quarter NOT NULL,
  year INT NOT NULL,
  actual_value DOUBLE PRECISION,
  actual_date DATE,
  status_selection TEXT NOT NULL CHECK (status_selection IN ('Not Started', 'On Track', 'Completed')),
  comment TEXT,
  updated_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (goal_id, quarter, year)
);
ALTER TABLE public.goal_updates ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_goal_updates_updated BEFORE UPDATE ON public.goal_updates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_goal_updates_goal ON public.goal_updates(goal_id);

CREATE POLICY "employees_view_own_updates" ON public.goal_updates FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.employee_id = auth.uid()));
CREATE POLICY "managers_view_team_updates" ON public.goal_updates FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND public.is_manager_of(auth.uid(), g.employee_id)));
CREATE POLICY "admins_view_all_updates" ON public.goal_updates FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "employees_insert_own_updates" ON public.goal_updates FOR INSERT
  WITH CHECK (
    updated_by = auth.uid() AND
    EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.employee_id = auth.uid() AND g.status = 'approved')
  );
CREATE POLICY "employees_update_own_updates" ON public.goal_updates FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.employee_id = auth.uid()));
CREATE POLICY "admins_manage_updates" ON public.goal_updates FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- shared goal sync trigger: when primary owner posts an update, replicate to linked goals
CREATE OR REPLACE FUNCTION public.sync_shared_goal_updates()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  linked_goal RECORD;
BEGIN
  -- only sync if the updated goal is itself a "source" (has other goals pointing to it)
  FOR linked_goal IN
    SELECT id, employee_id FROM public.goals WHERE shared_from_goal_id = NEW.goal_id
  LOOP
    INSERT INTO public.goal_updates (goal_id, quarter, year, actual_value, actual_date, status_selection, comment, updated_by)
    VALUES (linked_goal.id, NEW.quarter, NEW.year, NEW.actual_value, NEW.actual_date, NEW.status_selection,
            COALESCE(NEW.comment, '') || ' (synced from primary owner)', NEW.updated_by)
    ON CONFLICT (goal_id, quarter, year) DO UPDATE
    SET actual_value = EXCLUDED.actual_value,
        actual_date = EXCLUDED.actual_date,
        status_selection = EXCLUDED.status_selection,
        comment = EXCLUDED.comment,
        updated_at = now();
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_sync_shared_updates
  AFTER INSERT OR UPDATE ON public.goal_updates
  FOR EACH ROW EXECUTE FUNCTION public.sync_shared_goal_updates();

-- ============ CHECKIN_COMMENTS ============
CREATE TABLE public.checkin_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_update_id UUID NOT NULL REFERENCES public.goal_updates(id) ON DELETE CASCADE,
  manager_id UUID NOT NULL REFERENCES public.profiles(id),
  structured_comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.checkin_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "involved_view_comments" ON public.checkin_comments FOR SELECT
  USING (
    manager_id = auth.uid() OR
    public.has_role(auth.uid(), 'admin') OR
    EXISTS (
      SELECT 1 FROM public.goal_updates gu
      JOIN public.goals g ON g.id = gu.goal_id
      WHERE gu.id = goal_update_id AND g.employee_id = auth.uid()
    )
  );
CREATE POLICY "managers_add_comments" ON public.checkin_comments FOR INSERT
  WITH CHECK (
    manager_id = auth.uid() AND (
      public.has_role(auth.uid(), 'admin') OR
      EXISTS (
        SELECT 1 FROM public.goal_updates gu
        JOIN public.goals g ON g.id = gu.goal_id
        WHERE gu.id = goal_update_id AND public.is_manager_of(auth.uid(), g.employee_id)
      )
    )
  );

-- ============ AUDIT_LOGS ============
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID REFERENCES public.goals(id) ON DELETE SET NULL,
  changed_by UUID REFERENCES public.profiles(id),
  field_changed TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins_view_audit" ON public.audit_logs FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "system_insert_audit" ON public.audit_logs FOR INSERT
  WITH CHECK (true);

-- goal audit trigger (only for approved goals)
CREATE OR REPLACE FUNCTION public.audit_goal_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.status = 'approved' THEN
    IF NEW.title IS DISTINCT FROM OLD.title THEN
      INSERT INTO public.audit_logs (goal_id, changed_by, field_changed, old_value, new_value)
      VALUES (NEW.id, auth.uid(), 'title', OLD.title, NEW.title);
    END IF;
    IF NEW.description IS DISTINCT FROM OLD.description THEN
      INSERT INTO public.audit_logs (goal_id, changed_by, field_changed, old_value, new_value)
      VALUES (NEW.id, auth.uid(), 'description', OLD.description, NEW.description);
    END IF;
    IF NEW.target_value IS DISTINCT FROM OLD.target_value THEN
      INSERT INTO public.audit_logs (goal_id, changed_by, field_changed, old_value, new_value)
      VALUES (NEW.id, auth.uid(), 'target_value', OLD.target_value::TEXT, NEW.target_value::TEXT);
    END IF;
    IF NEW.target_date IS DISTINCT FROM OLD.target_date THEN
      INSERT INTO public.audit_logs (goal_id, changed_by, field_changed, old_value, new_value)
      VALUES (NEW.id, auth.uid(), 'target_date', OLD.target_date::TEXT, NEW.target_date::TEXT);
    END IF;
    IF NEW.weightage IS DISTINCT FROM OLD.weightage THEN
      INSERT INTO public.audit_logs (goal_id, changed_by, field_changed, old_value, new_value)
      VALUES (NEW.id, auth.uid(), 'weightage', OLD.weightage::TEXT, NEW.weightage::TEXT);
    END IF;
    IF NEW.thrust_area_id IS DISTINCT FROM OLD.thrust_area_id THEN
      INSERT INTO public.audit_logs (goal_id, changed_by, field_changed, old_value, new_value)
      VALUES (NEW.id, auth.uid(), 'thrust_area_id', OLD.thrust_area_id::TEXT, NEW.thrust_area_id::TEXT);
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.audit_logs (goal_id, changed_by, field_changed, old_value, new_value)
      VALUES (NEW.id, auth.uid(), 'status', OLD.status::TEXT, NEW.status::TEXT);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_audit_goal AFTER UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.audit_goal_changes();

-- ============ CYCLE_CONFIG ============
CREATE TABLE public.cycle_config (
  id INT PRIMARY KEY DEFAULT 1,
  current_cycle_year INT NOT NULL,
  goal_creation_start DATE NOT NULL,
  goal_creation_end DATE NOT NULL,
  q1_start DATE NOT NULL, q1_end DATE NOT NULL,
  q2_start DATE NOT NULL, q2_end DATE NOT NULL,
  q3_start DATE NOT NULL, q3_end DATE NOT NULL,
  q4_start DATE NOT NULL, q4_end DATE NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT singleton CHECK (id = 1)
);
ALTER TABLE public.cycle_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated_read_cycle" ON public.cycle_config FOR SELECT
  USING (auth.uid() IS NOT NULL);
CREATE POLICY "admin_manage_cycle" ON public.cycle_config FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.cycle_config (
  id, current_cycle_year,
  goal_creation_start, goal_creation_end,
  q1_start, q1_end, q2_start, q2_end, q3_start, q3_end, q4_start, q4_end
) VALUES (
  1, EXTRACT(YEAR FROM CURRENT_DATE)::INT,
  (EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-05-01')::DATE,
  (EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-06-30')::DATE,
  (EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-07-01')::DATE,
  (EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-07-31')::DATE,
  (EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-10-01')::DATE,
  (EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-10-31')::DATE,
  ((EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1)::TEXT || '-01-01')::DATE,
  ((EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1)::TEXT || '-01-31')::DATE,
  ((EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1)::TEXT || '-03-01')::DATE,
  ((EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1)::TEXT || '-04-30')::DATE
);
