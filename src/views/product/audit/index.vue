<template>
  <div class="h-full w-full flex flex-col gap-y-3">
    <!-- 搜索栏 -->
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
            placeholder="请输入商品名称 / 商品编码"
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

    <!-- 审核商品列表 -->
    <el-card shadow="never" class="flex-1 flex flex-col min-h-0 pager-card">
      <template #header>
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
              <template #label>
                {{ tab.label }}
                <span
                  v-if="tab.count !== undefined"
                  class="text-(--el-text-color-secondary)"
                  >({{ tab.count }})</span
                >
              </template>
            </el-tab-pane>
          </el-tabs>
        </div>
      </template>

      <div v-loading="loading" class="h-full min-h-0 overflow-hidden">
        <!-- 通过 XPopperProxy 代理单实例 Tooltip，避免每行都创建一个 el-tooltip -->
        <XPopperProxy>
          <XVirtualTable
            ref="tableRef"
            row-key="id"
            :columns="columnsConfig"
            :data="auditList"
            :pagination="listParams"
            @pagination-change="handlePaginationChange"
            @sort-change="handleSortChange"
            @update:selectedRows="handleSelectionChange"
          >
            <!-- 主图列 -->
            <template #default_sku_image="{ row }">
              <div class="flex justify-center">
                <el-image
                  v-if="row.default_sku_image_url"
                  :src="row.default_sku_image_url"
                  class="size-8"
                  fit="cover"
                  :preview-src-list="previewList(row)"
                  preview-teleported
                />
                <span v-else class="text-(--el-text-color-placeholder)">-</span>
              </div>
            </template>

            <!-- 品牌列 -->
            <template #brand-default="{ row }">
              <div class="flex justify-center items-center gap-x-2">
                <el-image
                  v-if="row.brand?.logo"
                  :src="row.brand.logo"
                  class="size-6 shrink-0 rounded"
                  fit="contain"
                />
                <span class="truncate">{{ row.brand?.name || "-" }}</span>
              </div>
            </template>

            <!-- 分类列：按列宽自适应展示，放不下的以 +N 折叠，仅溢出时悬停查看全部 -->
            <template #category-default="{ row }">
              <XCategoryTags
                v-if="row.categories?.length"
                :categories="row.categories"
                align="center"
              />
              <span v-else class="text-(--el-text-color-placeholder)">-</span>
            </template>

            <!-- 价格列 -->
            <template #price-default="{ row }">
              <span>{{ priceText(row) }}</span>
            </template>

            <!-- 商品状态列 -->
            <template #status-default="{ row }">
              <el-tag v-if="row.status === 0" type="warning" size="small">
                草稿
              </el-tag>
              <el-tag v-else-if="row.status === 1" type="success" size="small">
                上架
              </el-tag>
              <el-tag v-else type="info" size="small">下架</el-tag>
            </template>

            <!-- 审核状态列 -->
            <template #audit_status-default="{ row }">
              <el-tag
                :type="auditStatusTag(row.audit_status).type"
                size="small"
              >
                {{ auditStatusTag(row.audit_status).label }}
              </el-tag>
            </template>

            <!-- 审核备注列 -->
            <template #audit_remark-default="{ row }">
              <span
                class="block truncate"
                :title="row.audit_remark || undefined"
                >{{ row.audit_remark || "-" }}</span
              >
            </template>

            <!-- 审核人列 -->
            <template #auditor-default="{ row }">
              <XOperatorCell :user="row.auditor" />
            </template>

            <!-- 操作列 -->
            <template #operation-default="{ row }">
              <div class="operation-actions inline-flex items-center">
                <el-button
                  v-perms="['product.show']"
                  link
                  type="primary"
                  @click="handleDetail(row)"
                >
                  详情
                </el-button>
                <template v-if="[0, 3].includes(row.audit_status)">
                  <el-divider
                    v-perms="['product-audit.audit']"
                    direction="vertical"
                  />
                  <el-button
                    v-perms="['product-audit.audit']"
                    link
                    type="primary"
                    @click="handleAudit(row)"
                  >
                    {{ row.audit_status === 0 ? "审核" : "重新审核" }}
                  </el-button>
                </template>
                <template v-if="row.audit_status === 1">
                  <el-divider
                    v-perms="['product-audit.audit']"
                    direction="vertical"
                  />
                  <el-button
                    v-perms="['product-audit.audit']"
                    link
                    type="warning"
                    @click="handleRevokeAudit(row)"
                  >
                    撤销审核
                  </el-button>
                </template>
              </div>
            </template>

            <!-- 分页左侧：批量操作 -->
            <template #pager-left>
              <div class="flex items-center">
                <span class="text-xs text-(--el-text-color-secondary) mr-3"
                  >已选
                  <span class="text-(--el-text-color-primary) font-medium">{{
                    selectedRows.length
                  }}</span>
                  条</span
                >
                <el-button
                  v-perms="['product-audit.audit']"
                  plain
                  size="small"
                  type="primary"
                  :disabled="!selectedRows.length"
                  @click="handleBatchAudit"
                >
                  批量审核
                </el-button>
              </div>
            </template>
          </XVirtualTable>
        </XPopperProxy>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from "vue";
