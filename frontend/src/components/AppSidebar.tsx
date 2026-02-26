import { useLocation, useNavigate } from "react-router-dom";
import { FlaskConical, Factory, LayoutList, Radar } from "lucide-react";

interface NavItem {
  title: string;
  icon: React.ReactNode;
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
  { title: "Prod Monitoring", icon: <Radar className="h-5 w-5" />, path: "/production/monitoring" },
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
    <aside className="w-64 h-screen border-r bg-white flex flex-col">
      <nav className="flex-1 overflow-y-auto p-3">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.path}>
              <button
                onClick={() => navigate(item.path)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium
                  transition-colors duration-150
                  ${isActive(item.path) ? "bg-blue-50 text-blue-700" : "text-gray-700 hover:bg-gray-100"}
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
