"use client";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { FieldIcon, ICON_NAMES } from "@/lib/icons";
import { cn } from "@/lib/utils";

/** 字段图标选择器（基础字段 / 自定义字段共用） */
export function IconSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (name: string) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground hover:text-foreground"
          aria-label="选择图标"
        >
          <FieldIcon name={value} className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-2">
        <div className="grid grid-cols-8 gap-1">
          {ICON_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              title={name}
              onClick={() => onChange(name)}
              className={cn(
                "flex size-6 items-center justify-center rounded transition-colors hover:bg-muted",
                value === name && "bg-primary/15 text-primary"
              )}
            >
              <FieldIcon name={name} className="size-3.5" />
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