import {
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElRadio,
  ElRadioGroup,
  type FormInstance,
  type FormRules
} from "element-plus";
import { Refresh, Search } from "@element-plus/icons-vue";
import {
  auditProduct,
  getProducts,
  type Product,
  type ProductAuditResult,
  type ProductAuditStatus,
  type ProductListCounts
} from "@/api/product";
import XVirtualTable from "@/components/XVirtualTable/index.vue";
import XPopperProxy from "@/components/XPopperProxy/index.vue";
import XOperatorCell from "@/components/XOperatorCell/index.vue";
import XCategoryTags from "@/components/XCategoryTags/index.vue";
import { addDialog, closeDialog } from "@/components/ReDialog";
import { DEFAULT_PAGE_LIMIT } from "@/config/pagination";
import ProductAuditDetail from "./ProductAuditDetail.vue";

defineOptions({
  name: "ProductAudit"
});

/** 审核状态文案与标签颜色 */
const AUDIT_STATUS_MAP: Record<
  ProductAuditStatus,
  { label: string; type: "warning" | "success" | "danger" | "info" }
> = {
  0: { label: "待审核", type: "warning" },
  1: { label: "审核通过", type: "success" },
  2: { label: "审核拒绝", type: "danger" },
  3: { label: "已撤销", type: "info" }
};

/** 分页签名称：all 表示全部，其余对应 audit_status */
type AuditTabName = "all" | "0" | "1" | "2" | "3";

/** 分页签配置：countKey 对应接口 counts 的字段 */
const auditTabOptions: {
  name: AuditTabName;
  label: string;
  countKey?: keyof ProductListCounts;
}[] = [
  { name: "all", label: "全部" },
  { name: "0", label: "待审核", countKey: "pending" },
  { name: "1", label: "审核通过", countKey: "approved" },
  { name: "2", label: "审核拒绝", countKey: "rejected" },
  { name: "3", label: "已撤销", countKey: "revoked" }
];

const loading = ref(false);
const auditList = ref<Product[]>([]);
const selectedRows = ref<Product[]>([]);
const activeTab = ref<AuditTabName>("all");
const tableRef = ref();
/** 各审核状态的数量（随商品列表接口返回） */
const counts = ref<ProductListCounts>();

/** 分页签展示数据：附加对应审核状态的数量 */
const statusTabs = computed(() =>
  auditTabOptions.map(tab => ({
    ...tab,
    count: tab.countKey ? counts.value?.[tab.countKey] : undefined
  }))
);

/** 分页参数 */
const listParams = ref({
  page: 1,
  limit: DEFAULT_PAGE_LIMIT,
  total: 0,
  keyword: "",
  /** 排序：形如 created_at:desc，空字符串表示后端默认排序 */
  order_by: ""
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
    field: "product_name",
    title: "商品名称",
    minWidth: 200,
    align: "left"
  },
  {
    field: "spu_code",
    title: "商品编码",
    minWidth: 160,
    align: "left"
  },
  {
    field: "default_sku_image",
    title: "主图",
    width: 90,
    slots: { default: "default_sku_image" }
  },
  {
    field: "brand",
    title: "品牌",
    width: 140,
    slots: { default: "brand-default" }
  },
  {
    field: "categories",
    title: "分类",
    minWidth: 200,
    slots: { default: "category-default" }
  },
  {
    field: "min_sale_price",
    title: "价格",
    width: 150,
    slots: { default: "price-default" }
  },
  {
    field: "total_stock",
    title: "库存",
    width: 90
  },
  {
    field: "status",
    title: "商品状态",
    width: 100,
    slots: { default: "status-default" }
  },
  {
    field: "audit_status",
    title: "审核状态",
    width: 110,
    slots: { default: "audit_status-default" }
  },
  {
    field: "audit_remark",
    title: "审核备注",
    minWidth: 180,
    align: "left",
    slots: { default: "audit_remark-default" }
  },
  {
    field: "auditor",
    title: "审核人",
    width: 120,
    slots: { default: "auditor-default" }
  },
  {
    field: "audited_at",
    title: "审核时间",
    width: 170
  },
  {
    field: "created_at",
    title: "创建时间",
    width: 170,
    sortable: true
  },
  {
    field: "operation",
    title: "操作",
    width: 200,
    slots: { default: "operation-default" },
    params: { noSetColumn: true }
  }
]);

