import type { AgentPersona } from "../types";
import universeFactory from "./universe-factory.json";
import penguinFactory from "./penguin-factory.json";
import orangeFactory from "./orange-factory.json";
import foreignCapital from "./foreign-capital.json";
import systemFactory from "./system-factory.json";

/**
 * 5 个大厂风格 HR Agent（M1 核心交付物）。
 * 全程使用圈内黑话代称，不出现真实公司名/商标/logo；头像为风格化原创设计。
 */
export const AGENTS: AgentPersona[] = [
  universeFactory,
  penguinFactory,
  orangeFactory,
  foreignCapital,
  systemFactory,
];

export function getAgent(id: string): AgentPersona | undefined {
  return AGENTS.find((a) => a.id === id);
}

/** 页面底部固定免责声明（商标/名誉风险规避） */
export const AGENT_DISCLAIMER =
  "所有 HR 形象为虚构人格，仅供娱乐与参考，与任何真实公司无关。";
