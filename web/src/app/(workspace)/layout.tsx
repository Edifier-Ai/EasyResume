import AppDocument from "@/components/shared/AppDocument";
import { metadata as documentMetadata, viewport as documentViewport } from "@/components/shared/AppDocument";
export const metadata = documentMetadata;
export const viewport = documentViewport;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppDocument>{children}</AppDocument>;
}
