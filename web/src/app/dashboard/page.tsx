import type { Metadata } from "next";
import { HomeClient } from "@/components/home/HomeClient";

export const metadata: Metadata = {
  title: "我的简历",
};

export default function DashboardPage() {
  return <HomeClient />;
}
