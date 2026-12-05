import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/core/presentation/hooks/useAuth";
import CarPartsLoader from "@/components/reassembledComps/car-parts-loader";
import { branding } from "@/config/branding";

interface GuardProps {
  children: React.ReactNode;
}

/**
 * AuthGuard - Protects routes that require authentication
 * Redirects to login if user is not authenticated
 */
export function AuthGuard({ children }: GuardProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // Show loading indicator while checking auth state
  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <CarPartsLoader size="lg" text="Verifying authentication..." />
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Render children if authenticated
  return <>{children}</>;
}

/**
 * GuestGuard - Protects routes that should only be accessible to non-authenticated users
 * Redirects to dashboard if user is already authenticated
 */
export function GuestGuard({ children }: GuardProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/";

  // Show loading indicator while checking auth state
  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <CarPartsLoader size="lg" text={branding.loadingText} />
      </div>
    );
  }

  // Redirect to dashboard if already authenticated
  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  // Render children if not authenticated
  return <>{children}</>;
}

/**
 * AdminGuard - Protects routes that require admin privileges
 * - waits for the auth check to finish (otherwise an admin refreshing the page is
 *   bounced to the dashboard before `user` is resolved)
 * - unauthenticated users go to /login, authenticated non-admins to /dashboard
 * - `user.role` is reconciled with the server on bootstrap (see `useAuth`), so it
 *   cannot be unlocked by editing the client-side user cookie
 */
export const AdminGuard = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-full min-h-[50vh] w-full items-center justify-center bg-background">
        <CarPartsLoader size="lg" text="Verifying permissions..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.isAdmin()) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};
