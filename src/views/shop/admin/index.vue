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
            placeholder="请输入登录账号 / 联系电话 / 店铺名称"
            clearable
            class="w-72!"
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
        <div class="card-header">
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

        <div class="flex items-center mb-4">
          <el-button
            v-perms="['shop_account.store']"
            type="primary"
            :icon="Plus"
            @click="handleCreate"
            >添加子账号</el-button
          >
          <el-button :icon="Refresh" :loading="loading" @click="fetchAccounts()"
            >刷新</el-button
          >
        </div>

        <div v-loading="loading" class="flex-1">
          <XVirtualTable
            ref="tableRef"
            row-key="id"
            :columns="columnsConfig"
            :data="accountList"
            :extra-grid-options="{
              treeConfig: { childrenField: 'children', expandAll: true }
            }"
            :pagination="listParams"
            @pagination-change="handlePaginationChange"
          >
            <!-- 店铺ID -->
            <template #shop_id-default="{ row }">
              {{ row.shop?.id || "-" }}
            </template>

            <!-- 店铺名称 -->
            <template #shop_name-default="{ row }">
              {{ row.shop?.shop_name || "-" }}
            </template>

            <!-- 账号类型 -->
            <template #account_type-default="{ row }">
              <el-tag :type="row.parent_id ? 'info' : 'success'" size="small">
                {{ row.parent_id ? "子账号" : "主账号" }}
              </el-tag>
            </template>

            <!-- 状态 -->
            <template #status-default="{ row }">
              <el-switch
                :model-value="row.status"
                :active-value="1"
                :inactive-value="0"
                inline-prompt
                active-text="启用"
                inactive-text="禁用"
                :loading="statusLoadingMap[row.id]"
                :disabled="!hasPerms('shop_account.updateStatus')"
                @change="handleStatusChange($event as ShopAccountStatus, row)"
              />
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
import { Plus, Refresh, Search } from "@element-plus/icons-vue";
import {
  createShopAccount,
  getShopAccounts,
  updateShopAccountStatus,
  type ShopAccount,
  type ShopAccountStatus
} from "@/api/shopAccount";
import XVirtualTable from "@/components/XVirtualTable/index.vue";
import { DEFAULT_PAGE_LIMIT } from "@/config/pagination";
import { addDialog, closeDialog } from "@/components/ReDialog";
import ShopAccountForm from "./ShopAccountForm.vue";
import { hasPerms } from "@/utils/auth.js";

defineOptions({
  name: "ShopAccount"
});

/** 分页签：name 与接口 status 一一对应, all 表示全部状态 */
const statusTabs = [
  { name: "all", label: "全部" },
  { name: "1", label: "正常" },
  { name: "0", label: "禁用" }
];

const loading = ref(false);
const accountList = ref<ShopAccount[]>([]);
const activeTab = ref("all");
const tableRef = ref();
const statusLoadingMap = ref<Record<number, boolean>>({});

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
    field: "shop_id",
    title: "店铺ID",
    minWidth: 80,
    slots: { default: "shop_id-default" }
  },
  {
    field: "shop_name",
    title: "店铺名称",
    minWidth: 160,
    align: "left",
    slots: { default: "shop_name-default" }
  },
  {
    field: "username",
    title: "登录账号",
    minWidth: 140,
    align: "left",
    treeNode: true
  },
  {
    field: "contact_phone",
    title: "联系电话",
    width: 130
  },
  {
    field: "account_type",
    title: "账号类型",
    width: 110,
    slots: { default: "account_type-default" }
  },
  {
    field: "status",
    title: "状态",
    width: 100,
    slots: { default: "status-default" }
  },
  {
    field: "last_login_at",
    title: "最后登录时间",
    width: 180
  },
  {
    field: "created_at",
    title: "创建时间",
    width: 180
  }
]);

/** 获取店铺账号列表 */
const fetchAccounts = async () => {
  loading.value = true;
  try {
    const res = await getShopAccounts({
      page: listParams.value.page,
      limit: listParams.value.limit,
      status:
        activeTab.value === "all"
          ? undefined
          : (Number(activeTab.value) as ShopAccountStatus),
      keyword: listParams.value.keyword.trim() || undefined
    });
    if (res.code === 200) {
      accountList.value = res.data ?? [];
      listParams.value.total = res.total ?? 0;
      listParams.value.page = res.page ?? listParams.value.page;
    }
  } catch (error) {
    console.error("获取店铺账号列表失败:", error);
  } finally {
    loading.value = false;
  }
};

/** 分页签切换 */
const handleTabChange = () => {
  listParams.value.page = 1;
  fetchAccounts();
};

/** 查询 */
const handleSearch = () => {
  listParams.value.page = 1;
  fetchAccounts();
};

/** 重置搜索 */
const handleReset = () => {
  listParams.value.keyword = "";
  listParams.value.page = 1;
  fetchAccounts();
};

/** 分页变化 */
const handlePaginationChange = (pagination: typeof listParams.value) => {
  listParams.value = { ...listParams.value, ...pagination };
  fetchAccounts();
};

/** 切换账号状态 */
const handleStatusChange = async (
  status: ShopAccountStatus,
  row: ShopAccount
) => {
  statusLoadingMap.value[row.id] = true;
  try {
    const res = await updateShopAccountStatus(String(row.id), status);
    if (res.code === 200) {
      ElMessage.success(res.msg || "操作成功");
      // 后端会连同子账号一并更新状态，这里同步刷新当前行及其子账号，避免列表显示与数据库不一致
      row.status = status;
      row.children?.forEach(child => {
        child.status = status;
      });
    } else {
      ElMessage.error(res.msg || "操作失败");
    }
  } catch (error) {
    console.error("更新店铺账号状态失败:", error);
  } finally {
    statusLoadingMap.value[row.id] = false;
  }
};

/** 打开添加子账号弹窗 */
const handleCreate = () => {
  addDialog({
    title: "添加子账号",
    width: "560px",
    alignCenter: true,
    closeOnClickModal: false,
    sureBtnLoading: true,
    contentRenderer: ({ options }) =>
      h(ShopAccountForm, {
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
        const res = await createShopAccount(data);
        if (res.code === 200) {
          closeDialog(options, index);
          ElMessage.success(res.msg || "添加成功");
          fetchAccounts();
        } else {
          ElMessage.error(res.msg || "添加失败");
        }
      } catch (error) {
        console.error("添加子账号失败:", error);
      } finally {
        closeLoading();
      }
    }
  });
};

onMounted(() => {
  fetchAccounts();
});
</script>
