import { ReactNode, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  variant?: "default" | "success" | "warning" | "destructive";
  subtitle?: string;
}

export const StatCard = ({ title, value, icon, variant = "default", subtitle }: StatCardProps) => {
  const [displayValue, setDisplayValue] = useState(value);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (displayValue !== value) {
      setIsAnimating(true);
      const timer = setTimeout(() => {
        setDisplayValue(value);
        setIsAnimating(false);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [value, displayValue]);

  const variantStyles = {
    default: "text-primary",
    success: "text-success",
    warning: "text-warning",
    destructive: "text-destructive",
  };

  const glowStyles = {
    default: "group-hover:glow-primary",
    success: "group-hover:glow-success",
    warning: "group-hover:glow-warning",
    destructive: "group-hover:glow-destructive",
  };

  return (
    <div className={cn("group relative overflow-hidden rounded-xl border border-border/70 bg-card/90 p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg", glowStyles[variant])}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <div className="overflow-hidden">
            <p
              className={cn(
                "font-mono text-3xl font-bold transition-all duration-150",
                variantStyles[variant],
                isAnimating && "animate-counter-up"
              )}
            >
              {displayValue}
            </p>
          </div>
          {subtitle && (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div className={cn("rounded-lg border border-border/60 bg-muted/40 p-3", variantStyles[variant])}>
          {icon}
        </div>
      </div>
    </div>
  );
};
