import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BarChart3,
  BrainCircuit,
  Code2,
  FolderKanban,
  Network,
  Shield,
  Terminal,
  UsersRound,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const internshipDomains = [
  { title: "Web Development", formDomain: "Web Development", icon: Code2 },
  { title: "Python Development", formDomain: "Python Development", icon: Terminal },
  {
    title: "AI/ML",
    formDomain: "AI & Machine Learning",
    icon: BrainCircuit,
  },
  { title: "Data Science", formDomain: "Data Science", icon: BarChart3 },
  {
    title: "Machine Learning",
    formDomain: "AI & Machine Learning",
    icon: Network,
  },
  { title: "Cyber Security", formDomain: "Cyber Security", icon: Shield },
];

const internshipBenefits = [
  { label: "Real-time Projects", icon: FolderKanban },
  { label: "Mentorship Support", icon: UsersRound },
  { label: "Internship Certificate", icon: Award },
];

const durationOptions = ["15 Days", "30 Days"] as const;
type InternshipDuration = (typeof durationOptions)[number];
type ApplicationSelection = {
  domain: string;
  title: string;
  duration: InternshipDuration;
};

const buildApplicationUrl = (selection: ApplicationSelection) => {
  const url = new URL(
    "https://docs.google.com/forms/d/e/1FAIpQLSdXYPYVS7cr3M4AFDKRBISGHGA9yJsML-jRkF8XhtCc0AT44A/viewform",
  );
  url.searchParams.set("embedded", "true");
  url.searchParams.set("entry.67192015", selection.domain);

  if (selection.duration === "15 Days") {
    url.searchParams.set("entry.1896165608", "15 Days – ₹2000");
  }

  return url.toString();
};

const InternshipCard = ({
  domain,
  index,
  reducedMotion,
  onApply,
}: {
  domain: (typeof internshipDomains)[number];
  index: number;
  reducedMotion: boolean;
  onApply: (selection: ApplicationSelection) => void;
}) => {
  const [duration, setDuration] = useState<InternshipDuration>("15 Days");
  const DomainIcon = domain.icon;

  return (
    <motion.article
      initial={reducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay: reducedMotion ? 0 : (index % 3) * 0.08 }}
      whileHover={reducedMotion ? undefined : { y: -5 }}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-card to-primary/[0.08] p-6 shadow-lg shadow-black/10 transition-[border-color,box-shadow] duration-300 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10 sm:p-7"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-accent/60" />

      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-primary/20 to-fuchsia-500/10 text-primary">
          <DomainIcon aria-hidden="true" className="h-6 w-6" />
        </span>
        <h2 className="pt-1 font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {domain.title}
        </h2>
      </div>

      <div className="mt-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Choose duration
        </p>
        <div
          className="grid grid-cols-2 gap-2 rounded-xl border border-border/70 bg-background/50 p-1"
          role="group"
          aria-label={`${domain.title} internship duration`}
        >
          {durationOptions.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={duration === option}
              onClick={() => setDuration(option)}
              className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                duration === option
                  ? "bg-gradient-to-r from-primary to-fuchsia-600 text-primary-foreground shadow-md shadow-primary/20"
                  : "text-muted-foreground hover:bg-primary/10 hover:text-foreground"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-6 flex-1 space-y-3">
        {internshipBenefits.map(({ label, icon: BenefitIcon }) => (
          <li
            key={label}
            className="flex items-center gap-3 text-sm text-muted-foreground"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BenefitIcon aria-hidden="true" className="h-4 w-4" />
            </span>
            {label}
          </li>
        ))}
      </ul>

      <Button
        type="button"
        variant="glow"
        className="mt-7 w-full justify-center bg-gradient-to-r from-primary to-fuchsia-600 text-primary-foreground transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/25"
        onClick={() =>
          onApply({
            domain: domain.formDomain,
            title: domain.title,
            duration,
          })
        }
      >
        Apply for Internship
        <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
      </Button>
    </motion.article>
  );
};

const Internship = () => {
  const [application, setApplication] = useState<ApplicationSelection | null>(
    null,
  );
  const dialogTitleRef = useRef<HTMLHeadingElement>(null);
  const prefersReducedMotion = useReducedMotion() ?? false;

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="pt-24">
        <section className="relative py-20 sm:py-24">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent" />

          <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mb-12 text-center sm:mb-14"
            >
              <h1 className="text-4xl font-bold font-heading sm:text-5xl lg:text-6xl">
                Find Your{" "}
                <span className="gradient-text">Internship Path</span>
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                Choose a domain and duration to start building practical skills
                with guided internship experience.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {internshipDomains.map((domain, index) => (
                <InternshipCard
                  key={domain.title}
                  domain={domain}
                  index={index}
                  reducedMotion={prefersReducedMotion}
                  onApply={setApplication}
                />
              ))}
            </div>
          </div>
        </section>
      </main>

      <Dialog
        open={application !== null}
        onOpenChange={(open) => {
          if (!open) setApplication(null);
        }}
      >
        {application && (
          <DialogContent
            className="flex max-h-[92vh] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl border-primary/25 bg-background p-0 shadow-2xl shadow-primary/10"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              dialogTitleRef.current?.focus();
            }}
          >
            <div className="border-b border-border/70 px-5 py-4 pr-14 sm:px-6">
              <DialogTitle
                ref={dialogTitleRef}
                tabIndex={-1}
                className="font-heading text-lg font-semibold"
              >
                Apply for {application.title}
              </DialogTitle>
              <DialogDescription className="mt-1">
                Selected duration: {application.duration}
              </DialogDescription>
            </div>
            <iframe
              src={buildApplicationUrl(application)}
              className="min-h-[65vh] w-full flex-1 border-0"
              title={`${application.title} internship application form`}
              loading="lazy"
            />
          </DialogContent>
        )}
      </Dialog>

      <Footer />
    </div>
  );
};

export default Internship;
