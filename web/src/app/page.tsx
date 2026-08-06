import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
        <FileText className="size-7" />
      </div>
      <h1 className="text-3xl font-semibold tracking-tight">
        Easy Resume · 简单简历
      </h1>
      <p className="max-w-md text-center text-muted-foreground">
        写简历，本该这么简单——但过筛，需要真话。
      </p>
      <Button size="lg">开始创建简历</Button>
    </main>
  );
}
