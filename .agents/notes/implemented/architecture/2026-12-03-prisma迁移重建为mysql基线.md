# Agent Note: Prisma 迁移重建为 MySQL 基线

Status: implemented

## Problem

仓库沿用的 39 个迁移全部是 PostgreSQL 语法，`migration_lock.toml` 也写着 postgresql。宝塔服务器只有 MySQL 8，`prisma migrate deploy` 直接报 P3019 provider 不匹配，部署卡死。

## Decision

删除全部 PG 迁移，用 `prisma migrate diff --from-empty --to-schema-datamodel` 从当前 schema 生成一份 MySQL 初始迁移，`migration_lock.toml` 改为 mysql。该迁移在空 MariaDB 上验证可建 76 张表，seed 可正常执行。

## Alternatives considered

### 为什么不装 PostgreSQL？

宝塔面板默认只带 MySQL，另装 PG 要额外占端口、备份和监控也要重做，对一套内部财务系统不划算。

### 为什么不手工改 39 个迁移的语法？

迁移之间存在历史依赖，逐条改等于重写一遍演进史，且无法验证中间态。

## Consequences

新环境一条命令即可建库。代价是丢掉了 PG 时期的历史迁移，旧环境无法用这套迁移做增量升级，只能新建库。
