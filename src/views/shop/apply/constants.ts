import type { ShopApplyStatus, ShopSubjectType } from "@/api/shopApply";

/** 主体类型文案 */
export const SUBJECT_TYPE_MAP: Record<ShopSubjectType, string> = {
  0: "自然人",
  1: "个体户",
  2: "企业"
};

/** 审核状态文案与标签颜色 */
export const APPLY_STATUS_MAP: Record<
  ShopApplyStatus,
  { label: string; type: "warning" | "success" | "danger" | "info" }
> = {
  0: { label: "待审核", type: "warning" },
  1: { label: "审核通过", type: "success" },
  2: { label: "审核驳回", type: "danger" },
  3: { label: "已撤销", type: "info" }
};
