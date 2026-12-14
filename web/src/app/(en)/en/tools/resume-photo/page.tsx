import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EnResumePhotoClient } from "@/components/en/EnResumePhotoClient";
import { enSeoPage } from "@/lib/seo";

export const metadata = enSeoPage({
  title: "Free Resume Headshot & Passport Photo Background Changer (No Upload)",
  description:
    "Crop US 2×2 in, EU/UK 35×45 mm, and LinkedIn 1:1 headshots and switch backgrounds to white, blue, red, or light gray directly in browser Canvas. Zero photo upload, watermark-free JPG.",
  path: "/tools/resume-photo",
  zhPath: "/tools/resume-photo",
  keywords: [
    "free passport photo background changer",
    "resume headshot cropper no upload",
    "us 2x2 photo maker free",
    "eu 35x45 id photo browser tool",
  ],
});

export default function EnResumePhotoPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/tools"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All Free Tools
      </Link>
      <div className="mt-3 mb-6 max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Free Headshot &amp; Passport Photo Resizer
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Crop international ID/CV dimensions and replace solid backgrounds in local browser Canvas
          without uploading your face photo to any server.
        </p>
      </div>
      <EnResumePhotoClient />
    </div>
  );
}
