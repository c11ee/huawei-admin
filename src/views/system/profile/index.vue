<template>
  <div class="h-full w-full flex flex-col gap-y-3">
    <el-card shadow="never">
      <div class="card-header flex items-center justify-between">
        <span class="text-lg font-bold">个人信息</span>
      </div>
    </el-card>

    <el-card v-loading="loading" shadow="never" class="flex-1 min-h-0">
      <!-- 没有 user.update 权限时仅可查看，不能编辑 -->
      <el-alert
        v-if="!canEdit"
        title="当前账号没有编辑权限，仅可查看个人信息"
        type="info"
        :closable="false"
        show-icon
        class="!mb-4 max-w-[480px]"
      />

      <el-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-width="80px"
        label-position="right"
        class="max-w-[480px]"
        :disabled="!canEdit"
      >
        <el-form-item label="头像" prop="avatar">
          <!-- XAttachmentPicker 不支持 disabled，无权限时用样式禁用点击 -->
          <div :class="{ 'pointer-events-none opacity-60': !canEdit }">
            <XAttachmentPicker v-model="formData.avatar" />
          </div>
        </el-form-item>

        <el-form-item label="昵称" prop="nickname">
          <el-input
            v-model="formData.nickname"
            placeholder="请输入昵称"
            maxlength="50"
          />
        </el-form-item>

        <el-form-item label="用户名">
          <el-input v-model="formData.username" disabled />
        </el-form-item>

        <el-form-item label="手机号" prop="phone">
          <el-input
            v-model="formData.phone"
            placeholder="请输入手机号"
            maxlength="11"
          />
        </el-form-item>

        <el-form-item label="新密码" prop="password">
          <el-input
            v-model="formData.password"
            type="password"
            placeholder="不修改请留空"
            maxlength="128"
            show-password
          />
        </el-form-item>

        <el-form-item v-if="canEdit">
          <el-button type="primary" :loading="saving" @click="handleSave"
            >保存</el-button
          >
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from "vue";
import { ElMessage } from "element-plus";
import type { FormInstance, FormRules } from "element-plus";
import { getUserInfo, updateUser } from "@/api/user";
import { useUserStoreHook } from "@/store/modules/user";
import { hasPerms } from "@/utils/auth.js";
import XAttachmentPicker from "@/components/XAttachmentPicker/index.vue";

defineOptions({ name: "SystemProfile" });

const userStore = useUserStoreHook();
const formRef = ref<FormInstance>();
const loading = ref(false);
const saving = ref(false);

// 是否可编辑：沿用用户编辑接口的 user.update 权限判断
const canEdit = computed(() => hasPerms("user.update"));

/** 编辑接口必传但个人信息页不修改的字段（当前用户 id / 状态 / 角色） */
const extraData = reactive({
  id: 0,
  status: 1 as 0 | 1,
  role_ids: ""
});

const formData = reactive({
  nickname: "",
  username: "",
  avatar: "",
  phone: "",
  password: ""
});

/** 新密码留空表示不修改，填写时必须 5-128 位 */
const validatePassword = (
  _rule: any,
  value: string,
  callback: (error?: Error) => void
) => {
  if (value && (value.length < 5 || value.length > 128)) {
    return callback(new Error("密码长度为5-128位"));
  }
  callback();
};

const rules: FormRules = {
  nickname: [{ required: true, message: "请输入昵称", trigger: "blur" }],
  phone: [
    {
      pattern: /^1[3-9]\d{9}$/,
      message: "请输入正确的手机号",
      trigger: "blur"
    }
  ],
  password: [{ validator: validatePassword, trigger: "blur" }]
};

/** 获取当前登录账号信息（复用 user/info 接口） */
const fetchProfile = async () => {
  loading.value = true;
  try {
    const res = await getUserInfo();
    if (res.code === 200) {
      extraData.id = res.data.id;
      extraData.status = res.data.status ?? 1;
      extraData.role_ids = res.data.role_ids ?? "";
      formData.nickname = res.data.nickname ?? "";
      formData.username = res.data.username ?? "";
      formData.avatar = res.data.avatar ?? "";
      formData.phone = res.data.phone ?? "";
    }
  } catch (error) {
    console.error("获取个人信息失败:", error);
  } finally {
    loading.value = false;
  }
};

/** 保存个人信息（复用用户编辑接口） */
const handleSave = async () => {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  const payload: Record<string, any> = {
    nickname: formData.nickname.trim(),
    username: formData.username,
    phone: formData.phone.trim(),
    avatar: formData.avatar,
    status: extraData.status,
    role_ids: extraData.role_ids
  };
  // 未填写新密码时不提交该字段，后端保持原密码不变
  if (formData.password) {
    payload.password = formData.password;
  }

  saving.value = true;
  try {
    const res = await updateUser(extraData.id, payload);
    if (res.code === 200) {
      ElMessage.success(res.msg || "保存成功");
      formData.password = "";
      // 同步刷新登录者缓存信息（昵称、头像等）
      await userStore.getUserInfo().catch(() => {});
    } else {
      ElMessage.error(res.msg || "保存失败");
    }
  } catch (error) {
    console.error("保存个人信息失败:", error);
  } finally {
    saving.value = false;
  }
};

onMounted(() => {
  fetchProfile();
});
</script>
