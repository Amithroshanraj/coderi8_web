export const webinar = {
  id: "skillverse-dec19",
  title: "Skillverse by CodeRi8",
  description: "Explore how to build on your academic foundation and develop practical skills that help you stand out beyond the classroom.",
  poster: new URL("../assets/poster.jpeg", import.meta.url).href,
  date: "December 19",
  time: null as string | null,
  duration: null as string | null,
  platform: null as string | null,
  fee: 149,
  learningOutcomes: [
    "Connect your academic knowledge to practical skill development.",
    "Explore how skills beyond the classroom can help you stand out.",
  ],
  registrationStatus: "open" as "open" | "closed",
};

export const webinarFee = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(webinar.fee);
