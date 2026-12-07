<template>
  <el-form
    ref="formRef"
    :model="formData"
    :rules="rules"
    label-width="90px"
    label-position="right"
  >
    <el-form-item label="申请单号">
      {{ apply.apply_no || "-" }}
    </el-form-item>

    <el-form-item label="店铺名称">
      {{ apply.shop_name || "-" }}
    </el-form-item>

    <el-form-item label="审核结果" prop="status">
      <el-radio-group v-model="formData.status">
        <el-radio :value="1">审核通过</el-radio>
        <el-radio :value="2">审核驳回</el-radio>
      </el-radio-group>
    </el-form-item>

    <el-form-item label="审核备注" prop="audit_remark">
      <el-input
        v-model="formData.audit_remark"
        type="textarea"
        :rows="4"
        maxlength="255"
        show-word-limit
        :placeholder="
          formData.status === 2 ? '驳回时请填写审核备注' : '选填，审核通过时可留空'
        "
      />
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import type {
  ShopApply,
  ShopAuditStatus,
  ShopApplyStatus
} from "@/api/shopApply";

interface Props {
  /** 待审核的申请（仅需单号与店铺名用于展示） */
  apply: Pick<ShopApply, "id" | "apply_no" | "shop_name">;
  /** 默认审核结果：1=通过 2=驳回 */
  defaultStatus?: ShopAuditStatus;
}

const props = withDefaults(defineProps<Props>(), {
  defaultStatus: 1
});

const formRef = ref<FormInstance>();

const formData = reactive({
  status: props.defaultStatus as Exclude<ShopApplyStatus, 0 | 3>,
  audit_remark: ""
});

const rules: FormRules = {
  status: [{ required: true, message: "请选择审核结果", trigger: "change" }],
  audit_remark: [
    {
      // 仅驳回时必须填写审核备注，审核通过可留空
      validator: (_rule, value, callback) => {
        if (formData.status === 2 && !String(value ?? "").trim()) {
          callback(new Error("驳回时请填写审核备注"));
          return;
        }
        callback();
      },
      trigger: ["blur", "change"]
    },
    { max: 255, message: "审核备注不能超过255个字符", trigger: "blur" }
  ]
};

/** 获取表单数据（供 dialog beforeSure 回调调用） */
const getFormData = async () => {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return null;
  return {
    status: formData.status,
    audit_remark: formData.audit_remark.trim()
  };
};

defineExpose({ getFormData });
</script>
