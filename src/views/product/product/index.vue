<template>
  <div
    class="h-full w-full grid grid-rows-[auto_1fr] gap-3 transition-[grid-template-columns] duration-200"
    :class="
      isCategoryCollapsed
        ? 'grid-cols-[2.5rem_minmax(0,1fr)]'
        : 'grid-cols-[16rem_minmax(0,1fr)]'
    "
  >
    <!-- 左侧分类树：勾选分类后按 category_ids 过滤商品列表，支持像菜单一样收起 -->
    <el-card
      shadow="never"
      class="category-card row-span-2"
      :class="{ 'is-collapsed': isCategoryCollapsed }"
    >
      <template #header>
        <div
          class="flex items-center overflow-hidden"
          :class="isCategoryCollapsed ? 'justify-center' : 'justify-between'"
        >
          <!-- 文本常驻 DOM 并用宽度/透明度过渡，避免展开时提前占位换行 -->
          <span
            class="font-medium whitespace-nowrap overflow-hidden transition-all duration-200"
            :class="
              isCategoryCollapsed ? 'max-w-0 opacity-0' : 'max-w-24 opacity-100'
            "
            >商品分类</span
          >
          <el-tooltip
            :content="isCategoryCollapsed ? '展开分类' : '收起分类'"
            placement="bottom"
            effect="light"
          >
            <el-button
              text
              size="small"
              class="collapse-btn shrink-0"
              :icon="isCategoryCollapsed ? Expand : Fold"
              @click="isCategoryCollapsed = !isCategoryCollapsed"
            />
          </el-tooltip>
        </div>
      </template>
      <div
        v-show="!isCategoryCollapsed"
        ref="categoryTreeWrapRef"
        v-loading="categoryLoading"
        class="flex-1 min-h-0"
      >
        <el-tree-v2
          ref="categoryTreeRef"
          :data="categoryTree"
          :props="categoryTreeProps"
          :height="categoryTreeHeight"
          :default-expanded-keys="categoryExpandedKeys"
          :empty-text="categoryLoading ? '加载中...' : '暂无分类'"
          show-checkbox
          @check="handleCategoryCheck"
        />
      </div>
    </el-card>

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

          <div class="flex items-center">
            <el-button
              v-perms="['product.store']"
              type="primary"
              :icon="Plus"
              @click="handleCreate"
              >添加商品</el-button
            >
            <!-- <el-button :icon="ExportOutlined">导出</el-button> -->
            <!-- <el-button :icon="Refresh" :loading="loading" @click="fetchProducts"
              >刷新</el-button
            > -->
          </div>
        </div>
      </template>

      <div v-loading="loading" class="h-full min-h-0 overflow-hidden">
        <XPopperProxy @confirm="handleDeleteConfirm">
          <XVirtualTable
            ref="tableRef"
            row-key="id"
            :columns="columnsConfig"
            :data="productList"
            :pagination="listParams"
            @pagination-change="handlePaginationChange"
            @sort-change="handleSortChange"
            @update:selectedRows="handleSelectionChange"
          >
            <!-- 主图列自定义渲染 -->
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

            <!-- 品牌列自定义渲染 -->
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

            <!-- 分类列自定义渲染：按列宽自适应展示，放不下的以 +N 折叠，仅溢出时悬停查看全部 -->
            <template #category-default="{ row }">
              <XCategoryTags
                v-if="row.categories?.length"
                :categories="row.categories"
              />
              <span v-else class="text-(--el-text-color-placeholder)">-</span>
            </template>

            <!-- 价格列自定义渲染 -->
            <template #price-default="{ row }">
              <span>{{ priceText(row) }}</span>
            </template>

            <!-- 状态列自定义渲染：回收站不提供上下架操作，状态以标签展示 -->
            <template #status-default="{ row }">
              <el-tag v-if="isTrashed" type="info">
                {{ statusTextMap[row.status] }}
              </el-tag>
              <el-tag v-else-if="row.status == 0" type="warning">草稿</el-tag>
              <el-switch
                v-else
                :model-value="row.status"
                :active-value="1"
                :inactive-value="2"
                inline-prompt
                :loading="loadingStatusMap[row.id]"
                active-text="上架"
                inactive-text="下架"
                :disabled="!canUpdateStatus || row.audit_status === 0"
                @change="handleStatusChange($event as ProductStatus, row)"
              />
            </template>

            <!-- 审核状态列自定义渲染 -->
            <template #audit_status-default="{ row }">
              <el-tag
                :type="auditStatusTag(row.audit_status).type"
                size="small"
              >
                {{ auditStatusTag(row.audit_status).label }}
              </el-tag>
            </template>

            <!-- 审核备注列自定义渲染 -->
            <template #audit_remark-default="{ row }">
              <span
                class="block truncate"
                :title="row.audit_remark || undefined"
                >{{ row.audit_remark || "-" }}</span
              >
            </template>

            <!-- 审核人列自定义渲染 -->
            <template #auditor-default="{ row }">
              <XOperatorCell :user="row.auditor" />
            </template>

            <!-- 创建人列自定义渲染 -->
            <template #creator-default="{ row }">
              <XOperatorCell :user="row.creator" />
            </template>

            <!-- 更新人列自定义渲染 -->
            <template #updater-default="{ row }">
              <XOperatorCell :user="row.updater" />
            </template>

            <!-- 操作列自定义渲染：回收站展示恢复与彻底删除 -->
            <template #operation-default="{ row }">
              <div class="operation-actions inline-flex items-center">
                <template v-if="isTrashed">
                  <el-button
                    v-perms="['product.restore']"
                    link
                    type="primary"
                    @click="handleRestore(row)"
                  >
                    恢复
                  </el-button>

                  <el-divider direction="vertical" />

                  <el-button
                    v-perms="['product.destroy']"
                    link
                    type="danger"
                    data-proxy-popover
                    data-popover-title="彻底删除后不可恢复，确定删除此商品吗？"
                    :data-row-data="JSON.stringify({ id: row.id })"
                  >
                    彻底删除
                  </el-button>
                </template>

                <template v-else>
                  <el-button
                    v-perms="['product.update']"
                    link
                    type="primary"
                    @click="handleEdit(row)"
                  >
                    编辑
                  </el-button>

                  <template v-if="row.audit_status === 2">
                    <el-divider direction="vertical" />

                    <el-button
                      link
                      type="warning"
                      @click="handleViewRejectReason(row)"
                    >
                      拒绝原因
                    </el-button>
                  </template>

                  <el-divider direction="vertical" />

                  <el-button
                    v-perms="['product.destroy']"
                    link
                    type="danger"
                    data-proxy-popover
                    data-popover-title="确定删除此商品吗？"
                    :data-row-data="JSON.stringify({ id: row.id })"
                  >
                    删除
                  </el-button>
                </template>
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
                    v-if="isTrashed && hasPerms(['product.restore'])"
                    plain
                    size="small"
                    type="primary"
                    :disabled="!selectedRows.length"
                    @click="handleRestoreBatch"
                  >
                    批量恢复
                  </el-button>

                  <el-button
                    v-if="hasPerms(['product.destroy'])"
                    plain
                    size="small"
                    type="danger"
                    :disabled="!selectedRows.length"
                    @click="handleBatchDelete"
                  >
                    批量删除
                  </el-button>

                  <el-button
                    v-if="!isTrashed && hasPerms(['product.updateCategory'])"
                    plain
                    size="small"
                    :disabled="!selectedRows.length"
                    @click="handleBatchCategory"
                  >
                    批量编辑分类
                  </el-button>

                  <el-button
                    v-if="!isTrashed && hasPerms(['product.updateStatus'])"
                    plain
                    size="small"
                    :disabled="!selectedRows.length"
                    @click="handleBatchStatus(1)"
                  >
                    批量上架
                  </el-button>

                  <el-button
                    v-if="!isTrashed && hasPerms(['product.updateStatus'])"
                    plain
                    size="small"
                    :disabled="!selectedRows.length"
                    @click="handleBatchStatus(2)"
                  >
                    批量下架
                  </el-button>
                </BtnContainer>
              </div>
            </template>
          </XVirtualTable>
        </XPopperProxy>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onActivated, h } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  ElMessage,
  ElMessageBox,
  ElRadioButton,
  ElRadioGroup,
  ElTreeV2
} from "element-plus";
import { Refresh, Plus, Search, Expand, Fold } from "@element-plus/icons-vue";
import {
  getProducts,
  updateProductStatus,
  updateProductCategory,
  deleteProduct,
  restoreProduct,
  type Product,
  type ProductAuditStatus,
  type ProductListCounts,
  type ProductStatus,
  type YesNoFlag
} from "@/api/product";
import { getCategories, type Category } from "@/api/category";
import XVirtualTable from "@/components/XVirtualTable/index.vue";
import XPopperProxy from "@/components/XPopperProxy/index.vue";
import XOperatorCell from "@/components/XOperatorCell/index.vue";
import XCategoryTags from "@/components/XCategoryTags/index.vue";
import BtnContainer from "@/components/BtnContainer/index.vue";
import { addDialog } from "@/components/ReDialog";
import { DEFAULT_PAGE_LIMIT } from "@/config/pagination";
import ExportOutlined from "~icons/ant-design/export-outlined";
import { hasPerms } from "@/utils/auth.js";
import { useResizeObserver, useWindowSize } from "@vueuse/core";

