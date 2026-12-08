<template>
  <el-form
    ref="formRef"
    :model="formData"
    :rules="rules"
    label-width="90px"
    label-position="right"
  >
    <el-form-item label="主账号" prop="parent_id">
      <el-select
        v-model="formData.parent_id"
        placeholder="请选择所属主账号"
        filterable
        class="w-full!"
        :loading="parentLoading"
      >
        <el-option
          v-for="account in parentOptions"
          :key="account.id"
          :label="`${account.shop?.shop_name || '未关联店铺'}（${account.username}）`"
          :value="account.id"
        />
      </el-select>
    </el-form-item>

    <el-form-item label="登录账号" prop="username">
      <el-input
        v-model="formData.username"
        placeholder="请输入登录账号"
        maxlength="64"
      />
    </el-form-item>

    <el-form-item label="登录密码" prop="password">
      <el-input
        v-model="formData.password"
        type="password"
        placeholder="请输入登录密码（8-20 位）"
        maxlength="20"
        show-password
      />
    </el-form-item>

    <el-form-item label="联系电话" prop="contact_phone">
      <el-input
        v-model="formData.contact_phone"
        placeholder="请输入联系电话"
        maxlength="11"
      />
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { getShopAccounts, type ShopAccount } from "@/api/shopAccount";

const formRef = ref<FormInstance>();
const parentLoading = ref(false);
const parentOptions = ref<ShopAccount[]>([]);

const formData = reactive({
  parent_id: undefined as number | undefined,
  username: "",
  password: "",
  contact_phone: ""
});

const rules: FormRules = {
  parent_id: [
    { required: true, message: "请选择所属主账号", trigger: "change" }
  ],
  username: [{ required: true, message: "请输入登录账号", trigger: "blur" }],
  password: [
    { required: true, message: "请输入登录密码", trigger: "blur" },
    { min: 8, max: 20, message: "密码长度为 8-20 位", trigger: "blur" }
  ],
  contact_phone: [
    { required: true, message: "请输入联系电话", trigger: "blur" },
    {
      pattern: /^1[3-9]\d{9}$/,
      message: "请输入正确的手机号",
      trigger: "blur"
    }
  ]
};

/** 加载可选主账号（parent_id 为 null 的账号） */
const fetchParentOptions = async () => {
  parentLoading.value = true;
  try {
    const res = await getShopAccounts({ page: 1, limit: 1000 });
    if (res.code === 200) {
      parentOptions.value = (res.data ?? []).filter(
        account => account.parent_id === null
      );
    }
  } catch (error) {
    console.error("获取主账号列表失败:", error);
  } finally {
    parentLoading.value = false;
  }
};

/** 获取表单数据（供 dialog beforeSure 回调调用） */
const getFormData = async () => {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return null;

  return { ...formData };
};

onMounted(() => {
  fetchParentOptions();
});

defineExpose({ getFormData });
</script>
