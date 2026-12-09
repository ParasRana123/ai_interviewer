import type { ReactNode } from "react";
import { RedirectToSignIn, useAuth } from "@clerk/react";
import { Loader2 } from "lucide-react";

/** Renders children only for signed-in users; everyone else is sent to /sign-in. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <AuthLoading />;
  }

  if (!isSignedIn) {
    return <RedirectToSignIn />;
  }

  return <>{children}</>;
}

export function AuthLoading() {
  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );
}