defineOptions({
  name: "ProductList"
});

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const productList = ref<Product[]>([]);
const selectedRows = ref<Product[]>([]);
const tableRef = ref();
const loadingStatusMap = ref<Record<number, boolean>>({});
/** 批量编辑分类弹窗内的虚拟树实例，用于读取勾选结果 */
let batchCategoryTree: any = null;
/** 首次激活由 onMounted 请求，避免重复加载 */
let isFirstActivated = true;

/** 分类树数据 / 加载状态 */
const categoryTree = ref<Category[]>([]);
const categoryLoading = ref(false);
/** 窗口宽度：用于窄屏自动收起分类树 */
const { width: windowWidth } = useWindowSize();
/** 分类树是否收起（类似侧边菜单折叠），窄屏默认收起以给表格留出空间 */
const isCategoryCollapsed = ref(windowWidth.value < 1280);
// 从宽屏切到窄屏（<1280）时自动收起；手动展开后不强制覆盖
watch(windowWidth, (width, oldWidth) => {
  if (width < 1280 && (oldWidth ?? 1280) >= 1280) {
    isCategoryCollapsed.value = true;
  }
});
const categoryTreeRef = ref();
const categoryTreeWrapRef = ref<HTMLDivElement>();
/** 已勾选的分类ID（父分类勾选时含其全部后代） */
const selectedCategoryIds = ref<number[]>([]);

