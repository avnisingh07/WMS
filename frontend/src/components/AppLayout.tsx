// AppLayout.tsx
import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";

export function AppLayout() {
  return (
    <SidebarProvider className="flex min-h-svh w-full flex-col overflow-hidden bg-background">
      <DashboardHeader>
        <SidebarTrigger className="-ml-1" />
      </DashboardHeader>

      <div className="flex min-h-0 w-full flex-1 flex-col pt-16 md:flex-row">
        <AppSidebar />

        <SidebarInset className="min-h-0 flex-1">
          <main className="h-full w-full overflow-auto bg-gradient-to-b from-background via-background to-muted/20">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
