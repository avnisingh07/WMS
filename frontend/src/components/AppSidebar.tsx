import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Package,
  Warehouse,
  ShoppingCart,
  ShoppingBag,
  FileText,
  FileBarChart,
  ChevronRight,
  PlayCircle,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

interface NavItem {
  title: string;
  icon?: React.ReactNode;
  path?: string;
  children?: Omit<NavItem, "children">[];
}

const navItems: NavItem[] = [
  {
    title: "Items",
    icon: <Package className="h-4 w-4" />,
    children: [
      { title: "All Items", path: "/items" },
      { title: "Item Groups", path: "/items/groups" },
      { title: "Item Categories", path: "/items/categories" },
    ],
  },
  {
    title: "Inventory",
    icon: <Warehouse className="h-4 w-4" />,
    children: [
      { title: "Stock Levels", path: "/inventory/stock" },
      { title: "Adjustments", path: "/inventory/adjustments" },
      { title: "Transfers", path: "/inventory/transfers" },
    ],
  },
  {
    title: "Sales",
    icon: <ShoppingCart className="h-4 w-4" />,
    children: [
      { title: "Sales Orders", path: "/sales/orders" },
      { title: "Invoices", path: "/sales/invoices" },
      { title: "Customers", path: "/sales/customers" },
    ],
  },
  {
    title: "Purchases",
    icon: <ShoppingBag className="h-4 w-4" />,
    children: [
      { title: "Purchase Orders", path: "/purchases/orders" },
      { title: "Bills", path: "/purchases/bills" },
      { title: "Vendors", path: "/purchases/vendors" },
    ],
  },
];

const directNavItems: NavItem[] = [
  {
    title: "Reports",
    icon: <FileBarChart className="h-4 w-4" />,
    path: "/reports",
  },
  {
    title: "Documents",
    icon: <FileText className="h-4 w-4" />,
    path: "/documents",
  },
];

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  const [openSections, setOpenSections] = useState<string[]>([]);

  const toggleSection = (title: string) => {
    setOpenSections((prev) =>
      prev.includes(title) ? prev.filter((s) => s !== title) : [...prev, title]
    );
  };

  const isActive = (path?: string) => {
    if (!path) return false;
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const handleNavigation = (path?: string) => {
    if (path) {
      navigate(path);
    }
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-sidebar">
      <SidebarHeader className="border-b border-sidebar-border p-4 bg-gradient-to-r from-sidebar-accent/50 to-transparent">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-lg shadow-primary/20">
            <Package className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div>
              <span className="font-bold text-lg text-sidebar-foreground">WMS</span>
              <p className="text-xs text-sidebar-foreground/70 font-medium">Warehouse Management</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="p-2">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={location.pathname === "/"}
                  onClick={() => handleNavigation("/")}
                  tooltip="Home"
                  className="group relative transition-all duration-200 hover:bg-sidebar-accent/80 hover:shadow-md"
                >
                  <Home className="h-4 w-4 transition-transform group-hover:scale-110" />
                  <span className="font-medium">Home</span>
                  {location.pathname === "/" && (
                    <div className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
                  )}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <Collapsible
                  key={item.title}
                  asChild
                  open={openSections.includes(item.title)}
                  onOpenChange={() => toggleSection(item.title)}
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        tooltip={item.title}
                        className={cn(
                          "w-full group transition-all duration-200 hover:bg-sidebar-accent/80 hover:shadow-md [&[data-state=open]>svg:last-child]:rotate-90",
                          isCollapsed ? "justify-center" : "justify-between"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <div className="transition-transform group-hover:scale-110">
                            {item.icon}
                          </div>
                          {!isCollapsed && <span className="font-medium">{item.title}</span>}
                        </div>
                        {!isCollapsed && (
                          <ChevronRight className="ml-auto h-4 w-4 transition-transform duration-200 text-sidebar-foreground/50" />
                        )}
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    {!isCollapsed && item.children && (
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {item.children.map((child) => (
                            <SidebarMenuSubItem key={child.title}>
                              <SidebarMenuSubButton
                                isActive={isActive(child.path)}
                                onClick={() => handleNavigation(child.path)}
                              >
                                <span>{child.title}</span>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    )}
                  </SidebarMenuItem>
                </Collapsible>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {directNavItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={isActive(item.path)}
                    onClick={() => handleNavigation(item.path)}
                    tooltip={item.title}
                    className="group transition-all duration-200 hover:bg-sidebar-accent/80 hover:shadow-md"
                  >
                    <div className="transition-transform group-hover:scale-110">
                      {item.icon}
                    </div>
                    <span className="font-medium">{item.title}</span>
                    {isActive(item.path) && (
                      <div className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4 space-y-2 bg-sidebar-accent/30">
        
        {isCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            className="w-full hover:bg-primary/10 hover:text-primary transition-all duration-200"
            onClick={() => {
              // Handle onboarding action
              console.log("Live Guided Onboarding clicked");
            }}
            title="Live Guided Onboarding"
          >
            <PlayCircle className="h-4 w-4" />
          </Button>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

