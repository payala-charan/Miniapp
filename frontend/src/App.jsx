import { WifiOff } from "lucide-react";
import { lazy, Suspense, useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import Button from "./components/common/Button";
import EmptyState from "./components/common/EmptyState";
import ToastContainer from "./components/common/ToastContainer";
import AppLayout from "./components/layout/AppLayout";
import UpdatePrompt from "./components/pwa/UpdatePrompt";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { useAuth } from "./hooks/useAuth";

const LandingPage = lazy(() => import("./pages/Landing/LandingPage"));
const AuthPage = lazy(() => import("./pages/Auth/AuthPage"));
const DashboardPage = lazy(() => import("./pages/Dashboard/DashboardPage"));
const ExpensesPage = lazy(() => import("./pages/Expenses/ExpensesPage"));
const DocumentsPage = lazy(() => import("./pages/Documents/DocumentsPage"));
const NotesPage = lazy(() => import("./pages/Notes/NotesPage"));
const HabitsPage = lazy(() => import("./pages/Habits/HabitsPage"));
const SettingsPage = lazy(() => import("./pages/Settings/SettingsPage"));

function PageLoader() {
  return (
    <div
      style={{
        minHeight: "55vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "10px",
        color: "var(--text-secondary)",
        fontWeight: 600,
      }}
    >
      <span className="spinner" />
      <span>Loading...</span>
    </div>
  );
}

// The app shell opens without a connection, but the data always comes live.
function OfflineNotice() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  return (
    <EmptyState
      icon={<WifiOff size={28} />}
      title="Can't reach Trackit"
      description="You're still signed in. Check your connection, then try again."
      action={<Button onClick={() => window.location.reload()}>Try again</Button>}
    />
  );
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, initializing, unreachable } = useAuth();
  const { pathname } = useLocation();

  if (initializing) {
    return <PageLoader />;
  }

  if (isAuthenticated) return children;
  if (unreachable) return <OfflineNotice />;

  // Signed-out visitors see the landing page at "/"; other pages ask them to log in
  return pathname === "/" ? <LandingPage /> : <Navigate to="/auth" replace />;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, initializing } = useAuth();
  if (initializing) return null;
  return isAuthenticated ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route
                  path="/auth"
                  element={
                    <PublicOnlyRoute>
                      <AuthPage />
                    </PublicOnlyRoute>
                  }
                />

                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<DashboardPage />} />
                  <Route path="expenses" element={<ExpensesPage />} />
                  <Route path="documents" element={<DocumentsPage />} />
                  <Route path="notes" element={<NotesPage />} />
                  <Route path="habits" element={<HabitsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
          <ToastContainer />
          <UpdatePrompt />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
