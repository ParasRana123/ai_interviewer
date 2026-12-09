import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/react";
import { useNavigate } from "react-router";
import { KeyRound } from "lucide-react";
import { CLERK_PUBLISHABLE_KEY } from "@/lib/clerk";

/**
 * Wraps the app in Clerk and hands it react-router's navigate function,
 * so Clerk redirects stay client-side instead of doing full page reloads.
 * Must be rendered inside <BrowserRouter>.
 */
export function ClerkProviderWithRouter({ children }: { children: ReactNode }) {
  const navigate = useNavigate();

  if (!CLERK_PUBLISHABLE_KEY) {
    return <MissingClerkKey />;
  }

  return (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}

function MissingClerkKey() {
  return (
    <div className="min-h-screen w-screen flex items-center justify-center p-4 bg-gradient-to-b from-background via-background/95 to-muted/20">
      <div className="max-w-md w-full bg-card border rounded-2xl p-6 shadow-xl space-y-3 text-center">
        <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20">
          <KeyRound className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-semibold text-foreground">Authentication is not configured</h1>
        <p className="text-sm text-muted-foreground">
          Set <code className="font-mono text-foreground">BUN_PUBLIC_CLERK_PUBLISHABLE_KEY</code> in{" "}
          <code className="font-mono text-foreground">apps/frontend/.env</code> (or your hosting
          provider's environment variables) and restart the app.
        </p>
      </div>
    </div>
  );
}
