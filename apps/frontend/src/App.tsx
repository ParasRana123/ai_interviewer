import "../styles/globals.css";
import { Show } from "@clerk/react";
import { Toaster } from "sonner";
import { BrowserRouter, Routes, Route } from "react-router";
import { Home } from "./components/Home";
import { Landing } from "./components/Landing";
import { Form } from "./components/Form";
import { Result } from "./components/Result";
import { Interview } from "./components/Interview";
import { ClerkProviderWithRouter } from "./components/auth/ClerkProviderWithRouter";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { SignInPage, SignUpPage } from "./components/auth/AuthPage";

export function App() {
  return (
    <BrowserRouter>
      <ClerkProviderWithRouter>
        <Routes>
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
                <Form />
              </ProtectedRoute>
            }
          />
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
        </Routes>
      </ClerkProviderWithRouter>
      <Toaster />
    </BrowserRouter>
  );
}

export default App;
