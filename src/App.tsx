import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet } from "react-router-dom";
import { InitialLoadingScreen } from "@/components/layout/InitialLoadingScreen";
import { WebinarPopup } from "@/features/webinar/components/WebinarPromotion";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <InitialLoadingScreen afterLoad={<WebinarPopup />}>
        <Outlet />
      </InitialLoadingScreen>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
