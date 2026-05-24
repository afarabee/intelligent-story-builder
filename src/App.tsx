import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import StoryGenerator from "./pages/StoryGenerator";
import DevTest from "./pages/DevTest";
import EpicBuilder from "./pages/EpicBuilder";
import FeatureBuilder from "./pages/FeatureBuilder";
import Builder from "./pages/Builder";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<StoryGenerator />} />
          <Route path="/builder" element={<Builder />} />
          <Route path="/epic-builder" element={<EpicBuilder />} />
          <Route path="/feature-builder" element={<FeatureBuilder />} />
          <Route path="/dev-test" element={<DevTest />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
