<template>
  <div v-loading="loading" class="apply-detail flex flex-col">
    <el-empty v-if="!loading && !detail" description="暂无申请详情" />

    <template v-else-if="detail">
      <el-scrollbar class="min-h-0 flex-1" view-class="pr-1">
        <!-- 概要 -->
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h2
                class="truncate text-base font-semibold"
                :class="
                  detail.shop_name
                    ? 'text-(--el-text-color-primary)'
                    : 'text-(--el-text-color-placeholder)'
                "
              >
                {{ detail.shop_name || "未填写店铺名称" }}
              </h2>
              <el-tag
                v-if="!detail.shop_name"
                type="warning"
                size="small"
                effect="plain"
              >
                名称缺失
              </el-tag>
              <el-tag :type="statusInfo.type" size="small">
                {{ statusInfo.label }}
              </el-tag>
            </div>
            <p class="mt-1 text-xs text-(--el-text-color-secondary)">
              申请单号 · {{ detail.apply_no || "-" }}
            </p>
          </div>
          <div
            class="flex items-center gap-1 text-xs text-(--el-text-color-secondary)"
          >
            <span>{{ subjectTypeText }}</span>
            <el-divider direction="vertical" />
            <span class="inline-flex items-center gap-1">
              {{ detail.is_small_amount === 1 ? "零星小额" : "非零星小额" }}
              <el-tooltip
                content="零星小额：年交易额 ≤ 10 万；非零星小额：年交易额 > 10 万"
                placement="top"
              >
                <el-icon
                  class="cursor-help text-(--el-text-color-placeholder)"
                  :size="13"
                >
                  <QuestionFilled />
                </el-icon>
              </el-tooltip>
            </span>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <!-- 主体信息 -->
          <section class="info-card fade-up">
            <div class="mb-4 flex items-center gap-2">
              <el-icon class="text-(--el-color-primary)" :size="16">
                <User />
              </el-icon>
              <h3 class="text-sm font-semibold text-(--el-text-color-primary)">
                主体信息
              </h3>
            </div>
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4">
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  真实姓名
                </dt>
                <dd
                  class="mt-1 text-sm font-medium wrap-break-word text-(--el-text-color-primary)"
                >
                  {{ detail.real_name || "-" }}
                </dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  身份证号
                </dt>
                <dd
                  class="mt-1 text-sm font-medium break-all text-(--el-text-color-primary)"
                >
                  {{ detail.id_card_no || "-" }}
                </dd>
              </div>
              <div class="col-span-2 min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  统一社会信用代码
                </dt>
                <dd
                  class="mt-1 text-sm font-medium break-all text-(--el-text-color-primary)"
                >
                  {{ detail.credit_code || "-" }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- 店铺信息 -->
          <section class="info-card fade-up">
            <div class="mb-4 flex items-center gap-2">
              <el-icon class="text-(--el-color-primary)" :size="16">
                <Shop />
              </el-icon>
              <h3 class="text-sm font-semibold text-(--el-text-color-primary)">
                店铺信息
              </h3>
            </div>
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4">
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  店铺名称
                </dt>
                <dd
                  class="mt-1 text-sm font-medium wrap-break-word"
                  :class="
                    detail.shop_name
                      ? 'text-(--el-text-color-primary)'
                      : 'text-(--el-text-color-placeholder)'
                  "
                >
                  {{ detail.shop_name || "未填写" }}
                </dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  联系电话
                </dt>
                <dd
                  class="mt-1 text-sm font-medium break-all text-(--el-text-color-primary)"
                >
                  {{ detail.contact_phone || "-" }}
                </dd>
              </div>
              <div class="col-span-2 min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  所在地区
                </dt>
                <dd
                  class="mt-1 text-sm font-medium wrap-break-word text-(--el-text-color-primary)"
                >
                  {{ regionText }}
                </dd>
              </div>
              <div class="col-span-2 min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  详细地址
                </dt>
                <dd
                  class="mt-1 text-sm font-medium wrap-break-word text-(--el-text-color-primary)"
                >
                  {{ detail.address || "-" }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- 审核信息 -->
          <section class="info-card fade-up md:col-span-2">
            <div class="mb-4 flex items-center gap-2">
              <el-icon class="text-(--el-color-primary)" :size="16">
                <Stamp />
              </el-icon>
              <h3 class="text-sm font-semibold text-(--el-text-color-primary)">
                审核信息
              </h3>
            </div>
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4">
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  提交时间
                </dt>
                <dd
                  class="mt-1 text-sm font-medium text-(--el-text-color-primary)"
                >
                  {{ detail.created_at || "-" }}
                </dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  更新时间
                </dt>
                <dd
                  class="mt-1 text-sm font-medium text-(--el-text-color-primary)"
                >
                  {{ detail.updated_at || "-" }}
                </dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  审核时间
                </dt>
                <dd
                  class="mt-1 text-sm font-medium text-(--el-text-color-primary)"
                >
                  {{ detail.audited_at || "-" }}
                </dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">审核人</dt>
                <dd
                  class="mt-1 flex items-center gap-2 text-sm font-medium text-(--el-text-color-primary)"
                >
                  <template v-if="detail.auditor">
                    <el-avatar
                      :size="24"
                      :src="detail.auditor.avatar || undefined"
                      class="shrink-0"
                    >
                      {{ detail.auditor.nickname?.charAt(0) || "?" }}
                    </el-avatar>
                    <span class="truncate">
                      {{
                        detail.auditor.nickname ||
                        detail.auditor.username ||
                        "-"
                      }}
                    </span>
                  </template>
                  <span v-else class="text-(--el-text-color-placeholder)">
                    -
                  </span>
                </dd>
              </div>
              <div class="col-span-2 min-w-0">
                <dt class="text-xs text-(--el-text-color-secondary)">
                  审核备注
                </dt>
                <dd
                  class="mt-1 rounded-xl bg-(--el-fill-color-light) px-3 py-2 text-sm wrap-break-word text-(--el-text-color-regular)"
                >
                  {{ detail.audit_remark || "暂无审核备注" }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- 证件材料 -->
          <section class="info-card fade-up md:col-span-2">
            <div class="mb-4 flex items-center gap-2">
              <el-icon class="text-(--el-color-primary)" :size="16">
                <Picture />
              </el-icon>
              <h3 class="text-sm font-semibold text-(--el-text-color-primary)">
                证件材料
              </h3>
            </div>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <figure
                v-for="item in imageItems"
                :key="item.label"
                class="image-tile group overflow-hidden rounded-xl border border-(--el-border-color-lighter) bg-(--el-fill-color-light)"
              >
                <div v-if="item.url" class="relative">
                  <el-image
                    :src="item.url"
                    :preview-src-list="previewImages"
                    :initial-index="previewIndex(item.url)"
                    preview-teleported
                    fit="cover"
                    class="aspect-16/10 w-full cursor-zoom-in"
                  />
                  <div
                    class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all duration-300 group-hover:bg-black/25 group-hover:opacity-100"
                  >
                    <el-icon :size="22"><ZoomIn /></el-icon>
                  </div>
                </div>
                <div
                  v-else
                  class="flex aspect-16/10 w-full flex-col items-center justify-center gap-1.5 text-(--el-text-color-placeholder)"
                >
                  <el-icon :size="22"><Picture /></el-icon>
                  <span class="text-xs">未上传</span>
                </div>
                <figcaption class="px-3 py-2.5 text-xs">
                  <span class="font-medium text-(--el-text-color-regular)">
                    {{ item.label }}
                  </span>
                </figcaption>
              </figure>
            </div>
          </section>

          <!-- 这元素为了使用 gap, 防止贴住 footer 元素 -->
          <div />
        </div>
      </el-scrollbar>

      <footer
        class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-(--el-border-color-lighter) pt-4"
      >
        <span class="text-xs text-(--el-text-color-secondary)">
          {{
            canAudit ? "审核结果提交后不可更改，请仔细核对材料" : "该申请已处理"
          }}
        </span>
        <div class="flex items-center">
          <el-button round @click="emit('close')">关闭</el-button>
          <template v-if="canAudit">
            <el-button
              type="danger"
              plain
              round
              @click="emit('audit', detail, 2)"
            >
              驳回
            </el-button>
            <el-button type="success" round @click="emit('audit', detail, 1)">
              审核通过
            </el-button>
          </template>
        </div>
      </footer>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import {
  Picture,
  QuestionFilled,
  Shop,
  Stamp,
  User,
  ZoomIn
} from "@element-plus/icons-vue";
import {
  getShopApplyDetail,
  type ShopApplyDetail,
  type ShopAuditStatus
} from "@/api/shopApply";
import { hasPerms } from "@/utils/auth.js";
import { APPLY_STATUS_MAP, SUBJECT_TYPE_MAP } from "./constants";

interface Props {
  /** 店铺申请ID */
  id: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: "audit", apply: ShopApplyDetail, status: ShopAuditStatus): void;
  (e: "close"): void;
}>();

const loading = ref(false);
const detail = ref<ShopApplyDetail | null>(null);

const statusInfo = computed(() => APPLY_STATUS_MAP[detail.value?.status ?? 0]);

const subjectTypeText = computed(() =>
  detail.value ? SUBJECT_TYPE_MAP[detail.value.subject_type] : "-"
);

const regionText = computed(() => {
  if (!detail.value) return "-";
  const names = [
    detail.value.province_name,
    detail.value.city_name,
    detail.value.district_name,
    detail.value.township_name
  ].filter(Boolean);
  return names.length ? names.join(" / ") : "-";
});

/** 证件材料列表（保持固定顺序，便于对应预览下标） */
const imageItems = computed(() => [
  { label: "身份证正面", url: detail.value?.id_card_front ?? "" },
  { label: "身份证反面", url: detail.value?.id_card_back ?? "" },
  { label: "营业执照", url: detail.value?.business_license ?? "" }
]);

const previewImages = computed(
  () => imageItems.value.map(item => item.url).filter(Boolean) as string[]
);

/** 计算当前图片在预览列表中的下标，保证点击哪张就从哪张开始预览 */
const previewIndex = (url: string) =>
  Math.max(previewImages.value.indexOf(url), 0);

const canAudit = computed(
  () => detail.value?.status === 0 && hasPerms("shop_apply.audit")
);

const fetchDetail = async () => {
  loading.value = true;
  try {
    const res = await getShopApplyDetail(props.id);
    if (res.code === 200) {
      detail.value = res.data;
    } else {
      ElMessage.error(res.msg || "获取申请详情失败");
    }
  } catch (error) {
    console.error("获取店铺申请详情失败:", error);
  } finally {
    loading.value = false;
  }
};

onMounted(fetchDetail);

defineExpose({ reload: fetchDetail });
</script>

<style scoped lang="scss">
.apply-detail {
  height: 65vh;
  min-height: 20rem;
}

/* 弹窗全屏时占满可视高度，滚动区随之伸展 */
.el-dialog.is-fullscreen .apply-detail {
  height: calc(100vh - 5rem);
}

.info-card {
  padding: 1rem 1.125rem;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 1rem;
  box-shadow:
    0 1px 2px rgb(0 0 0 / 4%),
    0 12px 28px -20px rgb(0 0 0 / 30%);
}

.image-tile :deep(.el-image__inner) {
  transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}

.image-tile:hover :deep(.el-image__inner) {
  transform: scale(1.04);
}

@keyframes fade-up {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.fade-up {
  animation: fade-up 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.fade-up:nth-child(2) {
  animation-delay: 60ms;
}

.fade-up:nth-child(3) {
  animation-delay: 120ms;
}
</style>
