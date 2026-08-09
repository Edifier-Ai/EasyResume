/**
 * 最小 `node:sqlite` 类型声明。
 *
 * Node ≥22.5 内置 `node:sqlite`（本项目运行时 Node 24，功能可用），但类型声明
 * 直到 @types/node 22.5+ 才内置；本仓库 @types/node 为 20.x，故本地补齐所需子集。
 * 仅声明项目用到的 DatabaseSync 表面（exec/prepare/run/get），避免升级 @types/node
 * 引发全库类型连锁。升级 @types/node ≥22.5 后可删除本文件。
 */
declare module "node:sqlite" {
  interface StatementRunResult {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  }
  interface StatementSync {
    run(...params: unknown[]): StatementRunResult;
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
  }
  class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
