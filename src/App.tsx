import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { Dashboard } from "@/pages/Dashboard";
import { CoursesPage, CourseDetailPage } from "@/pages/Courses";
import { AssignmentsPage, AssignmentDetailPage } from "@/pages/Assignments";
import { AIMarkerPage } from "@/pages/AIMarker";
import { FileVaultPage } from "@/pages/FileVault";
import { CalendarPage } from "@/pages/Calendar";
import { AnalyticsPage } from "@/pages/Analytics";
import { KnowledgeGraphPage } from "@/pages/KnowledgeGraph";
import { FlashcardsPage } from "@/pages/Flashcards";
import { NotesPage } from "@/pages/Notes";
import { DegreeProgressPage } from "@/pages/DegreeProgress";
import { SearchPage } from "@/pages/Search";
import { SettingsPage } from "@/pages/Settings";
import { PomodoroPage } from "@/pages/Pomodoro";
import { TimetablePage } from "@/pages/Timetable";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { currentUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#080a12] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-white/40">Loading DegreeOS...</p>
        </div>
      </div>
    );
  }
  if (!currentUser) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080a12] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={currentUser ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/register" element={currentUser ? <Navigate to="/" replace /> : <RegisterPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/:id" element={<CourseDetailPage />} />
        <Route path="/assignments" element={<AssignmentsPage />} />
        <Route path="/assignments/:id" element={<AssignmentDetailPage />} />
        <Route path="/ai-marker" element={<AIMarkerPage />} />
        <Route path="/vault" element={<FileVaultPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/knowledge-graph" element={<KnowledgeGraphPage />} />
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/degree-progress" element={<DegreeProgressPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/pomodoro" element={<PomodoroPage />} />
        <Route path="/timetable" element={<TimetablePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#111320",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "rgba(255,255,255,0.85)",
              fontSize: "0.85rem",
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}
