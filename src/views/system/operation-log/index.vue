<template>
  <div class="h-full w-full flex flex-col gap-y-3">
    <el-card shadow="never" class="shrink-0">
      <!-- 查询表单：flex 流式布局，不使用 label，通过 placeholder 说明字段含义 -->
      <el-form
        :model="listParams"
        class="flex flex-wrap items-center gap-x-3 gap-y-2"
        @submit.prevent
      >
        <!-- 关键字：匹配操作人名称 / 操作对象名称 / 操作描述 -->
        <el-form-item class="mb-0!">
          <el-input
            v-model="listParams.keyword"
            placeholder="操作人 / 操作对象 / 描述"
            clearable
            class="w-64!"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
        </el-form-item>
        <!-- 操作模块 -->
        <el-form-item class="mb-0!">
          <el-select
            v-model="listParams.module"
            placeholder="操作模块"
            clearable
            class="w-32!"
          >
            <el-option
              v-for="item in MODULE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <!-- 操作动作 -->
        <el-form-item class="mb-0!">
          <el-select
            v-model="listParams.action"
            placeholder="操作动作"
            clearable
            class="w-32!"
          >
            <el-option
              v-for="item in ACTION_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <!-- 执行结果：0=失败 1=成功 -->
        <el-form-item class="mb-0!">
          <el-select
            v-model="listParams.status"
            placeholder="执行结果"
            clearable
            class="w-32!"
          >
            <el-option
              v-for="item in STATUS_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <!-- 操作时间范围 -->
        <el-form-item class="mb-0!">
          <el-date-picker
            v-model="dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            value-format="YYYY-MM-DD HH:mm:ss"
            class="w-72!"
            clearable
          />
        </el-form-item>
        <!-- 查询 / 重置按钮：ml-auto 顶到最右侧，不额外占整行 -->
        <el-form-item class="mb-0! ml-auto">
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
          <span class="text-lg font-bold">操作日志</span>
          <div class="flex items-center">
            <el-button :icon="Refresh" :loading="loading" @click="fetchLogs()"
              >刷新</el-button
            >
          </div>
        </div>
      </template>

      <div v-loading="loading" class="h-full min-h-0 overflow-hidden">
        <XVirtualTable
          ref="tableRef"
          row-key="id"
          :columns="COLUMNS_CONFIG"
          :data="logList"
          :pagination="listParams"
          @pagination-change="handlePaginationChange"
        >
          <!-- 模块列：英文标识转中文文案 -->
          <template #module-default="{ row }">
            {{ MODULE_MAP[row.module] ?? (row.module || "-") }}
          </template>

          <!-- 动作列：英文标识转中文文案 -->
          <template #action-default="{ row }">
            {{ ACTION_MAP[row.action] ?? (row.action || "-") }}
          </template>

          <!-- 执行结果列 -->
          <template #status-default="{ row }">
            <el-tag :type="STATUS_MAP[row.status].type" size="small">
              {{ STATUS_MAP[row.status].label }}
            </el-tag>
          </template>

          <!-- 耗时列 -->
          <template #duration_ms-default="{ row }">
            {{ row.duration_ms ?? 0 }} ms
          </template>

          <!-- 操作时间列 -->
          <template #created_at-default="{ row }">
            {{ row.created_at }}
          </template>

          <!-- 失败原因列：仅失败时标红展示，空值显示占位符 -->
          <template #error_msg-default="{ row }">
            <span v-if="row.error_msg" class="text-(--el-color-danger)">
              {{ row.error_msg }}
            </span>
            <span v-else class="text-(--el-text-color-placeholder)">-</span>
          </template>

          <!-- 变更数据列：点击气泡原地查看变更前后快照，无需离开列表 -->
          <template #change-default="{ row }">
            <el-popover
              v-if="hasSnapshot(row)"
              placement="left"
              :width="680"
              trigger="click"
              popper-class="operation-log-snapshot-popper"
            >
              <template #reference>
                <el-button link type="primary">查看变更</el-button>
              </template>
              <OperationLogDetail :row="row" />
            </el-popover>
            <span v-else class="text-(--el-text-color-placeholder)">-</span>
          </template>
        </XVirtualTable>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { Refresh, Search } from "@element-plus/icons-vue";
import {
  getOperationLogs,
  type OperationLog,
  type OperationLogStatus
} from "@/api/operationLog";
import XVirtualTable from "@/components/XVirtualTable/index.vue";
import { DEFAULT_PAGE_LIMIT } from "@/config/pagination";
// 变更快照通过行内气泡展示，不弹全屏对话框
import OperationLogDetail from "./OperationLogDetail.vue";
import { ACTION_MAP, MODULE_MAP, STATUS_MAP, formatJson } from "./constants";

defineOptions({ name: "SystemOperationLog" });

