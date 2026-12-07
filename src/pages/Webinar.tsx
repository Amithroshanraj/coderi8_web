import { useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { WebinarDetails, WebinarPoster } from "@/features/webinar/components/WebinarPromotion";
import { WebinarRegistration } from "@/features/webinar/components/WebinarRegistration";
import { webinar } from "@/features/webinar/config";
import { webinarMetadata, webinarPageTitle } from "@/features/webinar/metadata";

export default function Webinar() {
  useEffect(() => {
    window.scrollTo(0, 0);
    const heading = document.getElementById("webinar-title");
    // The loader hides its children from assistive technology during first load.
    if (!heading?.closest('[aria-hidden="true"]')) heading?.focus({ preventScroll: true });

    const title = document.querySelector("title")?.dataset.siteValue ?? document.title;
    document.title = webinarPageTitle;
    const metadata = webinarMetadata.map(({ element: tag, key, name, attribute, value }) => {
      const element = document.querySelector<HTMLElement>(`${tag}[${key}="${name}"]`);
      const previous = element?.dataset.siteValue ?? element?.getAttribute(attribute);
      element?.setAttribute(attribute, value);
      return { element, attribute, previous };
    });

    return () => {
      document.title = title;
      metadata.forEach(({ element, attribute, previous }) => {
        if (previous != null) element?.setAttribute(attribute, previous);
      });
    };
  }, []);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="container mx-auto max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pb-24 sm:pt-36">
        <header className="mb-9 max-w-3xl sm:mb-12">
          <p className="text-sm font-semibold text-primary">Live webinar</p>
          <h1 id="webinar-title" tabIndex={-1} className="mt-2 font-heading text-4xl font-bold tracking-tight sm:text-6xl">{webinar.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{webinar.description}</p>
        </header>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12">
          <section aria-labelledby="webinar-details" className="order-2 space-y-5 lg:order-1">
            <WebinarPoster />
            <h2 id="webinar-details" className="font-heading text-2xl font-bold">Webinar details</h2>
            <WebinarDetails />
          </section>
          <div className="order-1 lg:order-2">
            <WebinarRegistration />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
