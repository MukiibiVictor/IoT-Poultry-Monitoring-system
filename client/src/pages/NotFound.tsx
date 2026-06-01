import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";
import { useLocation } from "wouter";
import { RoosterLogo } from "@/components/RoosterLogo";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-8">
      <div className="text-center space-y-6 max-w-md">
        <div className="w-20 h-20 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center mx-auto">
          <Bird className="w-10 h-10 text-accent/50" />
        </div>
        <div>
          <h1 className="text-6xl font-bold text-accent/30">404</h1>
          <h2 className="text-xl font-bold text-foreground mt-2">Page Not Found</h2>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
            Sorry, the page you are looking for doesn't exist or has been moved.
          </p>
        </div>
        <Button onClick={() => setLocation("/")}
          className="gap-2 bg-accent hover:bg-accent/90 text-accent-foreground">
          <Home className="w-4 h-4" />
          Back to Dashboard
        </Button>
      </div>
    </div>
  );
}
