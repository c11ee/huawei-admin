import { useElementSize } from "@vueuse/core";
import { computed, ref, type Ref } from "vue";
import { PAGE_SIZES } from "@/config/pagination";

export const usePagination = (
  paginationProps: Ref<{
    total: number;
    page: number;
    limit: number;
  }>,
  /** 是否存在左侧操作区，存在时需要预留宽度，避免分页按整行宽度误判 */
  hasPagerLeft: Ref<boolean> = ref(false)
) => {
  const wrapRef = ref<HTMLDivElement>(null);
  const { width } = useElementSize(wrapRef);

  const getLayoutByWidth = (width: number) => {
    if (width >= 560) {
      return "total, sizes, prev, pager, next";
    } else if (width >= 440) {
      return "total, prev, pager, next";
    } else if (width >= 330) {
      return "prev, pager, next";
    } else if (width >= 240) {
      return "pager";
    } else {
      return "prev, next";
    }
  };

  const getPagerCountByWidth = (width: number) => {
    if (width >= 560) {
      return 7;
    } else {
      // 最小为 5
      return 5;
    }
  };

  const paginationBind = computed(() => {
    // 左侧操作区至少预留 140px，避免分页与批量按钮互相挤压
    const w = Math.max(0, width.value - (hasPagerLeft.value ? 140 : 0));
    const size: "default" | "small" = w >= 560 ? "default" : "small";

    return {
      total: paginationProps.value.total,
      currentPage: paginationProps.value.page,
      pageSize: paginationProps.value.limit,
      size,
      background: true,
      pageSizes: PAGE_SIZES,
      layout: getLayoutByWidth(w),
      pagerCount: getPagerCountByWidth(w)
    };
  });

  return {
    wrapRef,
    paginationBind
  };
};
