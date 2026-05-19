import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { user, loading, primaryRole } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  if (primaryRole === "admin") return <Navigate to="/admin/dashboard" />;
  if (primaryRole === "manager") return <Navigate to="/manager/dashboard" />;
  return <Navigate to="/employee/dashboard" />;
}
