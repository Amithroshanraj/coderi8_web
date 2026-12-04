import { webinar } from "./config";

export const webinarPageTitle = `${webinar.title} | Webinar Registration`;
const canonical = "https://coderi8.com/webinar";

export const webinarMetadata = [
  { element: "meta", key: "name", name: "title", attribute: "content", value: webinarPageTitle },
  { element: "meta", key: "name", name: "description", attribute: "content", value: webinar.description },
  { element: "link", key: "rel", name: "canonical", attribute: "href", value: canonical },
  { element: "meta", key: "property", name: "og:title", attribute: "content", value: webinarPageTitle },
  { element: "meta", key: "property", name: "og:description", attribute: "content", value: webinar.description },
  { element: "meta", key: "property", name: "og:url", attribute: "content", value: canonical },
  { element: "meta", key: "name", name: "twitter:title", attribute: "content", value: webinarPageTitle },
  { element: "meta", key: "name", name: "twitter:description", attribute: "content", value: webinar.description },
  { element: "meta", key: "name", name: "twitter:url", attribute: "content", value: canonical },
];
