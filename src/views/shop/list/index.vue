<template>
  <div class="h-full w-full flex flex-col gap-y-3">
    <el-card shadow="never" class="shrink-0">
      <el-form
        :inline="true"
        :model="listParams"
        class="demo-form-inline"
        @submit.prevent
      >
        <el-form-item class="mb-0!">
          <el-input
            v-model="listParams.keyword"
            placeholder="请输入店铺名称 / 店铺简介"
            clearable
            class="w-64!"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
        </el-form-item>
        <el-form-item class="mb-0!">
          <el-cascader
            v-model="regionPath"
            :props="cascaderProps"
            placeholder="请选择省 / 市 / 区县 / 街道"
            clearable
            class="w-72!"
            @change="handleSearch"
          />
        </el-form-item>
        <el-form-item class="mb-0!">
          <el-button type="primary" :icon="Search" @click="handleSearch"
            >查询</el-button
          >
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="flex-1 flex flex-col min-h-0 pager-card">
      <template #header>
        <div class="card-header flex items-center justify-between">
          <span class="text-lg font-bold">店铺列表</span>
          <div class="flex items-center">
            <el-button :icon="Refresh" :loading="loading" @click="fetchShops"
              >刷新</el-button
            >
          </div>
        </div>
      </template>

      <div v-loading="loading" class="h-full min-h-0 overflow-hidden">
        <XVirtualTable
          ref="tableRef"
          row-key="id"
          :columns="columnsConfig"
          :data="shopList"
          :pagination="listParams"
          @pagination-change="handlePaginationChange"
          @update:selectedRows="handleSelectionChange"
        >
          <!-- Logo列 -->
          <template #shop_logo-default="{ row }">
            <div class="flex justify-center">
              <el-image
                v-if="row.shop_logo"
                :src="row.shop_logo"
                class="size-8 rounded"
                fit="contain"
                :preview-src-list="[row.shop_logo]"
                preview-teleported
              />
              <span v-else class="text-(--el-text-color-placeholder)">-</span>
            </div>
          </template>

          <!-- 主体类型列 -->
          <template #subject_type-default="{ row }">
            {{ SUBJECT_TYPE_MAP[row.subject_type as ShopSubjectType] || "-" }}
          </template>

          <!-- 所在地区列 -->
          <template #region-default="{ row }">
            {{ regionText(row) }}
          </template>

          <!-- 详细地址列 -->
          <template #address-default="{ row }">
            <span class="block truncate" :title="row.address || undefined">{{
              row.address || "-"
            }}</span>
          </template>

          <!-- 状态列 -->
          <template #status-default="{ row }">
            <el-tag :type="STATUS_TAG_TYPE_MAP[row.status]" size="small">
              {{ STATUS_TEXT_MAP[row.status] }}
            </el-tag>
          </template>

          <!-- 封禁原因列 -->
          <template #ban_reason-default="{ row }">
            <span class="block truncate" :title="row.ban_reason || undefined">{{
              row.ban_reason || "-"
            }}</span>
          </template>

          <!-- 操作列 -->
          <template #operation-default="{ row }">
            <div class="operation-actions inline-flex items-center">
              <el-button
                v-if="row.status !== 1"
                v-perms="['shop_list.updateStatus']"
                link
                type="success"
                @click="handleStatusChange(row, 1)"
              >
                启用
              </el-button>

              <el-divider
                v-if="row.status !== 1 && row.status !== 0"
                direction="vertical"
              />

              <el-button
                v-if="row.status !== 0"
                v-perms="['shop_list.updateStatus']"
                link
                type="warning"
                @click="handleStatusChange(row, 0)"
              >
                禁用
              </el-button>

              <el-divider
                v-if="row.status !== 0 && row.status !== 2"
                direction="vertical"
              />

              <el-button
                v-if="row.status !== 2"
                v-perms="['shop_list.updateStatus']"
                link
                type="danger"
                @click="handleBan([row.id], row.shop_name)"
              >
                封禁
              </el-button>
            </div>
          </template>

          <!-- 分页左侧：批量操作，空间不足时自动折叠到省略号 -->
          <template #pager-left>
            <div class="flex items-center gap-x-2 w-full min-w-0">
              <span class="shrink-0 text-xs text-(--el-text-color-secondary)"
                >已选
                <span class="text-(--el-text-color-primary) font-medium">{{
                  selectedRows.length
                }}</span>
                条</span
              >

              <BtnContainer>
                <el-button
                  v-perms="['shop_list.updateStatus']"
                  plain
                  size="small"
                  type="success"
                  :disabled="!selectedRows.length"
                  @click="handleBatchStatus(1)"
                >
                  批量启用
                </el-button>

                <el-button
                  v-perms="['shop_list.updateStatus']"
                  plain
                  size="small"
                  type="warning"
                  :disabled="!selectedRows.length"
                  @click="handleBatchStatus(0)"
                >
                  批量禁用
                </el-button>

                <el-button
                  v-perms="['shop_list.updateStatus']"
                  plain
                  size="small"
                  type="danger"
                  :disabled="!selectedRows.length"
                  @click="handleBatchBan"
                >
                  批量封禁
                </el-button>
              </BtnContainer>
            </div>
          </template>
        </XVirtualTable>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import type { CascaderProps } from "element-plus";
