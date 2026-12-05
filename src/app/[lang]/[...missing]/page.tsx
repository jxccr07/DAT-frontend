import { notFound } from "next/navigation";

// Any unknown path inside a locale shows the site's own 404 page instead of the framework default.
export default function Missing() {
  notFound();
}
