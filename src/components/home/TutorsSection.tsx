import { motion } from "framer-motion";
import tutor1Image from "@/assets/tutors/tutor1.png";
import tutor2Image from "@/assets/tutors/tutor2.jpeg";
import tutor3Image from "@/assets/tutors/tutor3.jpeg";
import tutor4Image from "@/assets/tutors/tutor4.jpeg";
import tutor5Image from "@/assets/tutors/tutor5.jpeg"

const tutors = [
  {
    name: "Rishikesh Ragav",
    role: "CyberSecurity Tutor ",
    description: "Teaches Cybersecurity with practical examples, threat analysis, and security problem-solving for confident learners..",
    image: tutor1Image,
    imagePosition: "50% 20%",
  },
  {
    name: "Sharumathi",
    role: "Python Tutor ",
    description: "Helps students build Python skills through clear lessons, real-world examples, and hands-on coding practice.",
    image: tutor2Image,
    imagePosition: "50% 20%",
  },
  {
    name: "Harini",
    role: "Machine Learning",
    description: "Guides learners through ML concepts, data patterns, and project-based understanding with simple explanations.",
    image: tutor3Image,
    imagePosition: "50% 18%",
  },
  {
    name: "Durga Devi",
    role: "Web Development",
    description: "Supports students in mastering HTML, CSS, JavaScript, and modern web design with beginner-friendly guidance.",
    image: tutor4Image,
    imagePosition: "50% 18%",
  },
  {
    name: "Baskar",
    role: "Java Tutor",
    description: "Guide students to master Java basics, OOP concepts, and real-world problem-solving through beginner-friendly, structured guidance.",
    image: tutor5Image,
    imagePosition: "50% 15%",
  },
];

export const TutorsSection = () => {
  const renderTutorCards = (isClone = false) => (
    <div
      className="tutor-marquee-group flex shrink-0 gap-5 pr-5"
      aria-hidden={isClone || undefined}
    >
      {tutors.map((tutor, index) => (
        <article
          key={`${index}-${tutor.name}`}
          className="glass-card-glow flex min-h-[220px] w-[min(82vw,22rem)] shrink-0 items-start gap-4 p-5"
        >
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-4 border-background shadow-lg bg-muted">
            <img
              src={tutor.image}
              alt={isClone ? "" : `${tutor.name}, ${tutor.role}`}
              className="h-full w-full object-cover"
              style={{ objectPosition: tutor.imagePosition }}
            />
          </div>
          <div>
            <h3 className="text-xl font-bold font-heading">{tutor.name}</h3>
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-primary dark:text-[hsl(280_85%_68%)]">
              {tutor.role}
            </p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {tutor.description}
            </p>
          </div>
        </article>
      ))}
    </div>
  );

  return (
    <section className="py-12 md:py-16 lg:py-24 relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-heading">
            Meet our <span className="gradient-text">Tutor</span>
          </h2>
        </motion.div>

        <div
          className="tutor-marquee overflow-hidden"
          aria-label="CodeRi8 tutors"
          onMouseEnter={(event) => {
            event.currentTarget.dataset.paused = "true";
          }}
          onMouseLeave={(event) => {
            delete event.currentTarget.dataset.paused;
          }}
          onFocusCapture={(event) => {
            event.currentTarget.dataset.paused = "true";
          }}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              delete event.currentTarget.dataset.paused;
            }
          }}
        >
          <div className="tutor-marquee-track flex w-max">
            {renderTutorCards()}
            {renderTutorCards(true)}
          </div>
        </div>
      </div>
    </section>
  );
};
