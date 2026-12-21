<template>
  <!-- 悬停提示交给外层 XPopperProxy 的单实例 Tooltip 代理，仅在溢出时挂载 data-proxy-tooltip -->
  <div
    ref="containerRef"
    class="relative w-full overflow-hidden"
    :data-proxy-tooltip="isOverflow ? 'true' : undefined"
    :data-tooltip-content="isOverflow ? fullText : undefined"
  >
    <!-- 可见层：只渲染能完整放下的标签，避免窄列时标签被截断一半 -->
    <div
      class="flex items-center gap-x-1 whitespace-nowrap"
      :class="align === 'center' ? 'justify-center' : ''"
    >
      <el-tag
        v-for="item in visibleItems"
        :key="item.id"
        size="small"
        type="info"
        class="shrink-0"
      >
        {{ item.category_name }}
      </el-tag>
      <!-- 超出部分以 +N 折叠 -->
      <el-tag v-if="hiddenCount > 0" size="small" type="info" class="shrink-0">
        +{{ hiddenCount }}
      </el-tag>
    </div>

    <!-- 隐藏测量层：用于获取每个标签的真实宽度，不参与布局也不可见 -->
    <div
      ref="measureRef"
      class="pointer-events-none invisible absolute left-0 top-0 flex h-0 items-center gap-x-1 overflow-hidden whitespace-nowrap"
      aria-hidden="true"
    >
      <el-tag
        v-for="item in categories"
        :key="item.id"
        size="small"
        type="info"
        class="shrink-0"
      >
        {{ item.category_name }}
      </el-tag>
      <!-- 末尾占位用于测量 +N 标签的宽度，按最大位数测量偏保守 -->
      <el-tag size="small" type="info" class="shrink-0">
        +{{ categories.length }}
      </el-tag>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from "vue";

defineOptions({ name: "XCategoryTags" });

interface CategoryItem {
  id: number;
  category_name: string;
}

const props = withDefaults(
  defineProps<{
    /** 分类列表 */
    categories: CategoryItem[];
    /** 对齐方式：left 左对齐，center 居中 */
    align?: "left" | "center";
  }>(),
  { align: "left" }
);

/** 标签间距：与模板中的 gap-x-1（4px）保持一致 */
const TAG_GAP = 4;
/** 宽度判定容差，避免小数像素导致临界情况被误判为溢出 */
const WIDTH_TOLERANCE = 1;

const containerRef = ref<HTMLElement>();
const measureRef = ref<HTMLElement>();

/** 能完整展示的标签数量 */
const visibleCount = ref(props.categories.length);
/** 是否存在无法完整展示的标签（决定是否启用悬停提示） */
const isOverflow = ref(false);

/** 实际展示的标签 */
const visibleItems = computed(() =>
  props.categories.slice(0, visibleCount.value)
);

/** 被折叠的标签数量 */
const hiddenCount = computed(
  () => props.categories.length - visibleCount.value
);

/** 悬停提示内容：全部分类名以 / 连接 */
const fullText = computed(() =>
  props.categories.map(item => item.category_name).join(" / ")
);

/** 根据容器可用宽度计算能完整放下的标签数量 */
const updateVisibleCount = () => {
  const container = containerRef.value;
  const tags = measureRef.value?.children;
  const total = props.categories.length;
  if (!container || !tags || !total) return;

  const containerWidth = container.clientWidth;
  // 测量层最后一个元素是 +N 占位标签
  const plusWidth = (tags[total] as HTMLElement)?.offsetWidth ?? 0;

  let usedWidth = 0;
  let count = 0;
  for (let i = 0; i < total; i++) {
    const tagWidth = (tags[i] as HTMLElement).offsetWidth;
    // 非首个标签需额外占用一个间距
    const nextWidth = (count === 0 ? 0 : usedWidth + TAG_GAP) + tagWidth;
    // 后面还有标签时，需要为末尾的 +N 标签预留宽度
    const reserveWidth = i < total - 1 ? TAG_GAP + plusWidth : 0;
    if (nextWidth + reserveWidth <= containerWidth + WIDTH_TOLERANCE) {
      usedWidth = nextWidth;
      count = i + 1;
    } else {
      break;
    }
  }

  visibleCount.value = count;
  isOverflow.value = count < total;
};

/** 列宽变化时重新计算可展示数量 */
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  nextTick(updateVisibleCount);
  if (containerRef.value) {
    resizeObserver = new ResizeObserver(updateVisibleCount);
    resizeObserver.observe(containerRef.value);
  }
});

watch(
  () => props.categories,
  () => nextTick(updateVisibleCount),
  { deep: true }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>
