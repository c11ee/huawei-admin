<template>
  <!-- 变更快照气泡内容：并排展示变更前后数据，其余字段已在表格列中直接展示 -->
  <div class="grid grid-cols-2 gap-3">
    <div class="min-w-0">
      <p class="mb-1 text-sm font-medium text-(--el-text-color-primary)">
        变更前数据
      </p>
      <pre class="json-view">{{ formatJson(row.old_values) }}</pre>
    </div>
    <div class="min-w-0">
      <p class="mb-1 text-sm font-medium text-(--el-text-color-primary)">
        变更后数据
      </p>
      <pre class="json-view">{{ formatJson(row.new_values) }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { OperationLog } from "@/api/operationLog";
import { formatJson } from "./constants";

defineOptions({ name: "OperationLogDetail" });

defineProps<{
  /** 当前查看的日志行数据 */
  row: OperationLog;
}>();
</script>

<style scoped>
/* JSON 快照展示区：限制高度并支持滚动 */
.json-view {
  max-height: 300px;
  overflow: auto;
  margin: 0;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-all;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
}
</style>
