import { ref, type Ref } from "vue";
import type { VxeGridInstance } from "vxe-table";

export function useSelection(gridRef: Ref<VxeGridInstance | null>, emit: any) {
  const selectedRows = ref<any[]>([]);
  const selectedCount = ref(0);

  // 统一更新选中的数据状态（合并当前页选中 + 其它分页保留的选中）
  const handleCheckboxChange = () => {
    const $grid = gridRef.value;
    if ($grid) {
      // 当前页选中的行
      const currentRecords = $grid.getCheckboxRecords(true) || [];
      // 其它分页保留的选中行（checkboxConfig.reserve 开启后跨页记忆）
      const reserveRecords = $grid.getCheckboxReserveRecords() || [];
      const records = [...reserveRecords, ...currentRecords];
      selectedRows.value = records;
      selectedCount.value = records.length;
      emit("update:selectedRows", records);
    }
  };

  // 外部控制反转：设置指定行勾选状态
  const setCheckboxRow = (rows: any[], checked: boolean) => {
    gridRef.value?.setCheckboxRow(rows, checked);
    handleCheckboxChange();
  };

  // 外部控制反转：清除所有页面的勾选状态
  const clearCheckboxRow = () => {
    const $grid = gridRef.value;
    if (!$grid) return;
    // clearCheckboxRow 清空当前页勾选和全部选中映射，clearCheckboxReserve 清空其它分页的保留记录
    $grid.clearCheckboxRow();
    $grid.clearCheckboxReserve();
    handleCheckboxChange();
  };

  return {
    selectedRows,
    selectedCount,
    handleCheckboxChange,
    setCheckboxRow,
    clearCheckboxRow
  };
}
