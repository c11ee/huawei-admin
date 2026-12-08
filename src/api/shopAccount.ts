import { http } from "@/utils/http";
import type { Timestamped } from "./types/common";

/** 店铺账号状态：0=禁用 1=正常 */
export type ShopAccountStatus = 0 | 1;

/** 店铺账号（主账号 parent_id 为 null，子账号有值） */
export type ShopAccount = {
  id: number;
  /** 关联的入驻申请ID，子账号为 null */
  apply_id: number | null;
  /** 主体类型，子账号为 null */
  subject_type: number | null;
  /** 联系电话 */
  contact_phone: string;
  /** 父级账号ID，null 表示主账号 */
  parent_id: number | null;
  /** 登录账号 */
  username: string;
  /** 账号状态 */
  status: ShopAccountStatus;
  /** 最后登录时间 */
  last_login_at?: string | null;
  /** 关联店铺（主账号才有） */
  shop?: { id: number; shop_name: string } | null;
  /** 子账号（后端挂在主账号下） */
  children?: ShopAccount[];
} & Timestamped;

/** 获取店铺账号列表（分页） */
export const getShopAccounts = (params: {
  page?: number;
  limit?: number;
  /** 账号状态：0=禁用 1=正常，不传为全部 */
  status?: ShopAccountStatus;
  /** 关键词：登录账号 / 联系电话 / 店铺名称 */
  keyword?: string;
}) => {
  return http.request<PageData<ShopAccount[]>>("get", "/v1/shop/admin", {
    params
  });
};

/** 添加子账号 */
export const createShopAccount = (data: {
  /** 父级主账号ID */
  parent_id: number;
  username: string;
  password: string;
  contact_phone: string;
}) => {
  return http.request<ApiResponse<ShopAccount>>("post", "/v1/shop/admin", {
    data
  });
};

/** 批量更新店铺账号状态（ids 逗号分隔） */
export const updateShopAccountStatus = (
  ids: string,
  status: ShopAccountStatus
) => {
  return http.request<ApiResponse<[]>>("put", "/v1/shop/admin/status", {
    data: { ids, status }
  });
};
