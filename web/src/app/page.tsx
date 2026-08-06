import type { Metadata } from "next";
import { HomeClient } from "@/components/home/HomeClient";

export const metadata: Metadata = {
  title: "Easy Resume · 简单简历",
};

export default function Home() {
  return <HomeClient />;
}
