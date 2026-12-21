<template>
  <div v-loading="loading" class="audit-detail flex flex-col">
    <el-empty v-if="!loading && !detail" description="暂无商品详情" />

    <template v-else-if="detail">
      <el-scrollbar class="min-h-0 flex-1" view-class="pr-2">
        <!-- 顶部概要 -->
        <div class="mb-4 flex items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h2 class="truncate text-base font-semibold">
                {{ detail.product_name || "-" }}
              </h2>
              <el-tag :type="auditStatusInfo.type" size="small">
                {{ auditStatusInfo.label }}
              </el-tag>
              <el-tag :type="productStatusInfo.type" size="small">
                {{ productStatusInfo.label }}
              </el-tag>
            </div>
            <p class="mt-1 text-xs text-(--el-text-color-secondary)">
              SPU编码 · {{ detail.spu_code || "-" }}
            </p>
          </div>
        </div>

        <!-- 基本信息 -->
        <el-descriptions :column="2" border size="small" class="mb-4">
          <el-descriptions-item label="品牌">
            {{ detail.brand?.name || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="分类">
            {{ categoryText }}
          </el-descriptions-item>
          <el-descriptions-item label="售价">
            {{ priceText }}
          </el-descriptions-item>
          <el-descriptions-item label="总库存">
            {{ detail.total_stock ?? 0 }}
          </el-descriptions-item>
          <el-descriptions-item label="商品描述" :span="2">
            {{ detail.product_description || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="轮播图" :span="2">
            <div
              v-if="detail.slider_images?.length"
              class="flex flex-wrap gap-2"
            >
              <el-image
                v-for="(img, index) in detail.slider_images"
                :key="index"
                :src="img"
                class="size-14 rounded"
                fit="cover"
                :preview-src-list="detail.slider_images"
                :initial-index="index"
                preview-teleported
              />
            </div>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="审核备注" :span="2">
            {{ detail.audit_remark || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="审核人">
            {{ detail.auditor?.nickname || detail.auditor?.username || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="审核时间">
            {{ detail.audited_at || "-" }}
          </el-descriptions-item>
        </el-descriptions>

        <!-- 规格项 -->
        <div class="mb-2 text-sm font-semibold">规格项</div>
        <div class="mb-4 flex flex-col gap-y-2">
          <template v-if="detail.specs?.length">
            <div
              v-for="spec in detail.specs"
              :key="spec.id"
              class="flex items-start gap-x-2"
            >
              <span
                class="w-20 shrink-0 text-sm text-(--el-text-color-secondary)"
              >
                {{ spec.name }}
              </span>
              <div class="flex flex-wrap gap-1.5">
                <div
                  v-for="value in spec.values"
                  :key="value.id"
                  class="flex items-center gap-1 rounded bg-(--el-fill-color-light) px-1.5 py-0.5 text-xs"
                >
                  <el-image
                    v-if="value.image_url"
                    :src="value.image_url"
                    class="size-5 rounded"
                    fit="cover"
                    :preview-src-list="[value.image_url]"
                    preview-teleported
                  />
                  <span>{{ value.value }}</span>
                </div>
              </div>
            </div>
          </template>
          <span v-else class="text-sm text-(--el-text-color-placeholder)"
            >暂无规格</span
          >
        </div>

        <!-- SKU 列表 -->
        <div class="mb-2 text-sm font-semibold">
          SKU列表（{{ detail.skus?.length || 0 }}）
        </div>
        <el-table :data="detail.skus || []" border size="small" class="mb-4">
          <el-table-column label="图片" width="70" align="center">
            <template #default="{ row }">
              <el-image
                v-if="row.image_url"
                :src="row.image_url"
                class="size-9 rounded"
                fit="cover"
                :preview-src-list="[row.image_url]"
                preview-teleported
              />
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column
            label="SKU名称"
            prop="name"
            min-width="160"
            show-overflow-tooltip
          />
          <el-table-column label="规格组合" min-width="200">
            <template #default="{ row }">
              <div class="flex flex-wrap gap-1">
                <el-tag
                  v-for="spec in row.sku_specs || []"
                  :key="`${spec.spec_id}-${spec.spec_value_id}`"
                  size="small"
                  type="info"
                >
                  {{ spec.spec_name }}：{{ spec.spec_value }}
                </el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="售价" width="100" align="right">
            <template #default="{ row }">¥{{ row.sale_price }}</template>
          </el-table-column>
          <el-table-column label="划线价" width="100" align="right">
            <template #default="{ row }">¥{{ row.strike_price }}</template>
          </el-table-column>
          <el-table-column
            label="库存"
            prop="stock"
            width="80"
            align="center"
          />
          <el-table-column label="默认" width="70" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.is_default === 1" type="success" size="small">
                默认
              </el-tag>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="80" align="center">
            <template #default="{ row }">
              <el-tag
                :type="row.status === 1 ? 'success' : 'info'"
                size="small"
              >
                {{ row.status === 1 ? "启用" : "禁用" }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>

        <!-- 商品详情 -->
        <template
          v-if="detail.detail?.detail_html || detail.detail?.mobile_detail_html"
        >
          <div class="mb-2 text-sm font-semibold">商品详情</div>
          <el-tabs v-model="detailTab">
            <el-tab-pane
              v-if="detail.detail?.detail_html"
              label="PC端详情"
              name="pc"
            >
              <div class="rich-content" v-html="detail.detail.detail_html" />
            </el-tab-pane>
            <el-tab-pane
              v-if="detail.detail?.mobile_detail_html"
              label="移动端详情"
              name="mobile"
            >
              <div
                class="rich-content"
                v-html="detail.detail.mobile_detail_html"
              />
            </el-tab-pane>
          </el-tabs>
        </template>
      </el-scrollbar>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  getProductDetail,
  type ProductAuditStatus,
  type ProductDetail,
  type ProductStatus
} from "@/api/product";

defineOptions({
  name: "ProductAuditDetail"
});

const props = defineProps<{
  /** 商品 SPU ID */
  id: number;
}>();

const loading = ref(false);
const detail = ref<ProductDetail>();
const detailTab = ref("pc");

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

/** 商品状态文案与标签颜色 */
const PRODUCT_STATUS_MAP: Record<
  ProductStatus,
  { label: string; type: "warning" | "success" | "info" }
> = {
  0: { label: "草稿", type: "warning" },
  1: { label: "上架", type: "success" },
  2: { label: "下架", type: "info" }
};

const auditStatusInfo = computed(
  () =>
    AUDIT_STATUS_MAP[detail.value?.audit_status ?? 0] ?? {
      label: "-",
      type: "info" as const
    }
);

const productStatusInfo = computed(
  () =>
    PRODUCT_STATUS_MAP[detail.value?.status ?? 0] ?? {
      label: "-",
      type: "info" as const
    }
);

/** 分类文案：多个分类以 / 连接 */
const categoryText = computed(
  () =>
    (detail.value?.categories || [])
      .map(item => item.category_name)
      .join(" / ") || "-"
);

/** 价格文案：最低价与最高价相同时只展示一个 */
const priceText = computed(() => {
  const data = detail.value;
  if (!data) return "-";
  if (!data.min_sale_price && !data.max_sale_price) {
    return data.default_sku_sale_price
      ? `¥${data.default_sku_sale_price}`
      : "-";
  }
  if (data.min_sale_price === data.max_sale_price) {
    return `¥${data.min_sale_price}`;
  }
  return `¥${data.min_sale_price} - ¥${data.max_sale_price}`;
});

/** 获取商品详情 */
const fetchDetail = async () => {
  loading.value = true;
  try {
    const res = await getProductDetail(props.id);
    if (res.code === 200) {
      detail.value = res.data;
    }
  } catch (error) {
    console.error("获取商品详情失败:", error);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  fetchDetail();
});
</script>

<style scoped>
.audit-detail {
  height: 65vh;
  min-height: 20rem;
}

/* 弹窗全屏时占满可视高度，滚动区随之伸展 */
.el-dialog.is-fullscreen .audit-detail {
  height: calc(100vh - 5rem);
}

.rich-content :deep(img) {
  max-width: 100%;
}
</style>
