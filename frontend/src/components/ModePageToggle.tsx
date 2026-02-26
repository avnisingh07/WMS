import { Factory, FlaskConical } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const getSection = (pathname: string) => {
  if (pathname.includes("/inventory")) return "inventory";
  if (pathname.includes("/monitoring")) return "monitoring";
  return "";
};

export function ModePageToggle() {
  const location = useLocation();
  const navigate = useNavigate();

  const isProduction = location.pathname.startsWith("/production");
  const section = getSection(location.pathname);

  const testTarget = section ? `/test/${section}` : "/test";
  const productionTarget = section ? `/production/${section}` : "/production";

  return (
    <div className="relative rounded-2xl border border-slate-200/80 bg-gradient-to-r from-slate-100 via-white to-slate-100 p-1.5 shadow-md">
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => navigate(testTarget)}
          className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${
            !isProduction
              ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-500/30 ring-2 ring-blue-200"
              : "text-slate-600 hover:bg-white/80"
          }`}
        >
          <FlaskConical className="h-4 w-4" />
          Test
        </button>
        <button
          type="button"
          onClick={() => navigate(productionTarget)}
          className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${
            isProduction
              ? "bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-500/30 ring-2 ring-emerald-200"
              : "text-slate-600 hover:bg-white/80"
          }`}
        >
          <Factory className="h-4 w-4" />
          Production
        </button>
      </div>
    </div>
  );
}
