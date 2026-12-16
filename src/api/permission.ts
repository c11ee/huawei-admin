import { http } from "@/utils/http";
import { Timestamped } from "./types/common";

/** 权限类型：1=菜单/目录  2=按钮/权限点 */
export type PermissionType = 1 | 2;

/** 归属端（Spatie guard_name）：sanctum=系统权限  shop=店铺权限 */
export type PermissionGuard = "sanctum" | "shop";

/** 权限项数据结构 */
export type Permission = {
  id: number;
  key: string;
  name: string;
  path: string;
  icon: string;
  /** 1=菜单/目录  2=按钮/权限点 */
  type: PermissionType;
  /** 归属端 guard_name：sanctum=系统权限 shop=店铺权限 */
  guard_name: PermissionGuard;
  sort: number;
  remark: string;
  parent_id: number;
  children: Permission[];
} & Timestamped;

/** 获取权限列表：后端按当前登录用户所属归属端返回 */
export const getPermissions = (params?: { guard_name: PermissionGuard }) => {
  return http.request<ApiResponse<Permission[]>>("get", "/v1/permissions", {
    params
  });
};

/** 添加权限 */
export const createPermission = (data: object) => {
  return http.request<ApiResponse<Permission>>("post", "/v1/permissions", {
    data
  });
};

/** 更新权限 */
export const updatePermission = (id: number, data: object) => {
  return http.request<ApiResponse<Permission>>("put", `/v1/permissions/${id}`, {
    data
  });
};

/** 删除权限 */
export const deletePermission = (id: number) => {
  return http.request<ApiResponse<null>>("delete", "/v1/permissions", {
    data: { ids: id }
  });
};
