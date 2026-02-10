// DashboardHeader.tsx
import type { ReactNode } from "react";
import { Warehouse, Bell, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";

type DashboardHeaderProps = {
  children?: ReactNode;
};

export const DashboardHeader = ({ children }: DashboardHeaderProps) => {
  return (
    <header className="sticky top-0 z-50 h-16 border-b border-border bg-card/80 backdrop-blur-sm">
      <div className="flex h-full w-full items-center justify-between px-6 bg-white">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <img src="kalyaniLogo.png"/>
          </div>
          <div>
            <h1 className="text-lg font-bold uppercase tracking-wider">
              {/* optional title */}
            </h1>
            <p className="font-mono text-xs text-muted-foreground hover:bg-gray-100">
             Kalyani Warehouse Management System
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {children}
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
