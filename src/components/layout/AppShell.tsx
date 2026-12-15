import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { KeyRound, LogOut, Menu, Moon, Sun, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useChangeMyPasswordMutation, useLogoutMutation, useMeQuery, type TokenPair } from "@/api";
import { BADGE_POLL_MS } from "@/api/config";
import { Card } from "@/components/common/bits";
import { PasswordDialog } from "@/components/common/forms";
import { passwordChanged, signedOut, useAppDispatch, useSession, type Role } from "@/store";

const MENU: Record<Role, { nav: NavItem[]; label: string }> = {
  ADMIN: { nav: ADMIN_NAV, label: "Main admin" },
  BDM: { nav: BDM_NAV, label: "BDM" },
};
import { cn } from "@/lib/utils";
import { ADMIN_NAV, BDM_NAV, type NavItem } from "./nav";
import { useTheme } from "./theme";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <img src="/brand/dc-mark.svg" alt="" className="h-7 w-7" />
      <span className="leading-none">
        <span className="block font-wordmark text-[15px] font-medium tracking-tight">Dream Capital</span>
        <span className="mt-0.5 block text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Admin</span>
      </span>
    </span>
  );
}

/**
 * A password someone else set must be changed first: until then the server
 * answers 403 PASSWORD_CHANGE_REQUIRED to every other call, so this takes the
 * place of every page. The change answers new tokens (older sessions end).
 */
function MustChangeGate() {
  const dispatch = useAppDispatch();
  const [change] = useChangeMyPasswordMutation();
  const [open, setOpen] = useState(false);
  const [tokens, setTokens] = useState<TokenPair | null>(null);
  return (
    <div className="mx-auto max-w-lg py-6">
      <Card title="Change your password first">
        <div className="space-y-4 p-4 text-[13.5px] sm:p-5">
          <p>Dream Capital set a temporary password for you. Change it to open the rest of the panel: until then nothing else can be seen or done.</p>
          <Button onClick={() => setOpen(true)}>
            <KeyRound /> Change password
          </Button>
        </div>
      </Card>
      <PasswordDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          // The dialog stays up after the change, so a password made with "Make one" can be copied first.
          if (!o && tokens) dispatch(passwordChanged(tokens));
        }}
        own
        onSubmit={async ({ password, currentPassword }) => {
          const res = await change({ currentPassword, password }).unwrap();
          setTokens(res.tokens);
        }}
      />
    </div>
  );
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const { user } = useSession();
  // The BDM's "waiting requests" badge stays current by polling their desk.
  const me = useMeQuery(undefined, { skip: user?.role !== "BDM" || user.mustChange, pollingInterval: BADGE_POLL_MS });
  const waiting = me.data?.waitingRequests ?? 0;
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium text-sidebar-muted transition-colors hover:bg-muted hover:text-sidebar-foreground",
              isActive && "bg-sidebar-active text-brand-text hover:bg-sidebar-active hover:text-brand-text",
            )
          }
        >
          <it.icon className="h-[18px] w-[18px] shrink-0" />
          <span className="flex-1 truncate">{it.label}</span>
          {it.tag && <span className="rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{it.tag}</span>}
          {it.count === "requests" && waiting > 0 && (
            <span className="num min-w-[22px] rounded-md bg-primary px-1.5 py-0.5 text-center text-[11px] font-bold text-primary-foreground" aria-label={`${waiting} requests waiting`}>
              {waiting}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useSession();
  const menu = MENU[user?.role ?? "BDM"];
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-4 pt-5">
        <Logo />
      </div>
      <div className="px-4 pb-2">
        <div className="eyebrow">{user?.role === "BDM" ? "BDM panel" : menu.label}</div>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        <NavLinks items={menu.nav} onNavigate={onNavigate} />
      </div>
      <div className="border-t px-4 py-3 text-[12px] text-muted-foreground">
        Signed in as <span className="font-semibold text-foreground">{user?.name}</span>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children?: ReactNode }) {
  const { user, refreshToken } = useSession();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [logout] = useLogoutMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useTheme();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  const signOut = () => {
    // Ends the session on the server too; signing out here doesn't wait for it.
    if (refreshToken) logout({ refreshToken });
    dispatch(signedOut());
    navigate("/sign-in", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r bg-sidebar lg:block">
        <SidebarBody />
      </aside>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[280px] bg-sidebar p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarBody onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <Logo className="lg:hidden [&_img]:h-6 [&_img]:w-6" />
          <div className="flex-1" />
          <Button variant="ghost" size="icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Switch light or dark">
            {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Account">
                <UserRound className="h-[18px] w-[18px]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="truncate">{user?.name}</div>
                <div className="text-[11.5px] font-normal text-muted-foreground">{user ? MENU[user.role].label : ""}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {user?.role === "BDM" && <DropdownMenuItem onClick={() => navigate("/bdm/profile")}>Profile</DropdownMenuItem>}
              <DropdownMenuItem onClick={signOut}>
                <LogOut className="mr-2 h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
          {user?.mustChange ? <MustChangeGate /> : (children ?? <Outlet />)}
          <p className="mt-8 border-t pt-3 text-[11.5px] text-muted-foreground">All dates and times are India time (IST).</p>
        </main>
      </div>
    </div>
  );
}