/** 价格文案：最低价与最高价相同时只展示一个 */
const priceText = (row: Product) => {
  if (!row.min_sale_price && !row.max_sale_price) {
    return row.default_sku_sale_price ? `¥${row.default_sku_sale_price}` : "-";
  }
  if (row.min_sale_price === row.max_sale_price) {
    return `¥${row.min_sale_price}`;
  }
  return `¥${row.min_sale_price} - ¥${row.max_sale_price}`;
};

/** 审核状态标签信息，缺省时展示 - */
const auditStatusTag = (status?: ProductAuditStatus) =>
  status === undefined || status === null
    ? { label: "-", type: "info" as const }
    : AUDIT_STATUS_MAP[status];

/** 主图放大预览列表：按行缓存数组引用，避免每次渲染新建数组 */
const previewListCache = new WeakMap<Product, string[]>();
const previewList = (row: Product) => {
  let list = previewListCache.get(row);
  if (!list) {
    list = [row.default_sku_image_url as string];
    previewListCache.set(row, list);
  }
  return list;
};

/** 获取商品审核列表 */
const fetchAuditList = async () => {
  loading.value = true;
  try {
    const res = await getProducts({
      page: listParams.value.page,
      limit: listParams.value.limit,
      keyword: listParams.value.keyword.trim() || undefined,
      audit_status:
        activeTab.value === "all"
          ? undefined
          : (Number(activeTab.value) as ProductAuditStatus),
      order_by: listParams.value.order_by || undefined,
      /** 标识是否为审核页面 */
      is_audit_page: 1
    });
    if (res.code === 200) {
      auditList.value = res.data ?? [];
      listParams.value.total = res.total ?? 0;
      listParams.value.page = res.page ?? listParams.value.page;
      counts.value = res.counts;
    }
  } catch (error) {
    console.error("获取商品审核列表失败:", error);
  } finally {
    loading.value = false;
  }
};

/** 分页签切换 */
const handleTabChange = () => {
  listParams.value.page = 1;
  fetchAuditList();
};

/** 查询 */
const handleSearch = () => {
  listParams.value.page = 1;
  fetchAuditList();
};

/** 重置搜索 */
const handleReset = () => {
  listParams.value.keyword = "";
  listParams.value.page = 1;
  fetchAuditList();
};

/** 分页变化 */
const handlePaginationChange = (pagination: typeof listParams.value) => {
  listParams.value = { ...listParams.value, ...pagination };
  fetchAuditList();
};

/** 排序变化：orderBy 形如 created_at:desc，空字符串表示取消排序 */
const handleSortChange = ({ orderBy }: { orderBy: string }) => {
  listParams.value.order_by = orderBy;
  listParams.value.page = 1;
  fetchAuditList();
};

/** 表格勾选变化 */
const handleSelectionChange = (rows: Product[]) => {
  selectedRows.value = rows;
};

/** 查看商品详情 */
const handleDetail = (row: Product) => {
  addDialog({
    title: "商品详情",
    width: "980px",
    alignCenter: true,
    closeOnClickModal: false,
    hideFooter: true,
    fullscreenIcon: true,
    appendToBody: true,
    contentRenderer: () => h(ProductAuditDetail, { id: row.id })
  });
};

