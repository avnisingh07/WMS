import { useLocation, useNavigate } from "react-router-dom";
import { FlaskConical, Factory, LayoutList, Radar } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

interface NavItem {
  title: string;
  icon: JSX.Element;
  path: string;
}

const testNavItems: NavItem[] = [
  { title: "Test Ops", icon: <FlaskConical className="h-5 w-5" />, path: "/test" },
  { title: "Test Inventory", icon: <LayoutList className="h-5 w-5" />, path: "/test/inventory" },
  { title: "Test Monitoring", icon: <Radar className="h-5 w-5" />, path: "/test/monitoring" },
];

const productionNavItems: NavItem[] = [
  { title: "Prod Ops", icon: <Factory className="h-5 w-5" />, path: "/production" },
  { title: "Prod Inventory", icon: <LayoutList className="h-5 w-5" />, path: "/production/inventory" },
  // { title: "Prod Monitoring", icon: <Radar className="h-5 w-5" />, path: "/production/monitoring" },
];

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) =>
    location.pathname === path || location.pathname.startsWith(path + "/");

  const navItems = location.pathname.startsWith("/production")
    ? productionNavItems
    : testNavItems;

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Pages</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
              <SidebarMenuItem key={item.path}>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={isActive(item.path)}
                  onClick={() => navigate(item.path)}
                  className="h-10 rounded-lg data-[active=true]:shadow-sm data-[active=true]:ring-1 data-[active=true]:ring-primary/25"
                >
                  {item.icon}
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
