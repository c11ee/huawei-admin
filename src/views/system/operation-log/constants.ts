/** 操作模块文案 */
export const MODULE_MAP: Record<string, string> = {
  user: "用户管理",
  role: "角色管理",
  permissions: "权限管理",
  shop: "店铺管理",
  product: "商品管理",
  brand: "品牌管理",
  category: "分类管理",
  "spec-template": "规格模板",
  attachment: "附件管理",
  folder: "文件夹",
  system: "系统配置"
};

/** 操作动作文案（store 与 create 都表示新增，兼容不同写法） */
export const ACTION_MAP: Record<string, string> = {
  create: "新增",
  store: "新增",
  update: "更新",
  destroy: "删除",
  updateStatus: "更新状态",
  audit: "审核",
  restore: "恢复",
  export: "导出"
};

/** 操作人类型文案 */
export const OPERATOR_TYPE_MAP: Record<string, string> = {
  system: "管理端",
  shop: "商家端",
  app: "消费者",
  task: "系统任务"
};

/** 执行结果文案与标签颜色 */
export const STATUS_MAP: Record<
  0 | 1,
  { label: string; type: "success" | "danger" }
> = {
  0: { label: "失败", type: "danger" },
  1: { label: "成功", type: "success" }
};

/** 格式化 JSON 数据用于详情展示（空值展示「无」） */
export const formatJson = (value: unknown): string => {
  if (value === null || value === undefined) return "无";
  if (typeof value === "string") {
    if (!value) return "无";
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  if (Array.isArray(value) && value.length === 0) return "无";
  if (typeof value === "object" && Object.keys(value).length === 0) return "无";
  return JSON.stringify(value, null, 2);
};
