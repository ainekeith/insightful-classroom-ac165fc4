import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { AuthCacheBoundary } from "@/components/layout/AuthCacheBoundary";
import { SidebarProvider } from "@/contexts/SidebarContext";
import { Loader2 } from "lucide-react";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import { InstitutionProvider } from './contexts/InstitutionContext';
import { LearnerHome } from './pages/LearnerHome';
import { useInstitution } from './contexts/InstitutionContext';
import { AuthProvider } from './contexts/AuthContext';

const Sessions = lazy(() => import("./pages/Sessions"));
const Students = lazy(() => import("./pages/Students"));
const Capture = lazy(() => import("./pages/Capture"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Settings = lazy(() => import("./pages/Settings"));
const Admin = lazy(() => import("./pages/Admin"));
const EarlyChildhood = lazy(() => import("./pages/EarlyChildhood"));
const Classrooms = lazy(() => import("./pages/Classrooms"));
const Monitoring = lazy(() => import("./pages/Monitoring"));
const AcceptInstitutionInvite = lazy(() => import('./pages/AcceptInstitutionInvite'));
const Courses = lazy(() => import('./pages/Courses'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

const LiveClassroom = lazy(() => import("./features/live/LiveClassroom"));
const JoinSession = lazy(() => import("./pages/JoinSession"));

const queryClient = new QueryClient();

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

const Home = () => useInstitution().isStaff ? <Index /> : <LearnerHome />;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
    <AuthCacheBoundary />
    <TooltipProvider>
      <Toaster />
      <Sonner position="top-right" theme="dark" />
      <BrowserRouter>
        <InstitutionProvider>
        <SidebarProvider>
          <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />
            <Route path="/institution/join/:token" element={<AcceptInstitutionInvite />} />
            <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
            <Route path="/sessions" element={<ProtectedRoute><Sessions /></ProtectedRoute>} />
            <Route path="/courses" element={<ProtectedRoute><Courses /></ProtectedRoute>} />
            <Route path="/students" element={<ProtectedRoute roles={['admin','instructor']}><Students /></ProtectedRoute>} />
            <Route path="/capture" element={<ProtectedRoute roles={['admin','instructor']}><Capture /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute roles={['admin','instructor']}><Analytics /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Admin /></ProtectedRoute>} />
            <Route path="/early-childhood" element={<ProtectedRoute roles={['admin','instructor']}><EarlyChildhood /></ProtectedRoute>} />
            <Route path="/classrooms" element={<ProtectedRoute roles={['admin','instructor']}><Classrooms /></ProtectedRoute>} />
            <Route path="/monitoring" element={<ProtectedRoute roles={['admin','instructor']}><Monitoring /></ProtectedRoute>} />
            <Route
              path="/live/:sessionId"
              element={
                <ProtectedRoute>
                  <Suspense fallback={<Loading />}>
                    <LiveClassroom />
                  </Suspense>
                </ProtectedRoute>
              }
            />
            <Route
              path="/live/guest/:sessionId"
              element={
                <Suspense fallback={<Loading />}>
                  <LiveClassroom />
                </Suspense>
              }
            />
            <Route
              path="/join/:inviteCode"
              element={
                <Suspense fallback={<Loading />}>
                  <JoinSession />
                </Suspense>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </SidebarProvider>
        </InstitutionProvider>
      </BrowserRouter>
    </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
