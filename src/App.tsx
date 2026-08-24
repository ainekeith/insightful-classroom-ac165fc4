import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { SidebarProvider } from "@/contexts/SidebarContext";
import { Loader2 } from "lucide-react";
import Index from "./pages/Index";
import Sessions from "./pages/Sessions";
import Students from "./pages/Students";
import Capture from "./pages/Capture";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import EarlyChildhood from "./pages/EarlyChildhood";
import Classrooms from "./pages/Classrooms";
import Monitoring from "./pages/Monitoring";

const LiveClassroom = lazy(() => import("./features/live/LiveClassroom"));
const JoinSession = lazy(() => import("./pages/JoinSession"));

const queryClient = new QueryClient();

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner position="top-right" theme="dark" />
      <BrowserRouter>
        <SidebarProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
            <Route path="/sessions" element={<ProtectedRoute><Sessions /></ProtectedRoute>} />
            <Route path="/students" element={<ProtectedRoute><Students /></ProtectedRoute>} />
            <Route path="/capture" element={<ProtectedRoute><Capture /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
            <Route path="/early-childhood" element={<ProtectedRoute><EarlyChildhood /></ProtectedRoute>} />
            <Route path="/classrooms" element={<ProtectedRoute><Classrooms /></ProtectedRoute>} />
            <Route path="/monitoring" element={<ProtectedRoute><Monitoring /></ProtectedRoute>} />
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
        </SidebarProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
