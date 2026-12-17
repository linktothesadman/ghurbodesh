import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Loading } from "./States";
import { homeFor, ROLE_LABELS, useSession } from "../lib/SessionContext";

// Shows the pages inside only to signed-in users (with one of `roles`, when given)
export default function RequireAuth({ roles, children }) {
  const { user, checking, signedOut, signOut } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const here = location.pathname + location.search;
  if (checking) return <Loading label="Signing you in…" />;
  if (!user && signedOut) return <Navigate to="/login" replace />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(here)}`} replace />;
  // a password set by the hotel manager has to be replaced first
  if (user.mustChangePassword) return <Navigate to={`/account/password?next=${encodeURIComponent(here)}`} replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-lg font-semibold text-ink">Your account can't open this page</h1>
        <p className="mt-2 text-sm text-muted">
          You're signed in as {user.name} ({ROLE_LABELS[user.role]}). This page is for: {roles.map((r) => ROLE_LABELS[r]).join(", ")}.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to={homeFor(user)} className="btn-secondary h-10 px-4">Go to my start page</Link>
          <button className="btn-primary h-10 px-4" onClick={() => { signOut("Sign in with an account that can open this page"); navigate(`/login?next=${encodeURIComponent(here)}`, { replace: true }); }}>
            Switch account
          </button>
        </div>
      </div>
    );
  }
  return children || <Outlet />;
}
