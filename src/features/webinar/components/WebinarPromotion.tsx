import { useEffect, useState } from "react";
import { Link, useMatch } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Check, Clock, Timer, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import poster from "@/assets/webinar/poster.jpeg";
import { webinar } from "@/features/webinar/config";

export function WebinarPoster({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`relative mx-auto w-full [container-type:inline-size] ${compact ? "max-w-56 sm:max-w-none" : "max-w-md motion-safe:transition-transform motion-safe:hover:scale-[1.02]"}`}>
      <img
        src={poster}
        alt="Skillverse live webinar brochure"
        width={1149}
        height={1369}
        decoding="async"
        loading={compact ? "eager" : "lazy"}
        className="block h-auto w-full rounded-2xl border border-border shadow-xl"
      />
      <span className="absolute left-[29.5%] top-[64.75%] grid h-[10.55%] w-[22.1%] place-items-center bg-[#fafafa]">
        <span className="grid h-[68%] w-[95%] place-items-center self-end rounded-full bg-[#68008c] text-center font-bold leading-none text-white [font-size:4.7cqw]">FREE</span>
      </span>
    </div>
  );
}

export function WebinarDetails() {
  const details = [
    { label: "Date", value: webinar.date, icon: CalendarDays },
    { label: "Time", value: webinar.time, icon: Clock },
    { label: "Duration", value: webinar.duration, icon: Timer },
    { label: "Meeting platform", value: webinar.platform, icon: Video },
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3">
        {details.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-border bg-card p-3 sm:p-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{label}
            </dt>
            <dd className="mt-1 font-semibold">{value ?? "To be announced"}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h3 className="font-heading text-lg font-semibold">What you’ll learn</h3>
        <ul className="mt-2 space-y-2 text-muted-foreground">
          {webinar.learningOutcomes.map((outcome) => (
            <li key={outcome} className="flex items-start gap-2">
              <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{outcome}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function RegisterLink({ onClick }: { onClick?: () => void }) {
  return (
    <Button asChild size="lg" className="rounded-xl px-7 motion-safe:transition-transform motion-safe:hover:-translate-y-0.5">
      <Link to="/webinar" onClick={onClick}>Register Now</Link>
    </Button>
  );
}

export function WebinarSection() {
  const reducedMotion = useReducedMotion();
  return (
    <section aria-labelledby="webinar-promotion" className="border-y border-border bg-muted/30 py-16 sm:py-24">
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="container mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 md:grid-cols-2 lg:gap-16"
      >
        <WebinarPoster />
        <div className="space-y-5">
          <div>
            <p className="text-sm font-semibold text-primary">Upcoming Webinar</p>
            <h2 id="webinar-promotion" className="mt-2 font-heading text-4xl font-bold tracking-tight sm:text-5xl">{webinar.title}</h2>
          </div>
          <p className="text-lg leading-relaxed text-muted-foreground">{webinar.description}</p>
          <WebinarDetails />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-5">
            <p className="font-semibold">Free registration</p>
            <RegisterLink />
          </div>
        </div>
      </motion.div>
    </section>
  );
}

const promotionKey = `coderi8:webinar-promotion:${webinar.id}`;
const loadedOnHome = window.location.pathname === "/";
let shown = false;

export function WebinarPopup() {
  const isWebinarPage = useMatch("/webinar");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isWebinarPage || shown || webinar.registrationStatus !== "open") return;
    try {
      if (!loadedOnHome && sessionStorage.getItem(promotionKey)) return;
    } catch {
      // The in-memory flag covers the current page when storage is blocked.
    }
    const timer = window.setTimeout(() => {
      shown = true;
      try {
        sessionStorage.setItem(promotionKey, "seen");
      } catch {
        // The dialog can still open when storage is blocked.
      }
      setOpen(true);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [isWebinarPage]);

  return (
    <Dialog open={open && !isWebinarPage} onOpenChange={setOpen}>
      <DialogContent
        className="z-[60] max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl p-5 sm:p-7 motion-reduce:animate-none"
      >
        <div className="grid items-center gap-5 sm:grid-cols-[2fr_3fr]">
          <WebinarPoster compact />
          <div className="space-y-3">
            <p className="text-sm font-semibold text-primary">Upcoming Webinar</p>
            <DialogTitle className="font-heading text-3xl leading-tight">{webinar.title}</DialogTitle>
            <DialogDescription className="text-base">{webinar.description}</DialogDescription>
            <p className="font-semibold">{webinar.date} · Free registration</p>
            <RegisterLink onClick={() => setOpen(false)} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
