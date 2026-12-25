import "../styles/globals.css";
import { Show } from "@clerk/react";
import { Toaster } from "sonner";
import { BrowserRouter, Routes, Route, Outlet } from "react-router";
import { ThemeProvider, useTheme } from "./lib/theme";
import { Navbar } from "./components/Navbar";
import { Home } from "./components/Home";
import { Landing } from "./components/Landing";
import { InterviewRoleSelect } from "./components/InterviewRoleSelect";
import { RoleInterviewSetup } from "./components/RoleInterviewSetup";
import { InterviewPreCheck } from "./components/InterviewPreCheck";
import { InterviewHistory } from "./components/InterviewHistory";
import { RoastResume } from "./components/RoastResume";
import { Profile } from "./components/Profile";
import { Result } from "./components/Result";
import { Interview } from "./components/Interview";
import { ClerkProviderWithRouter } from "./components/auth/ClerkProviderWithRouter";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { SignInPage, SignUpPage } from "./components/auth/AuthPage";

/** Pages that show the top navbar. The live interview and its report stay full-screen. */
function NavbarLayout() {
  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-background via-background/95 to-muted/20">
      <Navbar />
      <Outlet />
    </div>
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} />;
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ClerkProviderWithRouter>
          <Routes>
            <Route element={<NavbarLayout />}>
              <Route
                path="/"
                element={
                  <Show when="signed-in" fallback={<Landing />}>
                    <Home />
                  </Show>
                }
              />
              <Route path="/sign-in/*" element={<SignInPage />} />
              <Route path="/sign-up/*" element={<SignUpPage />} />
              <Route
                path="/ai-interview"
                element={
                  <ProtectedRoute>
                    <InterviewRoleSelect />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-interview/history"
                element={
                  <ProtectedRoute>
                    <InterviewHistory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-interview/:role"
                element={
                  <ProtectedRoute>
                    <RoleInterviewSetup />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-interview/:role/check"
                element={
                  <ProtectedRoute>
                    <InterviewPreCheck />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roast"
                element={
                  <ProtectedRoute>
                    <RoastResume />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route
              path="/interview/:interviewId"
              element={
                <ProtectedRoute>
                  <Interview />
                </ProtectedRoute>
              }
            />
            <Route
              path="/result/:interviewId"
              element={
                <ProtectedRoute>
                  <Result />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-interview/history/:interviewId"
              element={
                <ProtectedRoute>
                  <Result />
                </ProtectedRoute>
              }
            />
          </Routes>
        </ClerkProviderWithRouter>
        <ThemedToaster />
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
