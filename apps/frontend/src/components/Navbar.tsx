import { useState } from "react";
import { Link, NavLink } from "react-router";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/react";
import { toast } from "sonner";
import { BrainCircuit, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { Button } from "./ui/button";

type NavItem = { label: string; to?: string };

const NAV_ITEMS: NavItem[] = [
  { label: "Home", to: "/" },
  { label: "Roast My Resume", to: "/roast" },
  { label: "Improve My Resume" },
  { label: "AI Interview", to: "/ai-interview" },
  { label: "Profile", to: "/profile" },
];

const linkBase =
  "px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap";
const linkIdle = "text-muted-foreground hover:text-foreground hover:bg-muted/60";
const linkActive = "text-foreground bg-muted";

function comingSoon(label: string) {
  toast.info(`${label} is coming soon. Stay tuned!`);
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const close = () => setOpen(false);

  const renderItem = (item: NavItem, mobile = false) => {
    const extra = mobile ? "block w-full text-left" : "";
    if (!item.to) {
      return (
        <button
          key={item.label}
          type="button"
          onClick={() => {
            comingSoon(item.label);
            close();
          }}
          className={`${linkBase} ${linkIdle} ${extra}`}
        >
          {item.label}
        </button>
      );
    }
    return (
      <NavLink
        key={item.label}
        to={item.to}
        end={item.to === "/"}
        onClick={close}
        className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkIdle} ${extra}`}
      >
        {item.label}
      </NavLink>
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full h-16 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <nav className="mx-auto max-w-6xl h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" onClick={close} className="flex items-center gap-2 shrink-0">
          <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <BrainCircuit className="w-4 h-4" />
          </span>
          <span className="font-semibold tracking-tight text-foreground">Interview Kickstart</span>
        </Link>

        {/* Desktop links (signed-in only) */}
        <Show when="signed-in">
          <div className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => renderItem(item))}
          </div>
        </Show>

        {/* Auth actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <Show when="signed-out">
            <SignInButton mode="modal">
              <Button variant="ghost" size="sm">Sign in</Button>
            </SignInButton>
            <SignUpButton mode="modal">
              <Button size="sm">Sign up</Button>
            </SignUpButton>
          </Show>

          <Show when="signed-in">
            <UserButton />
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </Show>
        </div>
      </nav>

      {/* Mobile menu */}
      <Show when="signed-in">
        {open && (
          <div className="md:hidden border-b bg-background px-4 py-3 space-y-1 shadow-lg animate-in fade-in slide-in-from-top-2 duration-150">
            {NAV_ITEMS.map((item) => renderItem(item, true))}
          </div>
        )}
      </Show>
    </header>
  );
}