import { Refresh, Search } from "@element-plus/icons-vue";
import {
  getAreaOptions,
  getShops,
  updateShopStatus,
  type AreaOption,
  type Shop,
  type ShopStatus,
  type ShopSubjectType
} from "@/api/shop";
import XVirtualTable from "@/components/XVirtualTable/index.vue";
import BtnContainer from "@/components/BtnContainer/index.vue";
import { DEFAULT_PAGE_LIMIT } from "@/config/pagination";

defineOptions({
  name: "ShopList"
});

/** 主体类型文案 */
const SUBJECT_TYPE_MAP: Record<ShopSubjectType, string> = {
  0: "自然人",
  1: "个体户",
  2: "企业"
};

/** 店铺状态文案 */
const STATUS_TEXT_MAP: Record<ShopStatus, string> = {
  0: "禁用",
  1: "正常",
  2: "封禁"
};

/** 店铺状态标签颜色 */
const STATUS_TAG_TYPE_MAP: Record<ShopStatus, "info" | "success" | "danger"> = {
  0: "info",
  1: "success",
  2: "danger"
};

/** 地区级联懒加载：省 → 市 → 区县 → 乡镇街道，任意层级都可选作为筛选条件 */
const cascaderProps: CascaderProps = {
  lazy: true,
  value: "id",
  label: "name",
  checkStrictly: true,
  async lazyLoad(node, resolve) {
    // 省级从 parent_id=0 开始加载
    const parentId = node.level === 0 ? 0 : (node.data as AreaOption).id;
    try {
      const res = await getAreaOptions(parentId);
      const list = res.code === 200 ? (res.data ?? []) : [];
      // 区县的下一级（乡镇/街道）为叶子节点
      const leaf = node.level >= 3;
      resolve(list.map(item => ({ ...item, leaf })));
    } catch {
      resolve([]);
    }
  }
};

const loading = ref(false);
const shopList = ref<Shop[]>([]);
const selectedRows = ref<Shop[]>([]);
const tableRef = ref();
/** 地区级联选中路径：[省, 市, 区县, 街道]，按层级取 ID 传给后端 */
const regionPath = ref<number[]>([]);

/** 分页参数 */
const listParams = ref({
  page: 1,
  limit: DEFAULT_PAGE_LIMIT,
  total: 0,
  keyword: ""
});

/** 列配置 */
const columnsConfig = ref<Column[]>([
  {
    type: "checkbox",
    title: "选择",
    width: 50,
    params: { noSetColumn: true }
  },
  {
    field: "id",
    title: "店铺ID",
    width: 90
  },
  {
    field: "shop_logo",
    title: "Logo",
    width: 80,
    slots: { default: "shop_logo-default" }
  },
  {
    field: "shop_name",
    title: "店铺名称",
    minWidth: 160,
    align: "left"
  },
  {
    field: "subject_type",
    title: "主体类型",
    width: 100,
    slots: { default: "subject_type-default" }
  },
  {
    field: "region",
    title: "所在地区",
    minWidth: 240,
    align: "left",
    slots: { default: "region-default" }
  },
  {
    field: "address",
    title: "详细地址",
    minWidth: 180,
    align: "left",
    slots: { default: "address-default" }
  },
  {
    field: "contact_phone",
    title: "联系电话",
    width: 130
  },
  {
    field: "follow_count",
    title: "关注人数",
    width: 100
  },
  {
    field: "status",
    title: "状态",
    width: 100,
    slots: { default: "status-default" },
    params: {
      localFilter: true,
      filterConfig: { ...STATUS_TEXT_MAP }
    }
  },
  {
    field: "ban_reason",
    title: "封禁原因",
    minWidth: 160,
    align: "left",
    slots: { default: "ban_reason-default" }
  },
  {
    field: "created_at",
    title: "创建时间",
    width: 180
  },
  {
    field: "operation",
    title: "操作",
    width: 150,
    slots: { default: "operation-default" },
    params: { noSetColumn: true }
  }
]);

