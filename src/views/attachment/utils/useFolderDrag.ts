import { ElMessage } from "element-plus";
import { updateFolder } from "@/api/attachment";

/**
 * 左侧目录树拖拽：仅支持把文件夹拖入其它文件夹，变更其 parent_id
 * @param fetchFolderList 拖拽完成后强制刷新文件夹树
 */
export const useFolderDrag = ({
  fetchFolderList
}: {
  fetchFolderList: (force?: boolean) => void;
}) => {
  /** 判断放置目标是否为拖拽节点自身或其后代，避免形成循环引用 */
  const isSelfOrDescendant = (draggingNode: any, dropNode: any) => {
    let node = dropNode;
    while (node) {
      if (node === draggingNode) return true;
      node = node.parent;
    }
    return false;
  };

  /** 允许拖拽：「全部」(0) /「回收站」(-1) 为虚拟根节点，不参与拖拽 */
  const allowDrag = (node: any) => ![0, -1].includes(node.data.id);

  /** 允许放置：仅允许拖入文件夹内部(inner)，且「回收站」不可作为目标 */
  const allowDrop = (draggingNode: any, dropNode: any, type: string) => {
    if (type !== "inner") return false;
    if (dropNode.data.id === -1) return false;
    return !isSelfOrDescendant(draggingNode, dropNode);
  };

  /** 拖拽结束：提交新的 parent_id（拖入「全部」下即 parent_id = 0） */
  const handleFolderDrop = async (draggingNode: any, dropNode: any) => {
    const folder = draggingNode.data;
    const parentId = dropNode.data.id === 0 ? 0 : dropNode.data.id;

    if (parentId !== folder.parent_id) {
      try {
        await updateFolder(folder.id, {
          name: folder.name,
          parent_id: parentId,
          sort: folder.sort ?? 0
        });
        ElMessage.success("移动成功");
      } catch {
        // 接口失败时由下方强制刷新恢复原始树结构
      }
    }

    // 无论是否变更均刷新，保证树结构（顺序、当前高亮）与后端一致
    fetchFolderList(true);
  };

  return {
    allowDrag,
    allowDrop,
    handleFolderDrop
  };
};
