import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import { getBrands, type Brand } from "@/api/brand";
import { getCategories, type Category } from "@/api/category";
import { getSpecTemplates, type SpecTemplate } from "@/api/specTemplate";
import {
  createProduct,
  getProductDetail,
  updateProduct,
  type ProductAuditStatus,
  type ProductDetail,
  type ProductSavePayload,
  type ProductSku,
  type ProductStatus
} from "@/api/product";
import {
  createSpecItem,
  createSpecValue,
  isServerId,
  nextUid,
  useSpecSku
} from "./useSpecSku";

/** 提交用的记录ID：已落库为后端ID，未落库的转成带前缀的临时ID，供后端关联同一次请求中新建的记录 */
const toPayloadId = (id: number, prefix: string) =>
  isServerId(id) ? id : `${prefix}_${id}`;

/**
 * 商品表单的页面级逻辑：选项加载、详情回填、校验组装、提交与未保存拦截
 */
export function useProductForm() {
  const route = useRoute();
  const router = useRouter();

  const formRef = ref<FormInstance>();
  const loading = ref(false);
  const saving = ref(false);
  /** 当前激活的分页 */
  const activeTab = ref("basic");

  /** 表单字段所属分页，校验失败时用于自动切换 */
  const fieldTabMap: Record<string, string> = {
    product_name: "basic",
    brand_id: "basic",
    category_ids: "basic",
    slider_images: "basic"
  };

  const brandList = ref<Brand[]>([]);
  const categoryTree = ref<Category[]>([]);
  const templateList = ref<SpecTemplate[]>([]);

  /** 路由上的商品ID，存在则为编辑模式 */
  const productId = computed(() => {
    const id = Number(route.query.id);
    return Number.isFinite(id) && id > 0 ? id : undefined;
  });
  const isEdit = computed(() => productId.value !== undefined);

  const formData = reactive({
    product_name: "",
    product_short_name: "",
    product_description: "",
    brand_id: undefined as number | undefined,
    spec_template_id: null as number | null,
    category_ids: [] as number[],
    slider_images: [] as string[],
    video_url: "",
    video_cover_url: "",
    // 新增时默认下架（2），不可在表单中修改；编辑时由详情接口回填
    status: 2 as ProductStatus,
    sort: 0,
    detail_html: "",
    mobile_detail_html: ""
  });

  const {
    specList,
    skus,
    defaultSkuId,
    valueMetaMap,
    specTextOf,
    autoSkuName,
    refreshAutoSkus,
    resetSkuNames,
    regenerate
  } = useSpecSku({
    getProductName: () => formData.product_name
  });

  /** SPU 主键ID：编辑时由详情接口回填，新增时为空（新增不提交该字段） */
  const spuId = ref<number>();

  /** 审核状态：编辑时由详情接口回填，0=待审核 */
  const auditStatus = ref<ProductAuditStatus>();
  /** 状态开关是否禁用：新增时不可修改，编辑时待审核（audit_status=0）也不可修改 */
  const statusDisabled = computed(
    () => !isEdit.value || auditStatus.value === 0
  );

  const rules: FormRules = {
    product_name: [
      { required: true, message: "请输入商品名称", trigger: "blur" },
      { max: 100, message: "商品名称不能超过100个字符", trigger: "blur" }
    ],
    brand_id: [{ required: true, message: "请选择品牌", trigger: "change" }],
    category_ids: [
      {
        required: true,
        type: "array",
        min: 1,
        message: "请选择商品分类",
        trigger: "change"
      }
    ],
    slider_images: [
      {
        required: true,
        type: "array",
        min: 1,
        message: "请至少上传一张轮播图",
        trigger: "change"
      }
    ]
  };

  /** 分类树的字段映射 */
  const categoryProps = {
    label: "category_name",
    children: "children"
  };

  /** 选择规格模板后填充规格项 */
  const handleTemplateChange = (id: number) => {
    const template = templateList.value.find(item => item.id === id);
    if (!template?.spec_json?.length) return;

    specList.value = template.spec_json.map(item => ({
      id: nextUid(),
      name: item.name,
      is_image_required: 0,
      values: (item.values || []).length
        ? item.values.map(value => createSpecValue(value.value))
        : [createSpecValue()]
    }));
    regenerate();
  };

  /** 商品名称变更时同步自动生成的 SKU 名称 */
  watch(
    () => formData.product_name,
    () => refreshAutoSkus()
  );

  /** 校验并组装提交给后端的商品数据 */
  const getFormData = async (): Promise<ProductSavePayload | null> => {
    /** 规格 / SKU 的校验提示：切回基本信息分页并提示 */
    const warnBasic = (message: string): null => {
      activeTab.value = "basic";
      ElMessage.warning(message);
      return null;
    };

    let valid = true;
    let firstInvalidProp = "";
    await formRef.value?.validate((isValid, invalidFields) => {
      valid = isValid;
      if (isValid || !invalidFields) return;
      firstInvalidProp = Object.keys(invalidFields)[0] || "";
      // 校验失败时切到第一个出错字段所在的分页
      const tab = fieldTabMap[firstInvalidProp];
      if (tab) activeTab.value = tab;
    });
    if (!valid) {
      // 等分页切换渲染完成后，滚动到第一个出错的表单项
      await nextTick();
      if (firstInvalidProp) formRef.value?.scrollToField(firstInvalidProp);
      return null;
    }

    if (!specList.value.length) {
      return warnBasic("请至少添加一个规格项");
    }

    const emptyItem = specList.value.find(item => !item.name.trim());
    if (emptyItem) {
      return warnBasic("规格项名称不能为空");
    }

    const invalidItem = specList.value.find(
      item => !item.values.length || item.values.some(v => !v.value.trim())
    );
    if (invalidItem) {
      return warnBasic(`规格项「${invalidItem.name}」的规格值不能为空`);
    }

    const invalidImage = specList.value.find(
      item =>
        item.is_image_required === 1 && item.values.some(v => !v.image_url)
    );
    if (invalidImage) {
      return warnBasic(`规格项「${invalidImage.name}」的规格值必须上传图片`);
    }

    if (!skus.value.length) {
      return warnBasic("请完善规格项与规格值后生成SKU");
    }

    const invalidPrice = skus.value.find(sku => !(Number(sku.sale_price) > 0));
    if (invalidPrice) {
      return warnBasic(
        `SKU「${specTextOf(invalidPrice.spec_value_ids)}」的售价必须大于0`
      );
    }

    if (
      !defaultSkuId.value ||
      !skus.value.some(sku => sku.id === defaultSkuId.value)
    ) {
      return warnBasic("请选择默认SKU");
    }

    return {
      spu: {
        // 编辑时提交 SPU 主键ID，新增时为 undefined（不会出现在请求体中）
        id: spuId.value,
        product_name: formData.product_name.trim(),
        product_short_name: formData.product_short_name.trim(),
        product_description: formData.product_description.trim(),
        brand_id: formData.brand_id as number,
        // 未选择时统一提交 null（后端未设置时详情接口会返回 0）
        spec_template_id: formData.spec_template_id || null,
        slider_images: [...formData.slider_images],
        video_url: formData.video_url,
        video_cover_url: formData.video_cover_url,
        status: formData.status,
        sort: formData.sort
      },
      category_ids: [...formData.category_ids],
      detail: {
        detail_html: formData.detail_html,
        mobile_detail_html: formData.mobile_detail_html
      },
      // 未落库的规格项 / 规格值提交临时ID，由后端据此关联本次新增的记录
      specs: specList.value.map((item, index) => ({
        id: toPayloadId(item.id, "tmp_spec"),
        name: item.name.trim(),
        is_image_required: item.is_image_required,
        sort: index + 1,
        values: item.values.map((value, valueIndex) => ({
          id: toPayloadId(value.id, "tmp_val"),
          value: value.value.trim(),
          image_url: value.image_url || "",
          sort: valueIndex + 1
        }))
      })),
      skus: skus.value.map((sku, index) => ({
        id: isServerId(sku.id) ? sku.id : undefined,
        is_default: sku.id === defaultSkuId.value ? 1 : 0,
        name: sku.name.trim() || autoSkuName(sku.spec_value_ids),
        image_url: sku.image_url || "",
        sale_price: Number(sku.sale_price) || 0,
        cost_price: Number(sku.cost_price) || 0,
        strike_price: Number(sku.strike_price) || 0,
        stock: Number(sku.stock) || 0,
        weight: Number(sku.weight) || 0,
        volume: Number(sku.volume) || 0,
        status: sku.status,
        sort: index + 1,
        sku_spec: sku.spec_value_ids.map(id => ({
          id: toPayloadId(id, "tmp_val"),
          spec_value_name: valueMetaMap.value.get(id) ?? ""
        }))
      }))
    };
  };

  /** 编辑模式：回填商品详情（SPU 字段平铺在顶层，与列表结构一致） */
  const fillForm = (detail: ProductDetail) => {
    spuId.value = detail.id;

    formData.product_name = detail.product_name ?? "";
    formData.product_short_name = detail.product_short_name ?? "";
    formData.product_description = detail.product_description ?? "";
    formData.brand_id = detail.brand_id ?? undefined;
    // 后端未设置规格模板时详情返回 0，这里统一按「未选择」处理（否则下拉框会显示 0）
    formData.spec_template_id = detail.spec_template_id || null;
    formData.slider_images = detail.slider_images?.length
      ? [...detail.slider_images]
      : [];
    formData.video_url = detail.video_url ?? "";
    formData.video_cover_url = detail.video_cover_url ?? "";
    formData.status = detail.status;
    auditStatus.value = detail.audit_status;
    formData.sort = detail.sort ?? 0;

    formData.category_ids = (detail.categories || []).map(item => item.id);
    formData.detail_html = detail.detail?.detail_html ?? "";
    formData.mobile_detail_html = detail.detail?.mobile_detail_html ?? "";

    specList.value = detail.specs?.length
      ? detail.specs.map(item => ({
          id: item.id ?? nextUid(),
          name: item.name ?? "",
          is_image_required: item.is_image_required ?? 0,
          values: (item.values || []).length
            ? item.values.map(value => ({
                id: value.id ?? nextUid(),
                value: value.value ?? "",
                image_url: value.image_url ?? ""
              }))
            : [createSpecValue()]
        }))
      : [createSpecItem()];

    /** 规格值ID查找表：`规格项名称|规格值` -> 本地规格值ID，用于兜底匹配 */
    const valueIdMap = new Map<string, number>();
    specList.value.forEach(item => {
      item.values.forEach(value => {
        valueIdMap.set(`${item.name}|${value.value}`, value.id);
      });
    });

    /** 详情 SKU 的 sku_specs 已带规格值ID，优先按ID匹配，匹配不到时回退到名称+文案 */
    const toSpecValueIds = (skuSpecs: ProductSku["sku_specs"] = []) =>
      skuSpecs.flatMap(spec => {
        const byId =
          spec.spec_value_id ||
          valueIdMap.get(`${spec.spec_name}|${spec.spec_value}`);
        return byId ? [byId] : [];
      });

    const skuList = detail.skus || [];
    skus.value = skuList.map(sku => ({
      id: sku.id ?? nextUid(),
      name: sku.name ?? "",
      image_url: sku.image_url ?? "",
      sale_price: Number(sku.sale_price) || 0,
      cost_price: Number(sku.cost_price) || 0,
      strike_price: Number(sku.strike_price) || 0,
      stock: Number(sku.stock) || 0,
      weight: Number(sku.weight) || 0,
      volume: Number(sku.volume) || 0,
      status: sku.status,
      spec_value_ids: toSpecValueIds(sku.sku_specs),
      auto_name: false
    }));

    const defaultIndex = skuList.findIndex(sku => sku.is_default === 1);
    defaultSkuId.value = skus.value[defaultIndex >= 0 ? defaultIndex : 0]?.id;
  };

  /** 返回商品列表 */
  const goBack = () => {
    const redirect = route.query.redirect as string | undefined;
    if (redirect) {
      router.push(redirect);
    } else if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const handleCancel = () => goBack();

  /** 保存商品 */
  const handleSave = async () => {
    const data = await getFormData();
    if (!data) return;
    saving.value = true;
    try {
      const res = isEdit.value
        ? await updateProduct(productId.value as number, data)
        : await createProduct(data);
      if (res.code === 200) {
        ElMessage.success(res.msg || "操作成功");
        goBack();
      } else {
        ElMessage.error(res.msg || "操作失败");
      }
    } catch (error) {
      console.error("保存商品失败:", error);
    } finally {
      saving.value = false;
    }
  };

  /** 表单是否已修改（有未保存内容时，刷新 / 关闭标签会先弹提示） */
  const dirty = ref(false);
  /** 数据加载 / 回填完成后才开始记录修改，避免回显被误判为已修改 */
  let dirtyTracking = false;

  watch(
    [formData, specList, skus],
    () => {
      if (dirtyTracking) dirty.value = true;
    },
    { deep: true }
  );

  /** 刷新 / 关闭标签：有未保存修改时拦截并弹出浏览器原生提示 */
  const handleBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!dirty.value) return;
    event.preventDefault();
    // 兼容旧浏览器：需要设置 returnValue 才会弹出提示
    event.returnValue = "";
  };

  /** 加载品牌、分类、规格模板 */
  const loadOptions = async () => {
    try {
      const res = await getBrands({ page: 1, limit: 100 });
      if (res.code === 200) brandList.value = res.data;
    } catch (error) {
      console.error("获取品牌列表失败:", error);
    }

    try {
      const res = await getCategories();
      if (res.code === 200) categoryTree.value = res.data;
    } catch (error) {
      console.error("获取分类列表失败:", error);
    }

    try {
      const res = await getSpecTemplates({ page: 1, limit: 100 });
      if (res.code === 200) templateList.value = res.data;
    } catch (error) {
      console.error("获取规格模板列表失败:", error);
    }
  };

  /** 编辑模式：加载商品详情 */
  const loadDetail = async () => {
    if (!isEdit.value) return;

    loading.value = true;
    try {
      const res = await getProductDetail(productId.value as number);
      if (res.code === 200 && res.data) fillForm(res.data);
    } catch (error) {
      console.error("获取商品详情失败:", error);
    } finally {
      loading.value = false;
    }
  };

  onMounted(async () => {
    loadOptions();
    await loadDetail();
    window.addEventListener("beforeunload", handleBeforeUnload);
    // 回填完成后再开启脏检查，避免加载过程中的赋值被判为已修改
    dirtyTracking = true;
  });

  onBeforeUnmount(() => {
    window.removeEventListener("beforeunload", handleBeforeUnload);
  });

  return {
    formRef,
    loading,
    saving,
    activeTab,
    brandList,
    categoryTree,
    templateList,
    isEdit,
    statusDisabled,
    formData,
    rules,
    categoryProps,
    specList,
    skus,
    defaultSkuId,
    regenerate,
    resetSkuNames,
    handleTemplateChange,
    handleCancel,
    handleSave
  };
}
