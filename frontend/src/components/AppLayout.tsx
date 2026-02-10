// AppLayout.tsx
import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";

export function AppLayout() {
  return (
    <SidebarProvider className="flex min-h-svh w-full flex-col">
      <DashboardHeader>
        <SidebarTrigger className="-ml-1" />
      </DashboardHeader>

      {/* Everything below header */}
      <div className="flex w-full flex-1 min-h-[calc(100svh-4rem)]">
        <AppSidebar />

        <SidebarInset className="flex-1">
          <main className="h-full w-full overflow-auto p-6">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