/** el-tree-v2 配置：value 为节点唯一键 */
const categoryTreeProps = {
  value: "id",
  label: "category_name",
  children: "children"
};

/** 分类树容器高度：el-tree-v2 需固定高度才能虚拟滚动，避免撑开页面出现滚动条 */
const categoryTreeHeight = ref(400);

/** 默认展开全部分类（el-tree-v2 无 default-expand-all，用全部节点ID展开） */
const categoryExpandedKeys = computed(() => {
  const keys: number[] = [];
  const walk = (nodes: Category[]) => {
    nodes.forEach(node => {
      keys.push(node.id);
      if (node.children?.length) walk(node.children);
    });
  };
  walk(categoryTree.value);
  return keys;
});

/** 状态分页签名称：all 表示全部，其余与后端 counts 的字段一致 */
type ProductTabName = "all" | keyof ProductListCounts;

/** 状态分页签：status / show_trashed 为对应的查询条件 */
const statusTabOptions: {
  name: ProductTabName;
  label: string;
  status?: ProductStatus;
  show_trashed: YesNoFlag;
}[] = [
  { name: "all", label: "全部", status: undefined, show_trashed: 0 },
  { name: "draft", label: "草稿", status: 0, show_trashed: 0 },
  { name: "on_sale", label: "上架", status: 1, show_trashed: 0 },
  { name: "off_sale", label: "下架", status: 2, show_trashed: 0 },
  { name: "trashed", label: "回收站", status: undefined, show_trashed: 1 }
];

/** 所有分页签名称，用于校验 URL 参数 */
const tabNames = statusTabOptions.map(item => item.name);

/** 当前分页签：优先取 URL 参数（刷新后保留），非法值回落到全部 */
const activeTab = ref<ProductTabName>(
  tabNames.includes(route.query.tab as ProductTabName)
    ? (route.query.tab as ProductTabName)
    : "all"
);

/** 各状态的商品数量（随列表接口返回） */
const counts = ref<ProductListCounts>();

/** 分页签展示数据：附加对应状态的数量 */
const statusTabs = computed(() =>
  statusTabOptions.map(tab => ({
    ...tab,
    count: counts.value?.[tab.name as keyof ProductListCounts]
  }))
);

