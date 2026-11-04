import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet } from "react-router-dom";
import { InitialLoadingScreen } from "@/components/InitialLoadingScreen";
import Index from "./pages/Index";
import About from "./pages/About";
import Courses from "./pages/Courses";
import Internship from "./pages/Internship";
import Projects from "./pages/Projects";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <InitialLoadingScreen>
        <Outlet />
      </InitialLoadingScreen>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
