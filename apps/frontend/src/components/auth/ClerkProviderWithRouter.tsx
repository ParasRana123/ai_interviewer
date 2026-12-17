import { useEffect, type ReactNode } from "react";
import { ClerkProvider, useAuth } from "@clerk/react";
import { useNavigate } from "react-router";
import { KeyRound } from "lucide-react";
import { CLERK_PUBLISHABLE_KEY } from "@/lib/clerk";
import { setAuthTokenGetter } from "@/lib/api";
import { useTheme, type Theme } from "@/lib/theme";

/** Clerk widget colours, matched to the app's light/dark tokens in styles/globals.css. */
const CLERK_VARIABLES: Record<Theme, Record<string, string>> = {
  light: {
    colorBackground: "hsl(0 0% 100%)",
    colorForeground: "hsl(240 10% 3.9%)",
    colorMutedForeground: "hsl(240 3.8% 46.1%)",
    colorMuted: "hsl(240 4.8% 95.9%)",
    colorPrimary: "hsl(240 5.9% 10%)",
    colorPrimaryForeground: "hsl(0 0% 98%)",
    colorInput: "hsl(0 0% 100%)",
    colorInputForeground: "hsl(240 10% 3.9%)",
    colorBorder: "hsl(240 5.9% 90%)",
    colorNeutral: "hsl(240 10% 3.9%)",
  },
  dark: {
    colorBackground: "hsl(240 10% 6%)",
    colorForeground: "hsl(0 0% 98%)",
    colorMutedForeground: "hsl(240 5% 64.9%)",
    colorMuted: "hsl(240 3.7% 15.9%)",
    colorPrimary: "hsl(0 0% 98%)",
    colorPrimaryForeground: "hsl(240 5.9% 10%)",
    colorInput: "hsl(240 3.7% 15.9%)",
    colorInputForeground: "hsl(0 0% 98%)",
    colorBorder: "hsl(240 3.7% 20%)",
    colorNeutral: "hsl(0 0% 98%)",
  },
};

/**
 * Wraps the app in Clerk and hands it react-router's navigate function,
 * so Clerk redirects stay client-side instead of doing full page reloads.
 * Must be rendered inside <BrowserRouter>.
 */
function AuthTokenBridge({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();

  useEffect(() => {
    setAuthTokenGetter(() => getToken());
    return () => setAuthTokenGetter(null);
  }, [getToken]);

  return <>{children}</>;
}

export function ClerkProviderWithRouter({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { theme } = useTheme();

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
      appearance={{ variables: CLERK_VARIABLES[theme] }}
    >
      <AuthTokenBridge>{children}</AuthTokenBridge>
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
