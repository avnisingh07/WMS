

import { Factory } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const getSection = (pathname: string) => {
  if (pathname.includes("/inventory")) return "inventory";
  if (pathname.includes("/monitoring")) return "monitoring";
  return "";
};

export function ModePageToggle() {
  const location = useLocation();
  const navigate = useNavigate();

  const section = getSection(location.pathname);
  const productionTarget = section ? `/production/${section}` : "/production";

  return (
    <div className="relative rounded-xl border border-border/70 bg-muted/40 p-1 shadow-sm sm:p-1.5">
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          onClick={() => navigate(productionTarget)}
          className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow ring-1 ring-primary/25"
        >
          <Factory className="h-4 w-4" />
          Production
        </button>
      </div>
    </div>
  );
}

// import { Factory, FlaskConical } from "lucide-react";
// import { useLocation, useNavigate } from "react-router-dom";

// const getSection = (pathname: string) => {
//   if (pathname.includes("/inventory")) return "inventory";
//   if (pathname.includes("/monitoring")) return "monitoring";
//   return "";
// };

// export function ModePageToggle() {
//   const location = useLocation();
//   const navigate = useNavigate();

//   const isProduction = location.pathname.startsWith("/production");
//   const section = getSection(location.pathname);

//   const testTarget = section ? `/test/${section}` : "/test";
//   const productionTarget = section ? `/production/${section}` : "/production";

//   return (
//     <div className="relative rounded-xl border border-border/70 bg-muted/40 p-1 shadow-sm sm:p-1.5">
//       <div className="grid grid-cols-2 gap-1.5">
//         <button
//           type="button"
//           onClick={() => navigate(testTarget)}
//           className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-bold transition-all sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
//             !isProduction
//               ? "bg-primary text-primary-foreground shadow ring-1 ring-primary/25"
//               : "text-muted-foreground hover:bg-card"
//           }`}
//         >
//           <FlaskConical className="h-4 w-4" />
//           Test
//         </button>
//         <button
//           type="button"
//           onClick={() => navigate(productionTarget)}
//           className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-bold transition-all sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
//             isProduction
//               ? "bg-primary text-primary-foreground shadow ring-1 ring-primary/25"
//               : "text-muted-foreground hover:bg-card"
//           }`}
//         >
//           <Factory className="h-4 w-4" />
//           Production
//         </button>
//       </div>
//     </div>
//   );
// }
