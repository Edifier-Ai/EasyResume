import AppDocument from "@/components/shared/AppDocument";
import NotFound from "@/components/shared/NotFound";
import { metadata as documentMetadata, viewport as documentViewport } from "@/components/shared/AppDocument";
export const metadata = documentMetadata;
export const viewport = documentViewport;

export default function GlobalNotFound() {
  return <AppDocument><NotFound /></AppDocument>;
}
