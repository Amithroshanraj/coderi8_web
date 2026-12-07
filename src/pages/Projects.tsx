import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Code2,
  Database,
  ImageOff,
  Monitor,
  Smartphone,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import campConnectImage from "@/assets/projects/p1.jpeg";
import skillPathImage from "@/assets/projects/p2.jpeg";
import airsImage from "@/assets/projects/p3.jpeg";
import nutriFitImage from "@/assets/projects/p4.jpeg";
import fitLifeImage from "@/assets/projects/p5.jpeg";
import sosImage from "@/assets/projects/p6.jpeg";
import studyzerImage from "@/assets/projects/p7.jpeg";
import spBricknovaImage from "@/assets/projects/sp-bricknova.webp";

const guidedProjects = [
  {
    id: "campconnect",
    title: "CampConnect",
    description:
      "A college management app for managing students, courses, events, and campus activities.",
    image: campConnectImage,
    alt: "CampConnect college management app preview",
  },
  {
    id: "skillpath",
    title: "SkillPath",
    description:
      "A career guidance app focused on career guidance and learning paths.",
    image: skillPathImage,
    alt: "SkillPath career guidance app preview",
  },
  {
    id: "airs",
    title: "Airs",
    description: "A resume scanner app to scan, analyze, and improve your resume.",
    image: airsImage,
    alt: "Airs resume scanner app preview",
  },
  {
    id: "nutrifit",
    title: "NutriFit",
    description: "A diet planner app for nutrition and calorie tracking.",
    image: nutriFitImage,
    alt: "NutriFit diet planner app preview",
  },
  {
    id: "fitlife",
    title: "FitLife",
    description: "A fitness tracking app to track workouts and calories.",
    image: fitLifeImage,
    alt: "FitLife fitness tracking app preview",
  },
  {
    id: "sos",
    title: "SOS",
    description:
      "An emergency assistance app with a real-time alert system and location sharing.",
    image: sosImage,
    alt: "SOS emergency assistance app preview",
  },
  {
    id: "studyzer",
    title: "Studyzer",
    description: "A student productivity app for task and study management.",
    image: studyzerImage,
    alt: "Studyzer student productivity app preview",
  },
];

const services = [
  {
    id: "web-development",
    title: "Web Development",
    description:
      "Modern, responsive, and professional websites designed to grow your business online.",
    icon: Monitor,
  },
  {
    id: "app-development",
    title: "App Development",
    description:
      "User-friendly mobile applications built to deliver seamless digital experiences.",
    icon: Smartphone,
  },
  {
    id: "erp-development",
    title: "ERP Development",
    description:
      "Smart business management systems that simplify workflows and improve efficiency.",
    icon: Database,
  },
];

type GuidedProject = (typeof guidedProjects)[number];

