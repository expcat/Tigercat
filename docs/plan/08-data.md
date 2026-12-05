# 08 数据展示组件

[路线图](../ROADMAP.md) · [范围与口径](00-scope.md) · [波次](14-waves.md) · [证据](13-evidence.md)

data 组 7 个组件（C131–C137）。视觉与键盘全部 blocked。

## 目标

- Table、Calendar、Collapse 的边界输入不丢数据、不丢事件。

## 非目标

- 不做第二套 Timeline。

## 概览

本篇 1 条：P1 0、P2 0、P3 1。
按波次：W6 1、W9 0。

已完成，记录在 [CHANGELOG.md](../../CHANGELOG.md)：C135-F03（S13）、C131-F01、C133-F01、C134-F01、C135-F01、C135-F02、C136-F01、C136-F02、C137-F01、C131-F02、C133-F02、C134-F02、C135-F04、C136-F03、C137-F02。

## 条目

### C131 Calendar

报告 `groups/data/Calendar.md`，队列状态 needs-evidence。另受 S01、S04、S08 影响。

### C133 CollapsePanel

报告 `groups/data/CollapsePanel.md`，队列状态 needs-evidence。另受 S01、S02、S08 影响。

### C134 Countdown

报告 `groups/data/Countdown.md`，队列状态 needs-evidence。另受 S01、S08 影响。

### C135 DataExport

报告 `groups/data/DataExport.md`，队列状态 needs-evidence。另受 S01、S04 影响。

| 编号 | 级别 | 波次 | 端   | 类别 | 条目                                                                                                                                                               | 验收                                                                                                      |
| ---- | ---- | ---- | ---- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| T34  | P3   | W6   | 双端 | 行为 | Vue DataExport 多格式时触发器不绑定调用方 onClick，改为下拉打开时用合成的 MouseEvent 调用，键盘打开也会触发。React 传真实的点击事件。来源 Tigercat_Admin 候选 10。 | Vue 多格式触发器把真实的点击事件交给调用方 onClick，键盘打开不触发，与 React 一致。合成事件那条路径删除。 |

### C136 Table

报告 `groups/data/Table.md`，队列状态 needs-evidence。另受 S01 影响。

### C137 Timeline

报告 `groups/data/Timeline.md`，队列状态 needs-evidence。另受 S01、S08 影响。

### C132 Collapse

报告 `groups/data/Collapse.md`，队列状态 needs-evidence。另受 S01 影响。

| 编号 | 级别 | 波次 | 端  | 类别 | 条目 | 验收 |
| ---- | ---- | ---- | --- | ---- | ---- | ---- |
