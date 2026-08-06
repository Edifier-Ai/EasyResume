"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { EditorShell } from "@/components/editor/EditorShell";
import { useEditor } from "@/lib/store";

export default function EditorPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id as string | undefined;

  const resume = useEditor((s) => s.resume);
  const loaded = useEditor((s) => s.loaded);
  const loadResume = useEditor((s) => s.loadResume);
  const flushSave = useEditor((s) => s.flushSave);

  useEffect(() => {
    if (!id) return;
    loadResume(id).then((r) => {
      if (!r) router.replace("/");
    });
  }, [id, loadResume, router]);

  // 离开前落盘
  useEffect(() => {
    return () => {
      void flushSave();
    };
  }, [flushSave]);

  if (!loaded || !resume) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <EditorShell />;
}
