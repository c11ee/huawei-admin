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
            placeholder="请输入店铺名称 / 联系电话"
            clearable
            class="w-64!"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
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
      <div class="h-full flex flex-col">
        <div class="card-header flex flex-col gap-y-3">
          <el-tabs
            v-model="activeTab"
            class="status-tabs min-w-0"
            @tab-change="handleTabChange"
          >
            <el-tab-pane
              v-for="tab in statusTabs"
              :key="tab.name"
              :name="tab.name"
            >
              <template #label>{{ tab.label }}</template>
            </el-tab-pane>
          </el-tabs>
        </div>
        <div v-loading="loading" class="flex-1">
          <XVirtualTable
            ref="tableRef"
            row-key="id"
            :columns="columnsConfig"
            :data="shopApplyList"
            :pagination="listParams"
            @pagination-change="handlePaginationChange"
          >
            <!-- 主体类型列自定义渲染 -->
            <template #subject_type-default="{ row }">
              {{ SUBJECT_TYPE_MAP[row.subject_type] }}
            </template>

            <!-- 状态列自定义渲染 -->
            <template #status-default="{ row }">
              <el-tag :type="APPLY_STATUS_MAP[row.status].type" size="small">
                {{ APPLY_STATUS_MAP[row.status].label }}
              </el-tag>
            </template>

            <!-- 审核人列自定义渲染 -->
            <template #auditor-default="{ row }">
              <XOperatorCell :user="row.auditor" />
            </template>

            <!-- 操作列自定义渲染 -->
            <template #operation-default="{ row }">
              <div class="operation-actions inline-flex items-center">
                <el-button
                  v-perms="['shop_apply.show']"
                  link
                  type="primary"
                  @click="handleView(row)"
                >
                  查看
                </el-button>

                <template v-if="row.status === 0">
                  <el-divider direction="vertical" />

                  <el-button
                    v-perms="['shop_apply.audit']"
                    link
                    type="success"
                    @click="handleAudit(row)"
                  >
                    审核
                  </el-button>
                </template>
              </div>
            </template>
          </XVirtualTable>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { h, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { Refresh, Search } from "@element-plus/icons-vue";
import {
  auditShopApply,
  getShopApplies,
  type ShopApply,
  type ShopApplyDetail,
  type ShopApplyStatus,
  type ShopAuditStatus
} from "@/api/shopApply";
import XVirtualTable from "@/components/XVirtualTable/index.vue";
import { DEFAULT_PAGE_LIMIT } from "@/config/pagination";
import XOperatorCell from "@/components/XOperatorCell/index.vue";
import { addDialog, closeDialog } from "@/components/ReDialog";
import ShopApplyDetailView from "./ShopApplyDetail.vue";
import ShopApplyAuditForm from "./ShopApplyAuditForm.vue";
import { APPLY_STATUS_MAP, SUBJECT_TYPE_MAP } from "./constants";

defineOptions({
  name: "ShopApply"
});

/** 分页签：name 与接口 status 一一对应, all 表示全部状态 */
const statusTabs = [
  { name: "all", label: "全部" },
  { name: "0", label: "待审核" },
  { name: "1", label: "审核通过" },
  { name: "2", label: "审核驳回" },
  { name: "3", label: "已撤销" }
];

const loading = ref(false);
const shopApplyList = ref<ShopApply[]>([]);
const activeTab = ref("all");
const tableRef = ref();
const detailRef = ref();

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
    field: "apply_no",
    title: "申请单号",
    width: 180
  },
  {
    field: "shop_id",
    title: "店铺ID",
    minWidth: 80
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
    field: "contact_phone",
    title: "联系电话",
    width: 130
  },
  {
    field: "status",
    title: "状态",
    width: 110,
    slots: { default: "status-default" }
  },
  {
    field: "created_at",
    title: "提交时间",
    width: 180
  },
  {
    field: "updated_at",
    title: "更新时间",
    width: 180
  },
  {
    field: "audited_at",
    title: "审核时间",
    width: 180
  },
  {
    field: "auditor",
    title: "审核人",
    width: 130,
    slots: { default: "auditor-default" }
  },
  {
    field: "operation",
    title: "操作",
    width: 140,
    slots: { default: "operation-default" },
    params: { noSetColumn: true }
  }
]);

