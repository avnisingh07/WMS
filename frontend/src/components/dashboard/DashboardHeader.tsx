import type { ReactNode } from "react";
import { Warehouse, Bell, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";

type DashboardHeaderProps = {
  children?: ReactNode;
};

export const DashboardHeader = ({ children }: DashboardHeaderProps) => {
  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm">
      <div className="container mx-auto flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Warehouse className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold uppercase tracking-wider">
              Vision<span className="text-primary">Hub</span>
            </h1>
            <p className="font-mono text-xs text-muted-foreground">
              Warehouse Management System
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {children}
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="relative text-muted-foreground hover:text-foreground"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-success" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground"
          >
            <User className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  );
};
