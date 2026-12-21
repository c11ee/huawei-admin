<template>
  <div ref="containerRef" class="btn-container" :style="{ gap: `${gap}px` }">
    <!-- 可见按钮 -->
    <v-node-renderer
      v-for="(vnode, i) in renderNodes(visibleIndexes)"
      :key="i"
      :vnode="vnode"
    />

    <!-- 超出宽度后折叠为省略号 -->
    <el-popover
      v-if="hiddenIndexes.length > 0"
      :width="150"
      trigger="click"
      placement="bottom"
    >
      <template #reference>
        <el-button text class="ellipsis-btn" aria-label="more">⋯</el-button>
      </template>

      <div class="popover-btns">
        <v-node-renderer
          v-for="(vnode, i) in renderNodes(hiddenIndexes)"
          :key="i"
          :vnode="vnode"
        />
      </div>
    </el-popover>

    <!-- 用来测量真实宽度的隐藏区 -->
    <div ref="measureRef" class="measure-box">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  Comment,
  Fragment,
  Text,
  defineComponent,
  nextTick,
  onMounted,
  onUpdated,
  ref,
  useSlots,
  type PropType,
  type VNode
} from "vue";
import { useResizeObserver } from "@vueuse/core";

defineOptions({
  name: "BtnContainer"
});

/** 渲染传入的 VNode，保留组件上下文 */
const VNodeRenderer = defineComponent({
  name: "VNodeRenderer",
  props: {
    vnode: {
      type: Object as PropType<VNode>,
      required: true
    }
  },
  setup(props) {
    return () => props.vnode;
  }
});

const props = withDefaults(
  defineProps<{
    /** 按钮间距 */
    gap?: number;
  }>(),
  {
    gap: 8
  }
);

const slots = useSlots();
const containerRef = ref<HTMLElement>();
const measureRef = ref<HTMLElement>();

/** 可见/隐藏按钮在插槽节点中的下标 */
const visibleIndexes = ref<number[]>([]);
const hiddenIndexes = ref<number[]>([]);

/** 渲染时重新执行插槽取节点，保证父级状态变化后按钮 props 同步更新 */
const renderNodes = (indexes: number[]) => {
  const nodes = flattenVNodes(slots.default?.() || []);
  return indexes.map(i => nodes[i]).filter(Boolean);
};

/**
 * 展开默认插槽为一维按钮列表：
 * Fragment 递归展开，注释/文本节点（v-if 占位等）剔除
 */
const flattenVNodes = (nodes: any[]): any[] =>
  nodes.flatMap(node => {
    if (!node) return [];
    if (node.type === Fragment) {
      return flattenVNodes(Array.isArray(node.children) ? node.children : []);
    }
    if (node.type === Comment || node.type === Text) return [];
    return [node];
  });

const isSameIndexes = (a: number[], b: number[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

function calc() {
  if (!containerRef.value || !measureRef.value) return;

  const containerWidth = containerRef.value.clientWidth;
  const children = Array.from(measureRef.value.children) as HTMLElement[];
  const vnodes = flattenVNodes(slots.default?.() || []);

  // 测量区元素数量与 vnode 不一致时不计算，避免下标错位
  if (children.length !== vnodes.length) return;

  const ellipsisWidth = 32 + props.gap; // 省略号按钮宽度 + 间距

  // 第一趟：计算全部按钮总宽度，判断是否需要省略号
  let totalWidth = 0;
  children.forEach((el, i) => {
    const gap = i > 0 ? props.gap : 0;
    totalWidth += gap + el.offsetWidth;
  });

  // 全部放得下，不需要省略号
  if (totalWidth <= containerWidth) {
    const allIndexes = vnodes.map((_, i) => i);
    if (
      !isSameIndexes(visibleIndexes.value, allIndexes) ||
      hiddenIndexes.value.length > 0
    ) {
      visibleIndexes.value = allIndexes;
      hiddenIndexes.value = [];
    }
    return;
  }

  // 第二趟：需要省略号，从第一个按钮起就预留省略号空间
  let usedWidth = 0;
  const visible: number[] = [];
  const hidden: number[] = [];

  children.forEach((el, i) => {
    const w = el.offsetWidth;
    const gap = i > 0 ? props.gap : 0;

    if (usedWidth + gap + w + ellipsisWidth <= containerWidth) {
      usedWidth += gap + w;
      visible.push(i);
    } else {
      hidden.push(i);
    }
  });

  if (
    !isSameIndexes(visibleIndexes.value, visible) ||
    !isSameIndexes(hiddenIndexes.value, hidden)
  ) {
    visibleIndexes.value = visible;
    hiddenIndexes.value = hidden;
  }
}

onMounted(async () => {
  await nextTick();
  calc();
});

// 插槽内容变化（如 tab 切换导致按钮增删）后重新计算
onUpdated(() => {
  nextTick(calc);
});

useResizeObserver(containerRef, calc);
</script>

<style scoped>
.btn-container {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  overflow: hidden;
}

.btn-container :deep(.el-button + .el-button) {
  margin-left: 0;
}

/* 用来测量宽度的，不显示 */
.measure-box {
  position: absolute;
  visibility: hidden;
  height: 0;
  overflow: hidden;
  white-space: nowrap;
}

.popover-btns {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.popover-btns :deep(> *) {
  margin-left: 0 !important;
}

.popover-btns :deep(.el-button + .el-button) {
  margin-left: 0;
}

.ellipsis-btn {
  padding: 0 6px;
  font-size: 20px;
  line-height: 1;
  height: 24px;
}
</style>
