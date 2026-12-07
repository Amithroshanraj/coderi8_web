import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const outcomesByCourse: Record<string, string[]> = {
  "Python Programming": [
    "Understand Python fundamentals.",
    "Develop logical thinking and problem-solving skills.",
    "Build simple Python applications.",
    "Gain hands-on programming experience.",
  ],
  "Java Programming": [
    "Understand Java syntax and core concepts.",
    "Apply object-oriented programming principles.",
    "Work with classes, objects, and exception handling.",
    "Develop practical Java applications.",
  ],
  "Full Stack Development": [
    "Understand frontend and backend development.",
    "Build responsive web interfaces.",
    "Connect applications to databases and APIs.",
    "Develop complete web applications.",
  ],
  "Data Science": [
    "Understand data analysis fundamentals.",
    "Work with Python libraries for data analysis.",
    "Interpret and visualize datasets.",
    "Extract meaningful insights from data.",
  ],
  "Cyber Security": [
    "Understand cybersecurity fundamentals.",
    "Identify common security threats and vulnerabilities.",
    "Learn basic network and application security.",
    "Practice safe and responsible security techniques.",
  ],
  "SQL Database": [
    "Understand relational database concepts.",
    "Write SQL queries to retrieve and manipulate data.",
    "Use joins, filtering, and aggregate functions.",
    "Design and manage basic database structures.",
  ],
  "Data Structure & Algorithms": [
    "Understand arrays, linked lists, stacks, and queues.",
    "Learn searching and sorting algorithms.",
    "Analyze basic time and space complexity.",
    "Improve problem-solving skills using Java.",
  ],
  "Data Structure & Algorithms[Java]": [
    "Understand arrays, linked lists, stacks, and queues.",
    "Learn searching and sorting algorithms.",
    "Analyze basic time and space complexity.",
    "Improve problem-solving skills using Java.",
  ],
  "Data Structures & Algorithms (Java)": [
    "Understand arrays, linked lists, stacks, and queues.",
    "Learn searching and sorting algorithms.",
    "Analyze basic time and space complexity.",
    "Improve problem-solving skills using Java.",
  ],
  "Web Development": [
    "Build responsive websites with HTML and CSS.",
    "Add interactivity with JavaScript.",
    "Create accessible and mobile-friendly interfaces.",
    "Practice by building complete web pages.",
  ],
};

type CourseFlipCardProps = {
  courseTitle: string;
  children: ReactNode;
};

export const CourseFlipCard = ({ courseTitle, children }: CourseFlipCardProps) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const outcomes = outcomesByCourse[courseTitle];

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (
      event.pointerType === "touch" &&
      event.target instanceof Element &&
      !event.target.closest("button, a")
    ) {
      setIsFlipped((flipped) => !flipped);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.target === event.currentTarget &&
      (event.key === "Enter" || event.key === " ")
    ) {
      event.preventDefault();
      setIsFlipped((flipped) => !flipped);
    }
  };

  return (
    <div
      className="course-flip-scene"
      data-flipped={isFlipped}
      role="group"
      aria-label={`${courseTitle} course card. Focus and press Enter or Space to view course outcomes.`}
      tabIndex={0}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
    >
      <div className="course-flip-inner">
        <div className="course-flip-face course-flip-front">{children}</div>
        <div className="course-flip-face course-flip-back glass-card p-6 lg:p-8">
          <h3 className="text-xl font-bold font-heading text-foreground">
            Course Outcomes
          </h3>
          <ul className="mt-5 space-y-3">
            {outcomes.map((outcome) => (
              <li
                key={outcome}
                className="flex items-start gap-3 text-sm leading-6 text-muted-foreground"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                />
                <span>{outcome}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
