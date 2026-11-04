import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const codeSnippets = [
  { code: "print('Hello World')", delay: 0 },
  { code: "const learn = true;", delay: 2 },
  { code: "<div>Build</div>", delay: 4 },
  { code: "import skills", delay: 6 },
  { code: "SELECT * FROM success", delay: 8 },
];

const waveLines = Array.from({ length: 32 }, (_, index) => {
  const offset = index * 4.5;

  return `M -20 ${20 + offset} C 10 ${20 + offset}, 10 ${110 + offset}, 28 ${150 + offset} C 60 ${230 + offset}, 130 ${250 + offset}, 205 ${210 + offset} C 290 ${165 + offset}, 365 ${30 + offset}, 455 ${offset} C 545 ${-30 + offset}, 585 ${105 + offset}, 630 ${205 + offset} C 690 ${340 + offset}, 760 ${350 + offset}, 830 ${270 + offset} C 875 ${225 + offset}, 910 ${170 + offset}, 970 ${145 + offset} C 1120 ${85 + offset}, 1310 ${115 + offset}, 1460 ${185 + offset}`;
});

export const HeroSection = () => {
  return (
    <section
      id="home"
      className="relative flex min-h-svh items-center overflow-hidden pt-20 md:pt-24 lg:pt-20"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <svg
          aria-hidden="true"
          className="hero-wave-background absolute inset-x-0 bottom-0 h-[68%] w-full"
          viewBox="0 0 1440 480"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="hero-wave-gradient" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#A855F7" />
              <stop offset="34%" stopColor="#8B5CF6" />
              <stop offset="68%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
          <g className="hero-wave-lines">
            {waveLines.map((path, index) => (
              <path
                key={index}
                d={path}
                fill="none"
                stroke="url(#hero-wave-gradient)"
                strokeOpacity={0.1 + (index % 4) * 0.015}
                strokeWidth="1.15"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        </svg>
        {codeSnippets.map((snippet, index) => (
          <motion.div
            key={snippet.code}
            className="code-bubble"
            style={{
              left: `${10 + index * 18}%`,
              animationDelay: `${snippet.delay}s`,
            }}
            initial={{ y: "100vh", opacity: 0 }}
            animate={{ y: "-100vh", opacity: [0, 0.3, 0.3, 0] }}
            transition={{
              duration: 20,
              delay: snippet.delay,
              repeat: Infinity,
              ease: "linear",
            }}
          >
            {snippet.code}
          </motion.div>
        ))}
        <div className="absolute -left-40 top-1/4 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-[120px]" />
        <div className="absolute -right-40 bottom-0 h-[26rem] w-[26rem] rounded-full bg-accent/10 blur-[120px]" />
      </div>

      <div className="container relative z-10 mx-auto w-full max-w-[1280px] px-5 py-10 sm:px-8 md:py-12 lg:px-10 lg:py-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: "easeOut" }}
          className="mx-auto max-w-4xl text-center"
        >
          <p className="font-mono text-xs font-medium uppercase tracking-[0.24em] text-primary sm:text-sm">
            Build your future in tech
          </p>
          <h1 className="mt-4 font-heading text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl">
            Learn Tech Skills That{" "}
            <span className="gradient-text">Actually Matter</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Learn Python, Java, Web Development, Full Stack &amp; Data Science
            online with structured 6-month courses starting at{" "}
            <span className="font-semibold text-primary">₹1499 per month</span>.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
            <Button variant="glow" size="xl" asChild>
              <Link to="/courses">
                Explore Courses
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="outline-glow" size="xl" asChild>
              <Link to="/contact">Contact Us</Link>
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
