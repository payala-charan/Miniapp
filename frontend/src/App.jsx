import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import ToastContainer from "./components/common/ToastContainer";
import AppLayout from "./components/layout/AppLayout";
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

function ProtectedRoute({ children }) {
  const { isAuthenticated, initializing } = useAuth();
  const { pathname } = useLocation();

  if (initializing) {
    return <PageLoader />;
  }

  if (isAuthenticated) return children;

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
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
