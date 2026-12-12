import AppDocument from "@/components/shared/AppDocument";
import { PublicAnalytics } from "@/components/analytics/PublicAnalytics";
import { SiteHeader } from "@/components/site/SiteChrome";
import { SiteFooter } from "@/components/home/landing/Closing";
import { metadata as documentMetadata, viewport as documentViewport } from "@/components/shared/AppDocument";
export const metadata = documentMetadata;
export const viewport = documentViewport;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AppDocument analytics={<PublicAnalytics />}>
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </div>
    </AppDocument>
  );
}
