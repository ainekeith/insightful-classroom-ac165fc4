import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useInstitution, type InstitutionRole } from '@/contexts/InstitutionContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  roles?: InstitutionRole[];
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { isAuthenticated, loading, user, isPasswordRecovery } = useAuth();
  const institution = useInstitution();
  const location = useLocation();

  if (loading || institution.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  if(isPasswordRecovery)return <Navigate to="/auth/reset-password" replace/>;
  if(!user?.email_confirmed_at)return <Navigate to={`/auth?mode=verify&redirect=${encodeURIComponent(location.pathname+location.search)}`} replace/>;

  if (roles && (!institution.active || !roles.includes(institution.active.role))) return <Navigate to="/" replace />;

  return <>{children}</>;
}
