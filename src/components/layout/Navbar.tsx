import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "react-router-dom";
import coderi8Logo from "@/assets/brand/logo.png";


const navLinks = [
  { name: "Home", href: "/" },
  { name: "About", href: "/about" },
  { name: "Courses", href: "/courses" },
  { name: "Internship", href: "/internship" },
  { name: "Projects", href: "/projects" },
  { name: "Contact Us", href: "/contact" },
];

export const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const previousScrollY = useRef(0);
  const scrollDistance = useRef(0);
  const scrollDirection = useRef<"up" | "down" | null>(null);
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved ? saved === "dark" : true;
  });
  const location = useLocation();

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDark]);

  useEffect(() => {
    previousScrollY.current = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const delta = currentScrollY - previousScrollY.current;
      previousScrollY.current = currentScrollY;
      setIsScrolled(currentScrollY > 20);

      if (currentScrollY <= 20) {
        scrollDistance.current = 0;
        scrollDirection.current = null;
        setIsVisible(true);
        return;
      }

      if (isMobileMenuOpen || delta === 0) return;

      const nextDirection = delta > 0 ? "down" : "up";
      if (scrollDirection.current !== nextDirection) {
        scrollDirection.current = nextDirection;
        scrollDistance.current = 0;
      }

      scrollDistance.current += Math.abs(delta);
      if (scrollDistance.current >= 8) {
        setIsVisible(nextDirection === "up");
        scrollDistance.current = 0;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isMobileMenuOpen]);

  const toggleTheme = () => {
    setIsDark(!isDark);
  };

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{
        y: isVisible || isMobileMenuOpen ? 0 : "-120%",
        opacity: isVisible || isMobileMenuOpen ? 1 : 0,
      }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      className="fixed inset-x-0 top-3 z-50 px-3 sm:px-6 lg:px-8"
      style={{ pointerEvents: isVisible || isMobileMenuOpen ? "auto" : "none" }}
    >
      <nav
        className={`mx-auto max-w-[1280px] rounded-2xl border border-border/50 px-4 backdrop-blur-2xl transition-all duration-300 sm:px-6 ${
          isScrolled
            ? "bg-background/85 shadow-xl shadow-primary/10"
            : "bg-background/70 shadow-lg shadow-primary/5"
        }`}
      >
        <div className="flex h-[62px] items-center justify-between gap-4">
          {/* Logo */}
          <motion.div whileHover={{ scale: 1.05 }} className="transition-transform">
            <Link to="/" className="group flex shrink-0 items-center gap-2.5">
              <img
                src={coderi8Logo}
                alt=""
                className="h-10 w-10 object-contain drop-shadow-md transition-shadow group-hover:drop-shadow-lg"
              />
              <span className="font-heading text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Code<span className="gradient-text">Ri8</span>
              </span>
            </Link>
          </motion.div>

          {/* Desktop Navigation */}
          <div className="hidden items-center gap-5 xl:flex 2xl:gap-6">
            {navLinks.map((link) => (
              <motion.div key={link.name} whileHover={{ y: -2 }}>
                <Link
                  to={link.href}
                  className={`whitespace-nowrap text-sm font-medium transition-colors ${
                    location.pathname === link.href
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {link.name}
                </Link>
              </motion.div>
            ))}
          </div>

          {/* Desktop Actions */}
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              className="h-10 w-10 rounded-full"
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            <Button variant="glow" className="h-10 px-4" asChild>
              <Link to="/courses">Enroll Now</Link>
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2 xl:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              className="h-10 w-10 rounded-full"
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileMenuOpen}
              className="h-10 w-10"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden xl:hidden"
            >
              <div className="py-4 space-y-2">
                {navLinks.map((link) => (
                  <Link
                    key={link.name}
                    to={link.href}
                    className={`block px-4 py-3 rounded-lg transition-colors ${
                      location.pathname === link.href
                        ? "text-primary bg-primary/10"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                    }`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {link.name}
                  </Link>
                ))}
                <div className="pt-4 px-4">
                  <Button variant="glow" className="w-full" asChild>
                    <Link to="/courses" onClick={() => setIsMobileMenuOpen(false)}>
                      Enroll Now
                    </Link>
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </motion.header>
  );
};