// --- 静态常量配置 ---
/** 模块下拉选项（由文案映射生成） */
const MODULE_OPTIONS = Object.entries(MODULE_MAP).map(([value, label]) => ({
  label,
  value
}));

/** 动作下拉选项（新增统一用后端实际记录的 create） */
const ACTION_OPTIONS = [
  { label: "新增", value: "create" },
  { label: "更新", value: "update" },
  { label: "删除", value: "destroy" },
  { label: "更新状态", value: "updateStatus" },
  { label: "审核", value: "audit" },
  { label: "恢复", value: "restore" }
];

/** 执行结果下拉选项 */
const STATUS_OPTIONS: Array<{ label: string; value: OperationLogStatus }> = [
  { label: "成功", value: 1 },
  { label: "失败", value: 0 }
];

/** 判断日志是否存在变更前后快照（空值 / 空对象 / 空数组视为无） */
const hasSnapshot = (row: OperationLog) =>
  formatJson(row.old_values) !== "无" || formatJson(row.new_values) !== "无";

/** 表格列配置：按排查问题的优先级排序，关键信息直接平铺展示，次要信息靠后 */
const COLUMNS_CONFIG: Column[] = [
  // 核心信息在前：什么时间、谁、对什么、做了什么、结果如何、失败原因、改了什么
  {
    field: "created_at",
    title: "操作时间",
    width: 170,
    slots: { default: "created_at-default" }
  },
  {
    field: "status",
    title: "结果",
    width: 80,
    slots: { default: "status-default" }
  },
  { field: "operator_name", title: "操作人", width: 110 },
  {
    field: "module",
    title: "模块",
    width: 100,
    slots: { default: "module-default" }
  },
  {
    field: "action",
    title: "动作",
    width: 90,
    slots: { default: "action-default" }
  },
  { field: "target_name", title: "操作对象", minWidth: 140 },
  { field: "description", title: "描述", minWidth: 200 },
  {
    field: "error_msg",
    title: "失败原因",
    minWidth: 200,
    slots: { default: "error_msg-default" }
  },
  {
    field: "change",
    title: "变更数据",
    width: 100,
    slots: { default: "change-default" },
    params: { noSetColumn: true }
  },
  // 辅助信息靠后：耗时、请求信息、IP、链路、UA、ID
  {
    field: "duration_ms",
    title: "耗时",
    width: 90,
    slots: { default: "duration_ms-default" }
  },
  { field: "request_method", title: "请求方式", width: 90 },
  { field: "request_url", title: "请求地址", minWidth: 220 },
  { field: "ip", title: "IP", width: 130 },
  { field: "trace_id", title: "链路ID", minWidth: 200 },
  { field: "user_agent", title: "浏览器UA", minWidth: 200 },
  { field: "id", title: "ID", width: 70 }
];

// --- 响应式状态 ---
const loading = ref(false);
const logList = ref<OperationLog[]>([]);
const tableRef = ref();
/** 时间范围筛选（与列表参数分开存放，便于清空） */
const dateRange = ref<string[]>([]);

/** 分页与筛选参数 */
const listParams = ref({
  page: 1,
  limit: DEFAULT_PAGE_LIMIT,
  total: 0,
  keyword: "",
  module: "",
  action: "",
  /** 空字符串表示不筛选，0/1 对应失败/成功 */
  status: "" as "" | OperationLogStatus
});

// --- 核心业务逻辑 ---

/** 获取操作日志列表 */
const fetchLogs = async () => {
  loading.value = true;
  try {
    const { keyword, module, action, status } = listParams.value;
    const res = await getOperationLogs({
      page: listParams.value.page,
      limit: listParams.value.limit,
      keyword: keyword.trim() || undefined,
      module: module || undefined,
      action: action || undefined,
      status: status === "" ? undefined : status,
      // 仅当选中的时间范围恰好包含开始、结束两个时间时传参
      created_at:
        dateRange.value?.length === 2
          ? [dateRange.value[0], dateRange.value[1]]
          : undefined
    });
    if (res.code === 200) {
      logList.value = res.data ?? [];
      listParams.value.total = res.total ?? 0;
      listParams.value.page = res.page ?? listParams.value.page;
    }
  } catch (error) {
    console.error("获取操作日志列表失败:", error);
  } finally {
    loading.value = false;
  }
};

/** 查询：回到第一页 */
const handleSearch = () => {
  listParams.value.page = 1;
  fetchLogs();
};

/** 重置筛选条件 */
const handleReset = () => {
  listParams.value.keyword = "";
  listParams.value.module = "";
  listParams.value.action = "";
  listParams.value.status = "";
  dateRange.value = [];
  listParams.value.page = 1;
  fetchLogs();
};

/** 分页变化 */
const handlePaginationChange = (pagination: typeof listParams.value) => {
  listParams.value = { ...listParams.value, ...pagination };
  fetchLogs();
};

// --- 生命周期 ---
onMounted(() => {
  fetchLogs();
});
</script>
