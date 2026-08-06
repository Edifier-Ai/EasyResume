import type { Metadata } from "next";
import { PrivacyClient } from "@/components/privacy/PrivacyClient";

export const metadata: Metadata = { title: "隐私说明" };

export default function PrivacyPage() {
  return <PrivacyClient />;
}