/** 当前是否处于回收站分页签 */
const isTrashed = computed(() => activeTab.value === "trashed");

/** 回收站分页签对应的是否标记：0=否 1=是 */
const isTrashedFlag = computed<YesNoFlag>(() => (isTrashed.value ? 1 : 0));

/** 是否具备上下架权限：缓存一次，避免在每行状态列渲染时重复调用 hasPerms */
const canUpdateStatus = computed(() => hasPerms("product.updateStatus"));

/** 状态文案：0=草稿 1=上架 2=下架 */
const statusTextMap: Record<ProductStatus, string> = {
  0: "草稿",
  1: "上架",
  2: "下架"
};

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

/** 审核状态标签信息，缺省时展示 - */
const auditStatusTag = (status?: ProductAuditStatus) =>
  status === undefined || status === null
    ? { label: "-", type: "info" as const }
    : AUDIT_STATUS_MAP[status];

/** 查看审核拒绝原因 */
const handleViewRejectReason = (row: Product) => {
  ElMessageBox.alert(row.audit_remark || "暂无拒绝原因", "审核拒绝原因", {
    confirmButtonText: "知道了",
    type: "warning"
  });
};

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
    width: 150,
    slots: { default: "brand-default" }
  },
  {
    field: "categories",
    title: "分类",
    minWidth: 220,
    align: "left",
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
    title: "状态",
    width: 110,
    slots: { default: "status-default" },
    params: {
      localFilter: true,
      filterConfig: { ...statusTextMap }
    }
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
    width: 180
  },
  {
    field: "sort",
    title: "排序",
    width: 90
  },
  {
    field: "creator",
    title: "创建人",
    width: 120,
    slots: { default: "creator-default" }
  },
  {
    field: "created_at",
    title: "创建时间",
    width: 180,
    sortable: true
  },
  {
    field: "updater",
    title: "更新人",
    width: 120,
    slots: { default: "updater-default" }
  },
  {
    field: "updated_at",
    title: "更新时间",
    width: 180,
    sortable: true
  },
  {
    field: "operation",
    title: "操作",
    width: 190,
    slots: { default: "operation-default" },
    params: { noSetColumn: true }
  }
]);

/** 价格文案：最低价与最高价相同时只展示一个 */
const priceText = (row: Product) => {
  if (!row.default_sku_sale_price) return "-";
  return `¥${row.default_sku_sale_price}`;
};

/** 主图放大预览列表：按行缓存数组引用，避免每次渲染新建数组触发 el-image 更新 */
const previewListCache = new WeakMap<Product, string[]>();
const previewList = (row: Product) => {
  let list = previewListCache.get(row);
  if (!list) {
    list = [row.default_sku_image_url as string];
    previewListCache.set(row, list);
  }
  return list;
};

/** 获取商品列表 */
const fetchProducts = async () => {
  loading.value = true;
  try {
    const tab = statusTabOptions.find(item => item.name === activeTab.value);
    const res = await getProducts({
      ...listParams.value,
      status: tab?.status,
      show_trashed: tab?.show_trashed,
      category_ids: selectedCategoryIds.value,
      order_by: listParams.value.order_by || undefined
    });
    if (res.code === 200) {
      productList.value = res.data;
      listParams.value.total = res.total;
      counts.value = res.counts;
    }
  } catch (error) {
    console.error("获取商品列表失败:", error);
  } finally {
    loading.value = false;
  }
};

/** 获取分类树 */
const fetchCategoryTree = async () => {
  categoryLoading.value = true;
  try {
    const res = await getCategories();
    if (res.code === 200) {
      categoryTree.value = res.data;
    }
  } catch (error) {
    console.error("获取分类列表失败:", error);
  } finally {
    categoryLoading.value = false;
  }
};

/** 勾选分类：勾选父分类时 el-tree 会联动其全部后代，取其ID数组过滤列表 */
const handleCategoryCheck = () => {
  selectedCategoryIds.value = (categoryTreeRef.value?.getCheckedKeys() ||
    []) as number[];
  listParams.value.page = 1;
  fetchProducts();
};

/** 重置分类筛选 */
const handleCategoryReset = () => {
  categoryTreeRef.value?.setCheckedKeys([]);
  selectedCategoryIds.value = [];
  listParams.value.page = 1;
  fetchProducts();
};

