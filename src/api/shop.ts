import { http } from "@/utils/http";
import type { Timestamped } from "./types/common";

/** 店铺状态：0=禁用 1=正常 2=封禁 */
export type ShopStatus = 0 | 1 | 2;

/** 主体类型：0=自然人 1=个体户 2=企业 */
export type ShopSubjectType = 0 | 1 | 2;

/** 地区选项（sys_area） */
export type AreaOption = {
  id: number;
  parent_id: number;
  name: string;
};

/** 店铺列表项 */
export type Shop = {
  id: number;
  /** 店铺账号ID */
  shop_admin_id: number;
  /** 主体类型 */
  subject_type: ShopSubjectType;
  /** 店铺名称 */
  shop_name: string;
  /** 店铺简介 */
  shop_intro: string;
  /** 店铺 logo */
  shop_logo: string | null;
  /** 省份ID */
  province_id: number;
  /** 城市ID */
  city_id: number;
  /** 区县ID */
  district_id: number;
  /** 乡镇/街道ID，0 表示未匹配 */
  township_id: number;
  /** 省份名称（模型自动追加） */
  province_name?: string;
  /** 城市名称 */
  city_name?: string;
  /** 区县名称 */
  district_name?: string;
  /** 乡镇/街道名称 */
  township_name?: string;
  /** 详细地址 */
  address: string;
  /** 联系电话 */
  contact_phone: string;
  /** 关注人数 */
  follow_count: number;
  /** 商品评分 0-5，null=暂无评分 */
  product_score: string | null;
  /** 物流评分 0-5，null=暂无评分 */
  logistics_score: string | null;
  /** 售后评分 0-5，null=暂无评分 */
  after_sale_score: string | null;
  /** 店铺状态 */
  status: ShopStatus;
  /** 封禁原因 */
  ban_reason?: string | null;
  /** 封禁时间 */
  banned_at?: string | null;
  /** 封禁人ID */
  banned_by?: number | null;
} & Timestamped;

/** 获取店铺列表（分页） */
export const getShops = (params: {
  page?: number;
  limit?: number;
  /** 关键词：店铺名称 / 店铺简介 */
  keyword?: string;
  /** 省份ID */
  province_id?: number;
  /** 城市ID */
  city_id?: number;
  /** 区县ID */
  district_id?: number;
  /** 乡镇/街道ID */
  township_id?: number;
}) => {
  return http.request<PageData<Shop[]>>("get", "/v1/shop", { params });
};

/** 修改店铺状态（ids 为逗号分隔的店铺ID；status=2 封禁时必须传 ban_reason） */
export const updateShopStatus = (
  ids: string,
  status: ShopStatus,
  ban_reason?: string
) => {
  return http.request<ApiResponse<[]>>("put", "/v1/shop/status", {
    data: { ids, status, ban_reason }
  });
};

/** 获取指定父级下的地区列表（省/市/区县/街道，公共接口，省级传 0） */
export const getAreaOptions = (parentId: number) => {
  return http.request<ApiResponse<AreaOption[]>>(
    "get",
    "/api/v1/address/area",
    { params: { parent_id: parentId } },
    {
      // 地区接口是用户端公共接口，路径不带 admin 前缀，这里自定义完整地址跳过默认拼接
      beforeRequestCallback: config => {
        config.url =
          import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, "") +
          "/api/v1/address/area";
      }
    }
  );
};
