import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";

import NotFound from "./pages/NotFound";
import { AppLayout } from "./components/AppLayout";

import ProductionOperationsPage from "./modules/production/pages/ProductionOperationsPage";
import ProductionInventoryPage from "./modules/production/pages/ProductionInventoryPage";
//import ProductionMonitoringPage from "./modules/production/pages/ProductionMonitoringPage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>

              {/* Default route */}
              <Route path="/" element={<Navigate to="/production" replace />} />

              {/* Production routes */}
              <Route path="/production" element={<ProductionOperationsPage />} />
              <Route path="/production/inventory" element={<ProductionInventoryPage />} />
              {/* <Route path="/production/monitoring" element={<ProductionMonitoringPage />} /> */}

              {/* Fallback */}
              <Route path="*" element={<NotFound />} />

            </Route>
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;

// import { Toaster } from "@/components/ui/toaster";
// import { Toaster as Sonner } from "@/components/ui/sonner";
// import { TooltipProvider } from "@/components/ui/tooltip";
// import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
// import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
// import { ThemeProvider } from "next-themes";
// import NotFound from "./pages/NotFound";
// import { AppLayout } from "./components/AppLayout";
// import TestOperationsPage from "./modules/test/pages/TestOperationsPage";
// import TestInventoryPage from "./modules/test/pages/TestInventoryPage";
// import TestMonitoringPage from "./modules/test/pages/TestMonitoringPage";
// import ProductionOperationsPage from "./modules/production/pages/ProductionOperationsPage";
// import ProductionInventoryPage from "./modules/production/pages/ProductionInventoryPage";
// import ProductionMonitoringPage from "./modules/production/pages/ProductionMonitoringPage";

// const queryClient = new QueryClient();

// const App = () => (
//   <QueryClientProvider client={queryClient}>
//     <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
//       <TooltipProvider>
//         <Toaster />
//         <Sonner />
//         <BrowserRouter>
//           <Routes>
//             <Route element={<AppLayout />}>
//               <Route path="/" element={<Navigate to="/test" replace />} />

//               <Route path="/test" element={<TestOperationsPage />} />
//               <Route path="/test/inventory" element={<TestInventoryPage />} />
//               <Route path="/test/monitoring" element={<TestMonitoringPage />} />

//               <Route path="/production" element={<ProductionOperationsPage />} />
//               <Route path="/production/inventory" element={<ProductionInventoryPage />} />
//               <Route path="/production/monitoring" element={<ProductionMonitoringPage />} />

//               <Route path="*" element={<NotFound />} />
//             </Route>
//           </Routes>
//         </BrowserRouter>
//       </TooltipProvider>
//     </ThemeProvider>
//   </QueryClientProvider>
// );

// export default App;