/** 解析当前列表页地址（携带分页签参数）：href 用于写回地址栏，fullPath 用于返回时的 redirect */
const resolveListUrl = () =>
  router.resolve({
    path: route.path,
    query: { ...route.query, tab: activeTab.value }
  });

/** 切换状态分页签：只改写地址栏，不走路由跳转，避免触发页面过渡动画与组件重挂载 */
const handleTabChange = () => {
  listParams.value.page = 1;
  window.history.replaceState(window.history.state, "", resolveListUrl().href);
  fetchProducts();
};

/** 查询 */
const handleSearch = () => {
  listParams.value.page = 1;
  fetchProducts();
};

/** 重置搜索 */
const handleReset = () => {
  listParams.value.keyword = "";
  listParams.value.page = 1;
  fetchProducts();
};

/** 分页变化 */
const handlePaginationChange = (pagination: typeof listParams.value) => {
  listParams.value = { ...listParams.value, ...pagination };
  fetchProducts();
};

/** 排序变化：orderBy 形如 created_at:desc，空字符串表示取消排序 */
const handleSortChange = ({ orderBy }: { orderBy: string }) => {
  listParams.value.order_by = orderBy;
  listParams.value.page = 1;
  fetchProducts();
};

/** 表格勾选变化 */
const handleSelectionChange = (rows: Product[]) => {
  selectedRows.value = rows;
};

/** 恢复商品（回收站）：ids 支持单个ID或逗号分隔的多个ID */
const restoreProducts = async (ids: string) => {
  try {
    const res = await restoreProduct(ids);
    if (res.code === 200) {
      ElMessage.success(res.msg || "恢复成功");
      tableRef.value?.clearCheckboxRow();
      fetchProducts();
    }
  } catch (error) {
    console.error("恢复商品失败:", error);
  }
};

/** 恢复单个商品 */
const handleRestore = (row: Product) => {
  restoreProducts(row.id.toString());
};

/** 批量恢复 */
const handleRestoreBatch = () => {
  if (!selectedRows.value.length) return;
  restoreProducts(selectedRows.value.map(row => row.id).join(","));
};

/** 更新单个商品状态 */
const handleStatusChange = async (status: ProductStatus, row: Product) => {
  try {
    loadingStatusMap.value[row.id] = true;
    const res = await updateProductStatus(row.id.toString(), status);
    if (res.code === 200) {
      ElMessage.success(res.msg || "操作成功");
      row.status = status;
    }
  } catch (error) {
    console.error("更新商品状态失败:", error);
  } finally {
    loadingStatusMap.value[row.id] = false;
  }
};

/** 批量上下架 */
const handleBatchStatus = async (status: ProductStatus) => {
  if (!selectedRows.value.length) return;

  try {
    const ids = selectedRows.value.map(row => row.id).join(",");
    const res = await updateProductStatus(ids, status);
    if (res.code === 200) {
      ElMessage.success(res.msg || "操作成功");
      tableRef.value?.clearCheckboxRow();
      fetchProducts();
    }
  } catch (error) {
    console.error("批量更新商品状态失败:", error);
  }
};

/** 打开批量编辑分类弹窗 */
const handleBatchCategory = () => {
  if (!selectedRows.value.length) return;

  /** 分类处理方式：1=覆盖原有分类 0=追加到原有分类 */
  const isOverride = ref<YesNoFlag>(1);

  addDialog({
    title: "批量编辑分类",
    width: "480px",
    appendToBody: true,
    // 关闭即销毁内容，保证每次打开树的勾选状态都是空的
    destroyOnClose: true,
    closeOnClickModal: false,
    sureBtnLoading: true,
    contentRenderer: () =>
      h("div", { class: "flex flex-col gap-y-3" }, [
        h(
          ElRadioGroup,
          {
            modelValue: isOverride.value,
            "onUpdate:modelValue": (val: YesNoFlag) => {
              isOverride.value = val;
            }
          },
          {
            default: () => [
              h(ElRadioButton, { value: 1 }, () => "覆盖原有分类"),
              h(ElRadioButton, { value: 0 }, () => "追加到原有分类")
            ]
          }
        ),
        h(ElTreeV2, {
          data: categoryTree.value,
          props: categoryTreeProps,
          height: 300,
          showCheckbox: true,
          defaultExpandedKeys: categoryExpandedKeys.value,
          emptyText: categoryLoading.value ? "加载中..." : "暂无分类",
          ref: (el: any) => {
            batchCategoryTree = el;
          }
        })
      ]),
    beforeSure: async (done, { closeLoading }) => {
      const category_ids = (batchCategoryTree?.getCheckedKeys() ||
        []) as number[];
      if (!category_ids.length) {
        ElMessage.warning("请至少选择一个分类");
        closeLoading();
        return;
      }

      try {
        const ids = selectedRows.value.map(row => row.id);
        const res = await updateProductCategory(
          ids,
          category_ids,
          isOverride.value
        );
        if (res.code === 200) {
          ElMessage.success(res.msg || "操作成功");
          tableRef.value?.clearCheckboxRow();
          fetchProducts();
          done();
        } else {
          closeLoading();
        }
      } catch (error) {
        console.error("批量编辑分类失败:", error);
        closeLoading();
      }
    }
  });
};

