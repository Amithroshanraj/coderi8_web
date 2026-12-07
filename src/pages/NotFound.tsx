import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import coderi8Logo from "@/assets/brand/logo.png";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    document.title = "Page not found | CodeRi8";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => robots.remove();
  }, [location.pathname]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center text-foreground">
      <img src={coderi8Logo} alt="CodeRi8" className="mb-8 h-12 w-auto" />
      <p className="text-sm font-semibold uppercase tracking-widest text-primary dark:text-[hsl(280_85%_68%)]">
        Error 404
      </p>
      <h1 className="mt-3 font-heading text-4xl font-bold sm:text-5xl">This page doesn't exist</h1>
      <p className="mt-4 max-w-md text-muted-foreground">
        The link may be broken or the page may have moved. Head back to the homepage or browse our courses.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link to="/"><ArrowLeft className="h-4 w-4" /> Back to home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/courses">Browse courses</Link>
        </Button>
      </div>
    </main>
  );
};

export default NotFound;
