import { http } from "@/utils/http";
import type { Timestamped } from "./types/common";
import type { Operator } from "./types/user";

/** 主体类型：0=自然人 1=个体户 2=企业 */
export type ShopSubjectType = 0 | 1 | 2;

/** 审核状态：0=待审核 1=审核通过 2=审核驳回 3=用户撤销 */
export type ShopApplyStatus = 0 | 1 | 2 | 3;

/** 审核结果：1=通过 2=驳回 */
export type ShopAuditStatus = 1 | 2;

/** 是否零星小额：0=否 1=是 */
export type SmallAmountFlag = 0 | 1;

/** 店铺申请列表项（列表接口仅返回部分字段） */
export type ShopApply = {
  id: number;
  /** 申请单号 */
  apply_no: string;
  /** 主体类型：0=自然人 1=个体户 2=企业 */
  subject_type: ShopSubjectType;
  /** 店铺名称 */
  shop_name: string;
  /** 联系电话 */
  contact_phone: string;
  /** 审核状态 */
  status: ShopApplyStatus;
  /** 审核备注 */
  audit_remark: string;
  /** 审核管理员信息 */
  auditor?: Operator | null;
  /** 申请人用户ID */
  user_id?: number | null;
  /** 审核时间 */
  audited_at?: string | null;
} & Timestamped;

/**
 * 店铺申请详情
 * 说明：身份证/营业执照为私有路径，需后端补充返回可访问地址；省市区名称同理。
 */
export type ShopApplyDetail = ShopApply & {
  /** 真实姓名 */
  real_name?: string;
  /** 身份证号 */
  id_card_no?: string;
  /** 身份证正面 */
  id_card_front?: string;
  /** 身份证反面 */
  id_card_back?: string;
  /** 统一社会信用代码 */
  credit_code?: string;
  /** 营业执照 */
  business_license?: string;
  /** 是否零星小额：0=否 1=是 */
  is_small_amount?: SmallAmountFlag;
  /** 省份ID */
  province_id?: number;
  /** 城市ID */
  city_id?: number;
  /** 区县ID */
  district_id?: number;
  /** 乡镇/街道ID，0 表示未匹配 */
  township_id?: number;
  /** 详细地址 */
  address?: string;
  /** 省份名称（后端可选返回） */
  province_name?: string;
  /** 城市名称（后端可选返回） */
  city_name?: string;
  /** 区县名称（后端可选返回） */
  district_name?: string;
  /** 乡镇/街道名称（后端可选返回） */
  township_name?: string;
  /** 审核管理员ID */
  auditor_id?: number | null;
};

/** 获取店铺申请列表（分页） */
export const getShopApplies = (params: {
  page?: number;
  limit?: number;
  /** 审核状态：0=待审核 1=审核通过 2=审核驳回 3=用户撤销 */
  status?: ShopApplyStatus;
  /** 关键词：店铺名称 / 联系人 / 联系电话 / 审核备注 */
  keyword?: string;
}) => {
  return http.request<PageData<ShopApply[]>>("get", "/v1/shop/apply", {
    params
  });
};

/** 获取店铺申请详情 */
export const getShopApplyDetail = (id: number) => {
  return http.request<ApiResponse<ShopApplyDetail>>(
    "get",
    `/v1/shop/apply/${id}`
  );
};

/** 审核店铺申请 */
export const auditShopApply = (data: {
  id: number;
  /** 1=通过 2=驳回 */
  status: ShopAuditStatus;
  audit_remark: string;
}) => {
  return http.request<ApiResponse<ShopApplyDetail>>("put", "/v1/shop/apply", {
    data
  });
};
