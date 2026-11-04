import { color, motion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  Binary,
  BrainCircuit,
  Braces,
  Code2,
  Database,
  Linkedin,
  Shield,
  Target,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import amithPhoto from "@/assets/amith-photo.jpg.jpeg";
import founder from "@/assets/founder1.jpeg";

const courses = [
  { title: "Python Programming", icon: Braces },
  { title: "Java Programming", icon: Code2 },
  { title: "Full Stack Development", icon: Code2 },
  { title: "Data Science", icon: BarChart3 },
  { title: "Cyber Security", icon: Shield },
  { title: "SQL Database", icon: Database },
  { title: "Data Structure & Algorithms", icon: Binary },
  { title: "Artificial Intelligence & Machine Learning", icon: BrainCircuit },
];

const fadeUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
};

const About = () => {
  return (
    <div className="min-h-svh overflow-x-hidden">
      <Navbar />
      <main className="pt-24">
        {/* ───────── Hero: image LEFT, text RIGHT — fits one screen on desktop ───────── */}
        <section className="relative flex items-center overflow-x-clip py-10 md:h-[calc(100svh-6rem)] md:py-0">
          <div className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-primary/10 blur-[130px]" />
          <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-accent/10 blur-[130px]" />

          <div className="container relative z-10 mx-auto px-6 sm:px-8 lg:px-10">
            <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 md:grid-cols-2 md:gap-[clamp(1.5rem,5vw,5rem)]">
              {/* IMAGE — left */}
              <motion.div
                initial={{ opacity: 0, x: -32 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.7 }}
                className="flex justify-center md:justify-start lg:justify-center"
              >
                {/* Height-driven on desktop so it can never exceed the viewport */}
                <div className="relative aspect-[2/3] w-full max-w-[360px] md:h-[clamp(320px,calc(100svh-11rem),640px)] md:w-auto md:max-w-none">
                  {/* tilted outer outline */}
                  <div className="absolute -inset-x-3 -inset-y-4 -rotate-[3deg] rounded-[2rem] border border-primary/30 bg-primary/[0.03] shadow-[0_0_60px_-20px_hsl(var(--primary)/0.5)]" />
                  {/* inner card */}
                  <div className="relative h-full w-full rounded-[1.75rem] border border-border/70 bg-card/80 p-3 backdrop-blur">
                    <div className="relative h-full w-full overflow-hidden rounded-2xl bg-muted">
                      <img
                        src={founder}
                        alt="Amith Roshan Raj, Founder and CEO of CodeRi8"
                        className="h-full w-full object-contain object-center"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-background/60 to-transparent" />

                      {/* name tag */}
                      <div className="absolute bottom-4 left-4 rounded-xl border border-border/80 bg-background/85 px-4 py-2.5 shadow-lg backdrop-blur-md">
                        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-primary">
                          Founder &amp; CEO
                        </p>
                        <p className="mt-0.5 text-sm font-semibold">
                          Amith Roshan Raj
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* TEXT — right */}
              <motion.div
                initial={{ opacity: 0, x: 32 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="text-center md:text-left"
              >
                <p className="font-mono text-[clamp(0.65rem,0.9vw,0.75rem)] font-medium uppercase tracking-[0.28em] text-primary">
                  The person behind CodeRi8
                </p>

                <h1 className="mt-[clamp(0.75rem,2vh,1.25rem)] whitespace-nowrap font-heading text-[clamp(1.5rem,3.3vw,3.25rem)] font-bold leading-[1.1] tracking-tight">
                  I&apos;m Amith Roshan Raj
                </h1>

                <p className="mt-[clamp(0.5rem,1.5vh,0.9rem)] font-heading text-[clamp(1.125rem,2.2vw,1.75rem)] font-medium text-primary">
                  Founder &amp; CEO of CodeRi8
                </p>

                <p className="mx-auto mt-[clamp(1rem,3vh,1.75rem)] max-w-xl text-[clamp(0.95rem,1.25vw,1.125rem)] leading-[1.75] text-muted-foreground md:mx-0">
                  I&apos;m passionate about making technology education
                  accessible and affordable. Through CodeRi8, I aim to help
                  students develop strong technical foundations, gain practical
                  experience, and build the skills needed to succeed in the
                  technology industry.
                </p>

                <div className="mt-[clamp(1.25rem,4vh,2.25rem)] flex items-center justify-center gap-3 md:justify-start">
                  <Button asChild size="lg" className="rounded-xl">
                    <a href="/courses">
                      Explore Our Courses
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  </Button>
                  <Button
                    asChild
                    size="icon"
                    variant="outline"
                    className="h-11 w-11 rounded-xl"
                  >
                    <a
                      href="https://www.linkedin.com/in/amithroshanraj-tnj-87616328a/"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Connect on LinkedIn"
                    >
                      <Linkedin aria-hidden="true" />
                    </a>
                  </Button>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ───────── About section — below the fold ───────── */}
        <section className="relative border-t border-border/40 py-16 md:py-24">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <motion.div
              {...fadeUp}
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

            {/* <motion.div
              {...fadeUp}
              transition={{ duration: 0.55, delay: 0.05 }}
              className="mt-12"
            >
              <h3 className="mb-5 text-center font-mono text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                Courses we offer
              </h3>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {courses.map((course) => (
                  <li
                    key={course.title}
                    className="group flex flex-col gap-4 rounded-2xl border border-border/70 bg-card/60 p-5 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_20px_50px_-30px_hsl(var(--primary)/0.6)]"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <course.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold leading-snug sm:text-base">
                      {course.title}
                    </span>
                  </li>
                ))}
              </ul>
            </motion.div> */}

            <motion.div
              {...fadeUp}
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
