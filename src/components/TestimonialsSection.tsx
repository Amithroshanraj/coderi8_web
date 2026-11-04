import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Quote } from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";

const testimonials = [
  {
    name: "Anantharaj R.",
    course: "Python Programming",
    feedback:
      "I have successfully completed the Python Programming course through Coderi8's online learning platform. My trainer, Ms. Sharumathi, explained every concept clearly and made learning Python easy and interesting. This course helped me improve my Python programming knowledge, logical thinking, problem-solving abilities, and practical coding skills.",
  },
  {
    name: "Vimalsathyan SR",
    course: "Python Programming",
    feedback:
      "The Python course was very useful and informative. The trainer explained all the concepts clearly. The hands-on practice sessions helped me understand Python better. Overall, it was a great learning experience.",
  },
  {
    name: "Sivanesan",
    course: "Python Programming",
    feedback:
      "Your teaching is Good in Python. Your explanations were clear and easy to understand. I learned many new concepts and improved my programming skills. After three months I learned new informations. Thank you.",
  },
  {
    name: "Shreevishwa",
    course: "Python Programming",
    feedback:
      "I started with zero knowledge but now I can learn easy. I improved nothing to something from this course. Thankyou...",
  },
  {
    name: "Santhosh",
    course: "Python Programming",
    feedback:
      "Your teaching has been truly amazing and excellent. We feel much more comfortable and confident since you started teaching us. You make learning easier and more enjoyable for us. Thank you!",
  },
  {
    name: "Kaviya",
    course: "Web Development",
    feedback:
      "My 6-month Web Development course at Coderi8 was a wonderful experience. I learned new technologies, improved my practical skills, and gained more knowledge about web development. The trainers were supportive and helpful throughout the course. Thank you, Coderi8, for providing me with this valuable learning opportunity.",
  },
  {
    name: "Kavi priya",
    course: "Web Development",
    feedback:
      "My Web Development course at CodeRi8 was a great learning experience. I learned many new things about HTML, CSS, and web development. The practical sessions helped me improve my coding skills and confidence. The trainer explained every topic clearly and supported me throughout the course. Thank you, Ma’am, for your guidance and encouragement. I am really happy to be a part of this learning journey!",
  },
];

export const TestimonialsSection = () => {
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion() ?? false;

  useEffect(() => {
    if (!carouselApi || isPaused || prefersReducedMotion) return;

    const intervalId = window.setInterval(() => {
      carouselApi.scrollNext();
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [carouselApi, isPaused, prefersReducedMotion]);

  return (
    <section className="py-12 md:py-16 lg:py-24 relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-heading">
            What Our <span className="gradient-text">Students Say</span>
          </h2>
        </div>

        <div
          className="mx-auto max-w-6xl px-2 sm:px-3"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsPaused(false);
            }
          }}
        >
          <Carousel
            opts={{
              align: "start",
              loop: true,
              duration: prefersReducedMotion ? 0 : 25,
            }}
            setApi={setCarouselApi}
            aria-label="Student testimonials"
          >
            <CarouselContent>
              {testimonials.map((testimonial) => (
                <CarouselItem
                  key={testimonial.name}
                  className="basis-full sm:basis-1/2 lg:basis-1/3"
                >
                  <article
                    className="glass-card-glow flex h-full min-h-[22rem] flex-col items-start rounded-xl border-primary/20 bg-gradient-to-br from-card/95 via-background/95 to-primary/10 p-6 text-left sm:p-7"
                  >
                    <div className="mb-5 flex w-full items-center justify-between">
                      <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                        {testimonial.course}
                      </span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-accent/15">
                        <Quote aria-hidden="true" className="h-5 w-5 text-primary" />
                      </span>
                    </div>
                    <p className="flex-1 text-base leading-7 text-foreground">
                      {testimonial.feedback}
                    </p>
                    <h3 className="mt-6 w-full border-t border-border/70 pt-4 font-heading font-semibold text-primary">
                      {testimonial.name}
                    </h3>
                  </article>
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>

          <div className="mt-6 flex items-center justify-center gap-4">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="rounded-full"
              aria-label="Previous testimonial"
              onClick={() => carouselApi?.scrollPrev()}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="rounded-full"
              aria-label="Next testimonial"
              onClick={() => carouselApi?.scrollNext()}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};
