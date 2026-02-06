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
    <Sidebar collapsible="icon" className="border-r">
      <SidebarHeader className="border-b p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Package className="h-4 w-4" />
          </div>
          {!isCollapsed && (
            <span className="font-semibold text-lg">Inventory</span>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={location.pathname === "/"}
                  onClick={() => handleNavigation("/")}
                  tooltip="Home"
                >
                  <Home className="h-4 w-4" />
                  <span>Home</span>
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
                          "w-full [&[data-state=open]>svg:last-child]:rotate-90",
                          isCollapsed ? "justify-center" : "justify-between"
                        )}
                      >
                        {item.icon}
                        {!isCollapsed && <span>{item.title}</span>}
                        {!isCollapsed && (
                          <ChevronRight className="ml-auto h-4 w-4 transition-transform duration-200" />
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

      <SidebarFooter className="border-t p-4 space-y-2">
        {!isCollapsed && (
          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            onClick={() => {
              // Handle onboarding action
              console.log("Live Guided Onboarding clicked");
            }}
          >
            <PlayCircle className="h-4 w-4" />
            <span>LIVE GUIDED ONBOARDING</span>
          </Button>
        )}
        {isCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            className="w-full"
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

