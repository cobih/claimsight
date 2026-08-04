import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ClaimsProvider } from "./contexts/ClaimsContext";
import Dashboard from "./pages/Dashboard";
import Workspace from "./pages/Workspace";
import Pipeline from "./pages/Pipeline";
import Policy from "./pages/Policy";
import Intake from "./pages/Intake";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/claims/:id" component={Workspace} />
      <Route path="/pipeline" component={Pipeline} />
      <Route path="/policy" component={Policy} />
      <Route path="/intake" component={Intake} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <ClaimsProvider>
            <Toaster position="bottom-right" />
            <Router />
          </ClaimsProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

