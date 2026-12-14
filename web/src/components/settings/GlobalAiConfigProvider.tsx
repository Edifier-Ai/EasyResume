"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { QuickAiConfigDialog } from "@/components/settings/QuickAiConfigDialog";
import {
  trackReturningDayActive,
  trackWorkspaceEnteredOnce,
} from "@/lib/workspaceEvents";

export interface OpenAiConfigOptions {
  reason?: string;
  returnLabel?: string;
}

interface GlobalAiConfigContextValue {
  openAiConfig: (options?: OpenAiConfigOptions) => void;
  closeAiConfig: () => void;
  isOpen: boolean;
}

const GlobalAiConfigContext = React.createContext<GlobalAiConfigContextValue | null>(null);

export function GlobalAiConfigProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = React.useState(false);
  const [options, setOptions] = React.useState<OpenAiConfigOptions>({});

  React.useEffect(() => {
    void trackReturningDayActive();
  }, []);

  React.useEffect(() => {
    if (pathname === "/dashboard" || pathname?.startsWith("/editor/")) {
      void trackWorkspaceEnteredOnce();
    }
  }, [pathname]);

  const openAiConfig = React.useCallback((nextOptions?: OpenAiConfigOptions) => {
    setOptions(nextOptions ?? {});
    setIsOpen(true);
  }, []);

  const closeAiConfig = React.useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = React.useMemo<GlobalAiConfigContextValue>(
    () => ({ openAiConfig, closeAiConfig, isOpen }),
    [openAiConfig, closeAiConfig, isOpen]
  );

  return (
    <GlobalAiConfigContext.Provider value={value}>
      {children}
      <QuickAiConfigDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        reason={options.reason}
        returnLabel={options.returnLabel}
      />
    </GlobalAiConfigContext.Provider>
  );
}

export function useGlobalAiConfig(): {
  openAiConfig: (options?: OpenAiConfigOptions) => void;
  closeAiConfig: () => void;
  isOpen: boolean;
} {
  const ctx = React.useContext(GlobalAiConfigContext);
  const router = useRouter();
  if (!ctx) {
    return {
      openAiConfig: () => {
        router.push("/settings#ai-config");
      },
      closeAiConfig: () => {},
      isOpen: false,
    };
  }
  return ctx;
}
