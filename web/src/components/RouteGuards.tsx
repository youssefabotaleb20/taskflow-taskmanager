import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Alert, Button, Loading } from "./ui";

function Unreachable() {
  const { retry } = useAuth();
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-4">
      <Alert>Can't reach the server. You're still signed in.</Alert>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}

export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <Loading label="Signing you in" />;
  if (status === "unreachable") return <Unreachable />;
  if (status === "signedOut") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function PublicOnly() {
  const { status } = useAuth();
  if (status === "loading") return <Loading />;
  if (status === "unreachable") return <Unreachable />;
  if (status === "signedIn") return <Navigate to="/" replace />;
  return <Outlet />;
}
