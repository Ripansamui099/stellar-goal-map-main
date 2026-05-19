import { createFileRoute, Outlet, useNavigate, Link, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Target, LogOut } from "lucide-react";

export const Route = createFileRoute("/_authenticated")({
  component: AuthedLayout,
});

function AuthedLayout() {
  const { user, loading, profile, primaryRole, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  const nav: { label: string; to: string }[] = [];
  if (primaryRole === "employee" || primaryRole === "manager" || primaryRole === "admin") {
    nav.push({ label: "My Goals", to: "/employee/dashboard" });
  }
  if (primaryRole === "manager" || primaryRole === "admin") {
    nav.push({ label: "Team", to: "/manager/dashboard" });
    nav.push({ label: "Reports", to: "/reports" });
  }
  if (primaryRole === "admin") {
    nav.push({ label: "Admin", to: "/admin/dashboard" });
    nav.push({ label: "Cycle", to: "/admin/cycle" });
    nav.push({ label: "Shared KPIs", to: "/admin/shared-goals" });
    nav.push({ label: "Users", to: "/admin/users" });
    nav.push({ label: "Audit", to: "/admin/audit" });
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-card sticky top-0 z-30">
        <div className="container mx-auto px-4 h-14 flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <Target className="h-5 w-5 text-primary" />
            <span>Goal Portal</span>
          </Link>
          <nav className="flex items-center gap-1 ml-4 overflow-x-auto">
            {nav.map((n) => {
              const active = location.pathname.startsWith(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`text-sm px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${active ? "bg-accent text-accent-foreground font-medium" : "text-muted-foreground hover:text-foreground hover:bg-accent/50"}`}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right text-sm hidden sm:block">
              <div className="font-medium">{profile?.full_name ?? profile?.email}</div>
              <div className="text-xs text-muted-foreground capitalize">{primaryRole}</div>
            </div>
            <Button size="sm" variant="ghost" onClick={signOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1 container mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
