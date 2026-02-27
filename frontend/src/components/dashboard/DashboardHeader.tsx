// DashboardHeader.tsx
import type { ReactNode } from "react";
import { Bell, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ModePageToggle } from "@/components/ModePageToggle";
import { useLocation } from "react-router-dom";

type DashboardHeaderProps = {
  children?: ReactNode;
};

export const DashboardHeader = ({ children }: DashboardHeaderProps) => {
  const location = useLocation();
  const isProduction = location.pathname.startsWith("/production");

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 h-16 border-b bg-card/80 backdrop-blur-sm ${
        isProduction ? "border-emerald-500/25" : "border-primary/25"
      }`}
    >
      <div className="flex h-full w-full items-center justify-between gap-2 bg-card px-3 sm:px-4 lg:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          {children}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 sm:h-10 sm:w-10">
            <img src="/kalyaniLogo.png" alt="Kalyani logo" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-mono text-sm font-bold text-foreground sm:hidden">
              Kalyani WMS
            </p>
            <p className="hidden truncate font-mono text-sm font-bold text-foreground sm:block lg:text-base">
              Kalyani Warehouse Management System
            </p>
            <span
              className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:mt-1 ${
                isProduction
                  ? "bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30 dark:text-emerald-400"
                  : "bg-primary/15 text-primary ring-1 ring-primary/30"
              }`}
            >
              {isProduction ? "Production Domain" : "Test Domain"}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="hidden md:block">
            <ModePageToggle />
          </div>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="relative hidden text-muted-foreground hover:bg-muted hover:text-foreground sm:inline-flex"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-success " />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <User className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  );
};