const ProjectCard = ({
  project,
  index,
  reduceMotion,
}: {
  project: GuidedProject;
  index: number;
  reduceMotion: boolean;
}) => {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.35,
        delay: reduceMotion ? 0 : (index % 3) * 0.06,
      }}
      whileHover={reduceMotion ? undefined : { y: -4 }}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-primary/15 bg-card/80 text-left shadow-lg shadow-black/10 transition-[border-color,box-shadow] duration-300 hover:border-primary/45 hover:shadow-xl hover:shadow-primary/10 ${
        index === 6 ? "lg:col-start-2" : ""
      }`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-background">
        {imageFailed ? (
          <div
            role="img"
            aria-label={`${project.title} image unavailable`}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground"
          >
            <ImageOff aria-hidden="true" className="h-7 w-7 opacity-60" />
            <span className="text-xs">Project preview unavailable</span>
          </div>
        ) : (
          <img
            src={project.image}
            alt={project.alt}
            loading="eager"
            decoding="async"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]"
          />
        )}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Project {String(index + 1).padStart(2, "0")}
        </span>
        <h3 className="mt-2 font-heading text-xl font-bold tracking-tight">
          {project.title}
        </h3>
        <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
          {project.description}
        </p>
        <span className="mt-5 inline-flex w-fit items-center rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
          Guided Project
        </span>
      </div>
    </motion.article>
  );
};

const Projects = () => {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="pt-24">
        <section className="relative overflow-hidden py-14 sm:py-18 lg:py-20">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent" />
          <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
            <header className="mx-auto mb-14 max-w-3xl text-center sm:mb-16">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
                <Code2 aria-hidden="true" className="h-4 w-4" />
                CodeRi8 Portfolio
              </span>
              <h1 className="mt-5 font-heading text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
                Projects <span className="gradient-text">&amp; Services</span>
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                Explore student projects guided by CodeRi8 and the digital
                solutions we build for businesses.
              </p>
            </header>

            <section aria-labelledby="business-projects-heading" className="mb-16 sm:mb-20">
              <h2 id="business-projects-heading" className="mb-6 text-center font-heading text-2xl font-bold sm:text-3xl">
                Business Projects
              </h2>
              <article className="mx-auto grid max-w-5xl items-center overflow-hidden rounded-2xl border border-primary/15 bg-card/80 shadow-lg shadow-black/10 md:grid-cols-[3fr_2fr]">
                <img
                  src={spBricknovaImage}
                  alt="SP Bricknova homepage featuring construction materials and a request-a-quote button"
                  width={1446}
                  height={701}
                  decoding="async"
                  className="h-auto w-full"
                />
                <div className="p-5 sm:p-7">
                  <h3 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">SP Bricknova</h3>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    A website for a construction materials supplier serving Chennai and surrounding areas, with product information and quote requests.
                  </p>
                  <Button asChild className="mt-5">
                    <a href="https://spbricknova.com/" target="_blank" rel="noopener noreferrer">
                      Visit Website <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </Button>
                </div>
              </article>
            </section>

            <section aria-labelledby="guided-projects-heading">
              <header className="mx-auto mb-8 max-w-2xl text-center sm:mb-10">
                <h2
                  id="guided-projects-heading"
                  className="font-heading text-2xl font-bold sm:text-3xl"
                >
                  Projects We&apos;ve Guided
                </h2>
                <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                  Explore practical projects developed with guidance and
                  mentorship from CodeRi8.
                </p>
              </header>

              <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {guidedProjects.map((project, index) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    index={index}
                    reduceMotion={reduceMotion}
                  />
                ))}
              </div>
            </section>

            <section
              aria-labelledby="what-we-build-heading"
              className="mt-20 border-t border-border/60 pt-16 sm:mt-24 sm:pt-20"
            >
              <header className="mx-auto mb-8 max-w-2xl text-center sm:mb-10">
                <span className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
                  Digital solutions
                </span>
                <h2
                  id="what-we-build-heading"
                  className="mt-3 font-heading text-2xl font-bold sm:text-3xl"
                >
                  What We Build
                </h2>
                <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                  We turn your business ideas into powerful digital solutions.
                </p>
              </header>

              <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {services.map((service, index) => {
                  const ServiceIcon = service.icon;

                  return (
                    <motion.article
                      key={service.id}
                      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.35,
                        delay: reduceMotion ? 0 : index * 0.07,
                      }}
                      whileHover={reduceMotion ? undefined : { y: -4 }}
                      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card/70 p-6 shadow-lg shadow-black/10 transition-[border-color,box-shadow] duration-300 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10 sm:p-7"
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent opacity-70" />
                      <span
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/20 via-fuchsia-500/10 to-accent/20 text-primary shadow-inner shadow-primary/10 ${
                          reduceMotion
                            ? ""
                            : "transition-transform duration-300 group-hover:scale-105"
                        }`}
                      >
                        <ServiceIcon
                          aria-hidden="true"
                          className="h-7 w-7"
                          strokeWidth={1.8}
                        />
                      </span>
                      <span className="mt-6 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-primary/80">
                        Service {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="mt-2 font-heading text-xl font-bold tracking-tight">
                        {service.title}
                      </h3>
                      <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                        {service.description}
                      </p>
                      <div className="mt-6 h-1 w-12 rounded-full bg-gradient-to-r from-primary to-fuchsia-500 transition-all duration-300 group-hover:w-20" />
                    </motion.article>
                  );
                })}
              </div>
            </section>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Projects;
