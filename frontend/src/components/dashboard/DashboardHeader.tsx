// DashboardHeader.tsx
import type { ReactNode } from "react";
import { Warehouse, Bell, User } from "lucide-react";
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
      className={`sticky top-0 z-50 h-16 border-b bg-card/80 backdrop-blur-sm ${
        isProduction ? "border-emerald-200" : "border-blue-200"
      }`}
    >
      <div className="flex h-full w-full items-center justify-between px-6 bg-white">
        <div className="flex items-center gap-4">
          {children}
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <img src="kalyaniLogo.png"/>
          </div>
          <div>
            <p className="font-mono font-bold text-xls text-muted-foreground text-black">
              Kalyani Warehouse Management System
            </p>
            <span
              className={`inline-flex mt-1 items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isProduction
                  ? "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-blue-100 text-blue-700 ring-1 ring-blue-200"
              }`}
            >
              {isProduction ? "Production Domain" : "Test Domain"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ModePageToggle />
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="relative text-muted-foreground hover:text-foreground hover:bg-gray-100"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-success " />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground hover:bg-gray-100"
          >
            <User className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  );
};