/** 删除商品：ids 支持单个ID或逗号分隔的多个ID，force_delete 为 1 时彻底删除 */
const deleteProducts = async (ids: string, force_delete: YesNoFlag) => {
  try {
    const res = await deleteProduct(ids, force_delete);
    if (res.code === 200) {
      ElMessage.success("删除成功");
      tableRef.value?.clearCheckboxRow();
      fetchProducts();
    }
  } catch (error) {
    console.error("删除商品失败:", error);
  }
};

/** 批量删除 / 彻底删除 */
const handleDeleteBatch = () => {
  if (!selectedRows.value.length) return;
  const ids = selectedRows.value.map(row => row.id).join(",");
  deleteProducts(ids, isTrashedFlag.value);
};

/** 批量删除二次确认（按钮可能在省略号弹层内，不使用 XPopperProxy 事件委托） */
const handleBatchDelete = () => {
  if (!selectedRows.value.length) return;
  ElMessageBox.confirm(
    isTrashed.value ? "确定彻底删除选中的商品吗？" : "确定删除选中的商品吗？",
    "提示",
    {
      type: "warning",
      confirmButtonText: "确定",
      cancelButtonText: "取消"
    }
  )
    .then(() => {
      handleDeleteBatch();
    })
    .catch(() => {});
};

/** 跳转到商品添加/编辑页面 */
const goProductForm = (id?: number) => {
  router.push({
    name: "ProductForm",
    // redirect 带上当前分页签参数，返回列表后仍停留在原来的分页签
    query: { id, redirect: resolveListUrl().fullPath }
  });
};

/** 添加商品 */
const handleCreate = () => {
  goProductForm();
};

/** 编辑商品 */
const handleEdit = (row: Product) => {
  goProductForm(row.id);
};

/** 接收 XPopperProxy 确认回调：batch 表示批量删除，否则为单行删除 */
const handleDeleteConfirm = (row: { id?: number; batch?: boolean }) => {
  if (row.batch) {
    handleDeleteBatch();
    return;
  }
  if (!row.id) return;
  deleteProducts(row.id.toString(), isTrashedFlag.value);
};

onMounted(() => {
  fetchCategoryTree();
  fetchProducts();

  // 根据容器实际高度设置虚拟树高度，保证在卡片内部滚动而非撑开页面
  if (categoryTreeWrapRef.value) {
    useResizeObserver(categoryTreeWrapRef, entries => {
      const { height } = entries[0].contentRect;
      categoryTreeHeight.value = height;
    });
  }
});

/** 从添加/编辑页面返回后刷新列表 */
onActivated(() => {
  if (isFirstActivated) {
    isFirstActivated = false;
    return;
  }
  fetchProducts();
});
</script>

<style scoped>
/* 左侧分类树卡片：整体纵向布局，内容区可滚动 */
.category-card {
  display: flex;
  flex-direction: column;
  transition: all 0.2s;
}

/* 收起状态：仅保留折叠按钮，隐藏内容区占位 */
.category-card.is-collapsed :deep(.el-card__header) {
  padding: 12px 4px;
}

.category-card.is-collapsed :deep(.el-card__body) {
  padding: 0;
}

.collapse-btn {
  padding: 4px;
}

.category-card :deep(.el-card__header) {
  flex-shrink: 0;
  padding: 12px 16px;
  transition: padding 0.2s;
}

.category-card :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding: 8px;
  overflow: hidden;
}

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
