import { h, reactive } from "vue";
import { ElForm, ElFormItem, ElInput, ElMessage } from "element-plus";
import { addDialog } from "@/components/ReDialog";
import { updateFolder } from "@/api/attachment";

/**
 * 「重命名文件夹」弹窗
 * @param onSuccess 修改成功后的回调
 */
export const useRenameFolderDialog = ({
  onSuccess
}: {
  onSuccess: () => void;
}) => {
  /** 打开「重命名文件夹」弹窗 */
  const handleRenameFolder = (folder: {
    id: number;
    name: string;
    parent_id?: number;
    sort?: number;
  }) => {
    // 保留原上级文件夹与排序值，仅提交新名称，避免覆盖原有父子关系
    const formData = reactive({
      name: folder.name || "",
      parent_id: folder.parent_id ?? 0,
      sort: folder.sort ?? 0
    });

    addDialog({
      title: "重命名文件夹",
      width: "560px",
      class: "tw",
      alignCenter: true,
      sureBtnLoading: true,
      contentRenderer: () =>
        h(ElForm, { model: formData, labelPosition: "top" }, () => [
          h(
            ElFormItem,
            { prop: "name", label: "文件夹名称", class: "mb-0" },
            () =>
              h(ElInput, {
                modelValue: formData.name,
                "onUpdate:modelValue": (val: string) => {
                  formData.name = val;
                },
                onKeyup: (e: KeyboardEvent) => {
                  if (e.key === "Enter") {
                    const dialog = (e.target as HTMLElement).closest(
                      ".el-dialog"
                    );
                    const btn = dialog?.querySelector(
                      ".el-dialog__footer .el-button--primary"
                    ) as HTMLElement | null;
                    btn?.click();
                  }
                },
                placeholder: "请输入文件夹名称",
                size: "large",
                maxlength: 20,
                showWordLimit: true,
                style:
                  "--el-fill-color-blank: transparent;--el-color-info: #848a97;"
              })
          )
        ]),
      beforeSure(done, { closeLoading }) {
        const name = formData.name.trim();
        if (!name) {
          ElMessage.error("请输入文件夹名称");
          closeLoading();
          return false;
        }
        // 名称未变化时无需请求接口
        if (name === folder.name) {
          closeLoading();
          done();
          return;
        }
        updateFolder(folder.id, { ...formData, name })
          .then(res => {
            ElMessage.success(res.msg);
            closeLoading();
            onSuccess();
            done();
          })
          .catch(() => {
            closeLoading();
          });
      }
    });
  };

  return { handleRenameFolder };
};
