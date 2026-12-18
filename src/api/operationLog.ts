import { http } from "@/utils/http";

/** 执行结果：0=失败 1=成功 */
export type OperationLogStatus = 0 | 1;

/** 操作日志数据结构（对应 operation_logs 表） */
export type OperationLog = {
  id: number;
  /** 操作人ID */
  operator_id: number | null;
  /** 操作人类型：system=管理端 shop=商家 app=消费者 task=任务 */
  operator_type: string;
  /** 操作人名称快照 */
  operator_name: string;
  /** 店铺ID，null 表示平台操作 */
  shop_id: number | null;
  /** 操作模块，如 user/product/shop */
  module: string;
  /** 操作动作，如 create/update/destroy/audit */
  action: string;
  /** 操作对象类型，如 user/product_spu */
  target_type: string | null;
  /** 操作对象ID */
  target_id: number | null;
  /** 操作对象名称快照 */
  target_name: string | null;
  /** 操作描述 */
  description: string | null;
  /** 变更前数据（JSON 数组，后端已脱敏） */
  old_values: Record<string, any> | any[] | null;
  /** 变更后数据（JSON 数组，后端已脱敏） */
  new_values: Record<string, any> | any[] | null;
  /** 请求IP */
  ip: string | null;
  /** 浏览器UA */
  user_agent: string | null;
  /** 请求方法 */
  request_method: string | null;
  /** 请求地址（含查询参数，已脱敏） */
  request_url: string | null;
  /** 链路ID */
  trace_id: string | null;
  /** 执行结果：0=失败 1=成功 */
  status: OperationLogStatus;
  /** 失败原因 */
  error_msg: string | null;
  /** 执行耗时（毫秒） */
  duration_ms: number;
  /** 操作时间 */
  created_at: string;
};

/** 操作日志列表查询参数 */
export type OperationLogListParams = {
  page?: number;
  limit?: number;
  /** 关键字：操作人名称 / 操作对象名称 / 操作描述 */
  keyword?: string;
  /** 操作模块 */
  module?: string;
  /** 操作动作 */
  action?: string;
  /** 操作人ID */
  operator_id?: number;
  /** 时间范围 [开始时间, 结束时间] */
  created_at?: [string, string];
  /** 执行结果：0=失败 1=成功 */
  status?: OperationLogStatus;
};

/** 获取操作日志列表（分页） */
export const getOperationLogs = (params: OperationLogListParams) => {
  return http.request<PageData<OperationLog[]>>("get", "/v1/operation-log", {
    params
  });
};