/** 拼接地区文案：省 / 市 / 区县 / 街道 */
const regionText = (row: Shop) => {
  const text = [
    row.province_name,
    row.city_name,
    row.district_name,
    row.township_name
  ]
    .filter(Boolean)
    .join(" / ");
  return text || "-";
};

/** 获取店铺列表 */
const fetchShops = async () => {
  loading.value = true;
  try {
    const [province_id, city_id, district_id, township_id] =
      regionPath.value || [];
    const res = await getShops({
      page: listParams.value.page,
      limit: listParams.value.limit,
      keyword: listParams.value.keyword.trim() || undefined,
      province_id: province_id || undefined,
      city_id: city_id || undefined,
      district_id: district_id || undefined,
      township_id: township_id || undefined
    });
    if (res.code === 200) {
      shopList.value = res.data ?? [];
      listParams.value.total = res.total ?? 0;
      listParams.value.page = res.page ?? listParams.value.page;
    }
  } catch (error) {
    console.error("获取店铺列表失败:", error);
  } finally {
    loading.value = false;
  }
};

/** 查询（关键词、地区筛选变化后都从第一页开始） */
const handleSearch = () => {
  listParams.value.page = 1;
  fetchShops();
};

/** 重置搜索 */
const handleReset = () => {
  listParams.value.keyword = "";
  regionPath.value = [];
  listParams.value.page = 1;
  fetchShops();
};

/** 分页变化 */
const handlePaginationChange = (pagination: typeof listParams.value) => {
  listParams.value = { ...listParams.value, ...pagination };
  fetchShops();
};

/** 表格勾选变化 */
const handleSelectionChange = (rows: Shop[]) => {
  selectedRows.value = rows;
};

/** 调用状态接口并刷新列表 */
const submitStatus = async (
  ids: string,
  status: ShopStatus,
  banReason?: string
) => {
  try {
    const res = await updateShopStatus(ids, status, banReason);
    if (res.code === 200) {
      ElMessage.success(res.msg || "操作成功");
      tableRef.value?.clearCheckboxRow();
      fetchShops();
    }
  } catch (error) {
    console.error("修改店铺状态失败:", error);
  }
};

/** 单行启用/禁用 */
const handleStatusChange = (row: Shop, status: ShopStatus) => {
  submitStatus(String(row.id), status);
};

/** 批量启用/禁用 */
const handleBatchStatus = (status: ShopStatus) => {
  if (!selectedRows.value.length) return;
  submitStatus(selectedRows.value.map(row => row.id).join(","), status);
};

/** 封禁（单个/批量）：弹出输入框填写封禁原因后提交 */
const handleBan = async (ids: number[], shopName?: string) => {
  const isSingle = ids.length === 1 && shopName;
  try {
    const { value } = await ElMessageBox.prompt(
      isSingle
        ? `确定封禁店铺「${shopName}」吗？封禁后商家将无法正常经营。`
        : `确定封禁选中的 ${ids.length} 家店铺吗？封禁后商家将无法正常经营。`,
      "封禁店铺",
      {
        confirmButtonText: "确定封禁",
        cancelButtonText: "取消",
        inputType: "textarea",
        inputPlaceholder: "请输入封禁原因（必填，最多 255 字）",
        inputValidator: (value: string) => {
          const reason = (value ?? "").trim();
          if (!reason) return "请输入封禁原因";
          if (reason.length > 255) return "封禁原因不能超过255个字符";
          return true;
        }
      }
    );
    await submitStatus(ids.join(","), 2, value.trim());
  } catch (error) {
    // 取消弹窗不视为异常
    if (error !== "cancel" && error !== "close") {
      console.error("封禁店铺失败:", error);
    }
  }
};

/** 批量封禁 */
const handleBatchBan = () => {
  if (!selectedRows.value.length) return;
  handleBan(selectedRows.value.map(row => row.id));
};

onMounted(() => {
  fetchShops();
});
</script>