/** 打开审核弹窗（单条或批量） */
const openAuditDialog = (rows: Product[]) => {
  if (!rows.length) return;
  const isBatch = rows.length > 1;
  const first = rows[0];
  const defaultStatus: ProductAuditResult =
    !isBatch && first.audit_status === 2 ? 2 : 1;
  const auditForm = reactive<{
    audit_status: ProductAuditResult;
    audit_remark: string;
  }>({
    audit_status: defaultStatus,
    audit_remark: ""
  });
  const formRef = ref<FormInstance>();

  /** 审核表单校验规则：拒绝时必须填写审核备注 */
  const rules: FormRules = {
    audit_status: [
      { required: true, message: "请选择审核结果", trigger: "change" }
    ],
    audit_remark: [
      {
        validator: (_rule, value, callback) => {
          if (auditForm.audit_status === 2 && !String(value ?? "").trim()) {
            callback(new Error("拒绝时请填写审核备注"));
            return;
          }
          callback();
        },
        trigger: ["blur", "change"]
      },
      { max: 255, message: "审核备注不能超过255个字符", trigger: "blur" }
    ]
  };

  addDialog({
    title: isBatch ? `批量审核（${rows.length}）` : "商品审核",
    width: "560px",
    alignCenter: true,
    closeOnClickModal: false,
    sureBtnLoading: true,
    appendToBody: true,
    contentRenderer: () =>
      h(
        ElForm,
        {
          ref: (el: any) => {
            formRef.value = el;
          },
          model: auditForm,
          rules,
          labelWidth: "90px",
          labelPosition: "right"
        },
        () => [
          h(ElFormItem, { label: "审核结果", prop: "audit_status" }, () =>
            h(
              ElRadioGroup,
              {
                modelValue: auditForm.audit_status,
                "onUpdate:modelValue": (val: ProductAuditResult) => {
                  auditForm.audit_status = val;
                }
              },
              () => [
                h(ElRadio, { value: 1 }, () => "审核通过"),
                h(ElRadio, { value: 2 }, () => "审核拒绝")
              ]
            )
          ),
          h(ElFormItem, { label: "审核备注", prop: "audit_remark" }, () =>
            h(ElInput, {
              modelValue: auditForm.audit_remark,
              "onUpdate:modelValue": (val: string) => {
                auditForm.audit_remark = val;
              },
              type: "textarea",
              rows: 4,
              maxlength: 255,
              showWordLimit: true,
              placeholder: "拒绝时请填写审核备注，通过时可留空"
            })
          )
        ]
      ),
    beforeSure: async (done, { options, index, closeLoading }) => {
      const valid = await formRef.value?.validate().catch(() => false);
      if (!valid) {
        closeLoading();
        return;
      }

      try {
        const res = await auditProduct({
          ids: rows.map(item => item.id).join(","),
          audit_status: auditForm.audit_status,
          audit_remark: auditForm.audit_remark.trim()
        });
        if (res.code === 200) {
          closeDialog(options, index);
          ElMessage.success("审核成功");
          tableRef.value?.clearCheckboxRow();
          selectedRows.value = [];
          fetchAuditList();
        } else {
          ElMessage.error(res.msg || "审核失败");
        }
      } catch (error) {
        console.error("审核商品失败:", error);
      } finally {
        closeLoading();
      }
    }
  });
};

/** 单条审核 */
const handleAudit = (row: Product) => {
  openAuditDialog([row]);
};

/** 撤销审核（审核通过 -> 已撤销） */
const handleRevokeAudit = (row: Product) => {
  ElMessageBox.prompt("请输入撤销审核备注", "撤销审核", {
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    inputType: "textarea",
    inputPlaceholder: "请输入撤销审核备注",
    inputValidator: (value: string) => {
      if (!String(value ?? "").trim()) return "撤销审核时请填写审核备注";
      if (String(value).length > 255) return "审核备注不能超过255个字符";
      return true;
    }
  })
    .then(async ({ value }) => {
      try {
        const res = await auditProduct({
          ids: String(row.id),
          audit_status: 3,
          audit_remark: String(value).trim()
        });
        if (res.code === 200) {
          ElMessage.success("撤销审核成功");
          tableRef.value?.clearCheckboxRow();
          selectedRows.value = [];
          fetchAuditList();
        } else {
          ElMessage.error(res.msg || "撤销审核失败");
        }
      } catch (error) {
        console.error("撤销审核失败:", error);
      }
    })
    .catch(() => {});
};

/** 批量审核 */
const handleBatchAudit = () => {
  if (!selectedRows.value.length) return;
  openAuditDialog(selectedRows.value);
};

onMounted(() => {
  fetchAuditList();
});
</script>

<style scoped>
/* 卡片头部：去掉下边框与左内距，分隔线改由 tabs 自带的下划线提供 */
.pager-card :deep(.el-card__header) {
  padding-bottom: 0;
  border-bottom: none;
}

/* 状态分页签放在头部左侧，去掉默认下外边距 */
.status-tabs :deep(.el-tabs__header) {
  margin: 0;
}

/* 按钮按权限隐藏后，隐藏被"孤立"的首尾分割线 */
.operation-actions :deep(.el-divider--vertical:first-child),
.operation-actions :deep(.el-divider--vertical:last-child) {
  display: none;
}
</style>
