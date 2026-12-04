import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Linkedin, Phone, Target } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import founder from "@/assets/founder1.jpeg";
import coFounder from "@/assets/coFounder.jpeg";

const coFounderBiography = [
  [
    "Akash is the Co-Founder of Coderi8 and a final-year B.E. Mechatronics Engineering student.",
    "He brings a strong foundation in engineering, technology and strategic problem-solving.",
    "With a vision for innovation, he focuses on transforming ideas into scalable initiatives.",
  ],
  [
    "He plays an active role in shaping Coderi8's strategic direction and organizational growth.",
    "He contributes to business development, platform strategy and operational execution.",
    "His leadership focuses on team coordination, collaboration and driving shared objectives.",
  ],
  [
    "He is committed to building an education ecosystem aligned with evolving industry demands.",
    "He advocates practical learning, technological advancement and skill-based development.",
    "Through Coderi8, he aims to strengthen the connection between education and industry.",
    "His mission is to create meaningful opportunities that empower the next generation of professionals.",
  ],
];

function CallButton({ name, number }: { name: string; number: string }) {
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
      className="rounded-xl border-primary/30 bg-primary/10 text-foreground shadow-[inset_0_1px_0_hsl(var(--primary)/0.18)] backdrop-blur-sm hover:border-primary/50 hover:bg-primary/20 hover:text-foreground"
    >
      <a href={`tel:+91${number}`} aria-label={`Call ${name} at ${number}`}>
        <Phone aria-hidden="true" className="text-primary" />
        {number}
      </a>
    </Button>
  );
}

function LeadershipPortrait({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <div aria-hidden="true" className="absolute -inset-2 -rotate-2 rounded-[1.8rem] border border-primary/30 bg-primary/5" />
      <div className="relative aspect-[2/3] overflow-hidden rounded-3xl border border-border bg-card p-2 shadow-xl">
        <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async"
          className="h-full w-full rounded-2xl bg-muted object-contain" />
      </div>
    </div>
  );
}

const fadeUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
};

const About = () => {
  const reducedMotion = useReducedMotion();
  const reveal = reducedMotion ? {} : fadeUp;
  return (
    <div className="min-h-svh overflow-x-hidden">
      <Navbar />
      <main className="pt-24">
        <section aria-label="CodeRi8 leadership" className="relative overflow-x-clip py-14 sm:py-20">
          <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-12 h-80 w-80 rounded-full bg-primary/10 blur-[130px]" />
          <div className="container relative mx-auto max-w-6xl px-6 sm:px-8">
            <motion.article
              {...reveal}
              transition={{ duration: 0.5 }}
              className="grid items-center gap-9 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-14 lg:gap-20"
            >
              <LeadershipPortrait src={founder} alt="Amith Roshan Raj, Founder and CEO of CodeRi8" eager />
              <div>
                <p className="text-sm font-medium text-muted-foreground">The person behind CodeRi8</p>
                <h1 className="mt-2 font-heading text-4xl font-bold tracking-tight sm:text-5xl">I&apos;m Amith Roshan Raj</h1>
                <p className="mt-4 inline-flex rounded-full border border-primary/25 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">Founder &amp; CEO of CodeRi8</p>
                <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
                  I&apos;m passionate about making technology education
                  accessible and affordable. Through CodeRi8, I aim to help
                  students develop strong technical foundations, gain practical
                  experience, and build the skills needed to succeed in the
                  technology industry.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button asChild size="lg" className="rounded-xl">
                    <a href="/courses">Explore Our Courses <ArrowUpRight aria-hidden="true" /></a>
                  </Button>
                  <Button asChild size="icon" variant="outline" className="h-11 w-11 rounded-xl">
                    <a href="https://www.linkedin.com/in/amithroshanraj-tnj-87616328a/"
                      target="_blank" rel="noopener noreferrer" aria-label="Connect on LinkedIn">
                      <Linkedin aria-hidden="true" />
                    </a>
                  </Button>
                  <CallButton name="Amith Roshan Raj" number="9344521726" />
                </div>
              </div>
            </motion.article>

            <motion.article
              {...reveal}
              transition={{ duration: 0.5 }}
              className="mt-14 grid items-center gap-9 border-t border-border pt-14 md:mt-20 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-14 md:pt-20 lg:gap-20"
            >
              <div className="md:order-2">
                <LeadershipPortrait src={coFounder} alt="Akash A, Co-Founder of CodeRi8" />
              </div>
              <div className="md:order-1">
                <h2 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">Akash A</h2>
                <p className="mt-4 inline-flex rounded-full border border-primary/25 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">Co-Founder</p>
                <div className="mt-5 space-y-4 text-base leading-relaxed text-muted-foreground">
                  {coFounderBiography.map((paragraph) => <p key={paragraph[0]}>{paragraph.join(" ")}</p>)}
                </div>
                <div className="mt-6">
                  <CallButton name="Akash A" number="9600127994" />
                </div>
              </div>
            </motion.article>
          </div>
        </section>

        {/* ───────── About section — below the fold ───────── */}
        <section className="relative border-t border-border/40 py-16 md:py-24">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <motion.div
              {...reveal}
              transition={{ duration: 0.55 }}
              className="mx-auto max-w-3xl text-center"
            >
              <p className="font-mono text-xs font-medium uppercase tracking-[0.28em] text-primary">
                Learn. Build. Grow.
              </p>
              <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                About <span className="gradient-text">CodeRi8</span>
              </h2>

              <p className="mt-5 text-base leading-8 text-justify text-muted-foreground sm:text-lg">
                CodeRi8 is an online technology learning platform dedicated to
                helping students gain practical programming knowledge and
                industry-relevant skills through structured courses, guided
                learning, hands-on projects, and career-focused opportunities.
                We offer courses such as{" "}
                <span className="font-medium text-purple-500">
                  Python, Java, Full Stack Development, Data Science, Cyber
                  Security, SQL, and Data Structures & Algorithms (DSA)
                </span>
                . We also provide{" "}
                <span className="font-medium text-purple-500">
                  internship opportunities, website development services for
                  businesses, and guidance for final-year student projects
                </span>
                , helping learners gain practical experience, turn their ideas
                into real-world solutions, and build confidence for their future
                careers.
              </p>
            </motion.div>



            <motion.div
              {...reveal}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="relative mt-10 overflow-hidden rounded-3xl border border-primary/30 bg-card/70 p-6 backdrop-blur sm:p-10"
            >
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl" />
              <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                  <Target className="h-7 w-7" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-xs font-medium uppercase tracking-[0.28em] text-primary">
                    Our goal
                  </p>
                  <h3 className="mt-2 font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                    Quality Education at an Affordable Price
                  </h3>
                  <p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                    Our goal is to offer quality education at an affordable
                    price, ensuring that every student has the opportunity to
                    learn, grow, and build a successful future in technology.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default About;