/** 获取店铺申请列表 */
const fetchShopApplies = async () => {
  loading.value = true;
  try {
    const res = await getShopApplies({
      page: listParams.value.page,
      limit: listParams.value.limit,
      status:
        activeTab.value === "all"
          ? undefined
          : (Number(activeTab.value) as ShopApplyStatus),
      keyword: listParams.value.keyword.trim() || undefined
    });
    if (res.code === 200) {
      shopApplyList.value = res.data ?? [];
      listParams.value.total = res.total ?? 0;
      listParams.value.page = res.page ?? listParams.value.page;
    }
  } catch (error) {
    console.error("获取店铺申请列表失败:", error);
  } finally {
    loading.value = false;
  }
};

/** 分页签切换 */
const handleTabChange = () => {
  listParams.value.page = 1;
  fetchShopApplies();
};

/** 查询 */
const handleSearch = () => {
  listParams.value.page = 1;
  fetchShopApplies();
};

/** 重置搜索 */
const handleReset = () => {
  listParams.value.keyword = "";
  listParams.value.page = 1;
  fetchShopApplies();
};

/** 分页变化 */
const handlePaginationChange = (pagination: typeof listParams.value) => {
  listParams.value = { ...listParams.value, ...pagination };
  fetchShopApplies();
};

/**
 * 打开审核弹窗
 * @param apply 待审核申请
 * @param defaultStatus 默认审核结果
 * @param onSuccess 审核成功后的回调（如刷新详情）
 */
const openAuditDialog = (
  apply: Pick<ShopApply, "id" | "apply_no" | "shop_name">,
  defaultStatus: ShopAuditStatus = 1,
  onSuccess?: () => void
) => {
  addDialog({
    title: "店铺申请审核",
    width: "560px",
    alignCenter: true,
    closeOnClickModal: false,
    sureBtnLoading: true,
    appendToBody: true,
    contentRenderer: ({ options }) =>
      h(ShopApplyAuditForm, {
        apply,
        defaultStatus,
        ref: (el: any) => {
          if (el) {
            options.formComponent = el;
          }
        }
      }),
    beforeSure: async (done, { options, index, closeLoading }) => {
      const formComponent = options.formComponent;
      if (!formComponent) {
        closeLoading();
        return;
      }
      const data = await formComponent.getFormData();
      if (!data) {
        closeLoading();
        return;
      }

      try {
        const res = await auditShopApply({ id: apply.id, ...data });
        if (res.code === 200) {
          closeDialog(options, index);
          ElMessage.success(res.msg || "审核成功");
          fetchShopApplies();
          onSuccess?.();
        } else {
          ElMessage.error(res.msg || "审核失败");
        }
      } catch (error) {
        console.error("审核店铺申请失败:", error);
      } finally {
        closeLoading();
      }
    }
  });
};

/** 详情页点击审核：刷新详情并保留当前弹窗 */
const handleAuditFromDetail = (
  apply: ShopApplyDetail,
  status: ShopAuditStatus
) => {
  openAuditDialog(apply, status, () => detailRef.value?.reload());
};

/** 打开详情弹窗 */
const handleView = (row: ShopApply) => {
  detailRef.value = null;
  addDialog({
    title: "店铺申请详情",
    width: "860px",
    alignCenter: true,
    closeOnClickModal: false,
    hideFooter: true,
    fullscreenIcon: true,
    contentRenderer: () =>
      h(ShopApplyDetailView, {
        id: row.id,
        ref: (el: any) => {
          if (el) {
            detailRef.value = el;
          }
        },
        onAudit: handleAuditFromDetail
      })
  });
};

/** 列表点击审核 */
const handleAudit = (row: ShopApply) => {
  openAuditDialog(row);
};

onMounted(() => {
  fetchShopApplies();
});
</script>
