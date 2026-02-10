import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Package,
  Warehouse,
  ShoppingCart,
  ShoppingBag,
  FileText,
  FileBarChart,
  Activity,
  Monitor,
} from "lucide-react";

interface NavItem {
  title: string;
  icon: React.ReactNode;
  path: string;
}

const navItems: NavItem[] = [
  {
    title: "Home",
    icon: <Home className="h-5 w-5" />,
    path: "/",
  },
  {
    title: "All Items",
    icon: <Package className="h-5 w-5" />,
    path: "/items",
  },
  {
    title: "Item Groups",
    icon: <ShoppingCart className="h-5 w-5" />,
    path: "/items/groups",
  },
  {
    title: "Item Categories",
    icon: <Package className="h-5 w-5" />,
    path: "/items/categories",
  },
  {
    title: "Inventory",
    icon: <Warehouse className="h-5 w-5" />,
    path: "/inventory",
  },
  {
    title: "Monitoring",
    icon: <Monitor className="h-5 w-5" />,
    path: '/monitoring'
  },
  {
    title: "Purchase Orders",
    icon: <ShoppingBag className="h-5 w-5" />,
    path: "/purchases/orders",
  },
  {
    title: "Bills",
    icon: <FileText className="h-5 w-5" />,
    path: "/purchases/bills",
  },
  {
    title: "Vendors",
    icon: <ShoppingBag className="h-5 w-5" />,
    path: "/purchases/vendors",
  },
  {
    title: "Reports",
    icon: <FileBarChart className="h-5 w-5" />,
    path: "/reports",
  },
  {
    title: "Documents",
    icon: <FileText className="h-5 w-5" />,
    path: "/documents",
  },
  {
    title: "Monitoring",
    icon: <Activity className="h-4 w-4" />,
    path: "/monitoring",
  },
];

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  return (
    <aside className="w-64 h-screen border-r bg-white flex flex-col">
   
      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.path}>
              <button
                onClick={() => navigate(item.path)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium
                  transition-colors duration-150
                  ${
                    isActive(item.path)
                      ? "bg-blue-50 text-blue-700"
                      : "text-gray-700 hover:bg-gray-100"
                  }
                `}
              >
                {item.icon}
                <span>{item.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
