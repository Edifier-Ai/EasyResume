"use client";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { FieldIcon, ICON_NAMES } from "@/lib/icons";
import { cn } from "@/lib/utils";

const ICON_LABELS: Record<string, string> = {
  User: "个人",
  Mail: "邮箱",
  Phone: "电话",
  MapPin: "城市 / 地址",
  Globe: "主页 / 网站",
  Smartphone: "手机",
  GraduationCap: "学历 / 毕业院校",
  School: "学校",
  Library: "图书馆 / 学术",
  Award: "荣誉奖项",
  Briefcase: "工作 / 职位",
  Building: "公司 / 机构",
  Wallet: "薪资",
  CalendarRange: "日期 / 时间段",
  Clock: "时间 / 到岗状态",
  Code: "代码 / 技术",
  Cpu: "硬件 / 芯片",
  Database: "数据",
  Terminal: "终端 / 命令行",
  Layers: "架构 / 模块",
  Languages: "语言能力",
  MessagesSquare: "社交账号 / 微信",
  MessageSquare: "简介 / 留言",
  Rocket: "项目 / 创业",
  GitBranch: "开源 / 代码库",
  Target: "求职目标",
  Trophy: "奖杯 / 竞赛",
  Medal: "奖牌",
  Star: "精选 / 亮点",
  Heart: "兴趣爱好",
  Music: "音乐",
  Camera: "摄影 / 作品",
  Palette: "设计 / 美术",
  FileText: "文档 / 简历",
  FileCheck: "证书 / 资质",
  Bookmark: "收藏 / 标签",
  Flag: "目标 / 里程碑",
  ThumbsUp: "推荐 / 好评",
  Lightbulb: "创意 / 专利",
  Send: "联系 / 投递",
  Link: "链接",
  Settings: "工具 / 技能",
  Search: "研究 / 检索",
  Book: "出版物 / 课程",
  Zap: "擅长 / 高效",
};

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
          title="选择图标"
        >
          <FieldIcon name={value} className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-2">
        <div className="grid grid-cols-8 gap-1">
          {ICON_NAMES.map((name) => {
            const label = ICON_LABELS[name] ?? name;
            return (
              <button
                key={name}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => onChange(name)}
                className={cn(
                  "flex size-6 items-center justify-center rounded transition-colors hover:bg-muted",
                  value === name && "bg-primary/15 text-primary"
                )}
              >
                <FieldIcon name={name} className="size-3.5" />
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
