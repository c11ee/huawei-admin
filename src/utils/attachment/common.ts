import spriteIcon from "@/assets/attachment/file_icons_10pack.png";
import type { CSSProperties } from "vue";
import type {
  AttachmentNode,
  FileNode,
  FolderNode
} from "@/api/types/attachment";

/** 图标合集图尺寸 */
const SPRITE_WIDTH = 1536;
const SPRITE_HEIGHT = 1024;

/** 合集图中每个图标区域 [左上角X, 左上角Y, 宽度W, 高度H] */
const spriteMap = {
  doc: [52, 126, 254, 312],
  folder: [350, 150, 258, 280],
  image: [655, 146, 260, 311],
  mp3: [963, 127, 253, 309],
  pdf: [1261, 128, 249, 311],
  ppt: [52, 550, 258, 318],
  text: [360, 549, 254, 317],
  video: [656, 549, 252, 316],
  xls: [960, 550, 252, 314],
  zip: [1259, 549, 248, 316]
} as const;

type IconKey = keyof typeof spriteMap;

/** 文件后缀 → 图标 */
export const extIconMap: Record<string, IconKey> = {
  doc: "doc",
  docx: "doc",
  wps: "doc",
  pdf: "pdf",
  ppt: "ppt",
  pptx: "ppt",
  xls: "xls",
  xlsx: "xls",
  csv: "xls",
  mp3: "mp3",
  wav: "mp3",
  flac: "mp3",
  aac: "mp3",
  ogg: "mp3",
  wma: "mp3",
  mp4: "video",
  avi: "video",
  mov: "video",
  wmv: "video",
  flv: "video",
  mkv: "video",
  webm: "video",
  zip: "zip",
  rar: "zip",
  "7z": "zip",
  tar: "zip",
  gz: "zip",
  txt: "text",
  md: "text",
  json: "text",
  xml: "text",
  log: "text",
  html: "text",
  htm: "text",
  css: "text",
  js: "text",
  jsx: "text",
  ts: "text",
  tsx: "text"
};

/** 图片文件后缀 */
const imageExtensions = [
  "jpg",
  "jpeg",
  "png",
  "gif",
  "bmp",
  "webp",
  "svg",
  "avif",
  "ico"
];

/** 判断 URL 是否为图片 */
export const isImageUrl = (url: string): boolean =>
  imageExtensions.includes(
    (url.split("?")[0].split("#")[0].split(".").pop() ?? "").toLowerCase()
  );

/** 判断节点是否为图片文件(图片展示真实缩略图, 不套图标) */
export const isImageFile = (item: AttachmentNode): item is FileNode =>
  item.type === "file" && item.mime_type.startsWith("image/");

/** 获取节点对应的图标 */
const getIconKey = (item: AttachmentNode): IconKey => {
  if (item.type === "folder") return "folder";
  return extIconMap[item.extension] ?? "image";
};

/**
 * 从合集图裁剪出图标样式的背景
 * 盒子按图标原始宽高比展示(height:100% + aspectRatio),
 * backgroundSize 用百分比把图标区域撑满盒子, 再用百分比偏移定位到对应图标
 */
export const getFileIconStyle = (item: AttachmentNode): CSSProperties => {
  const [x, y, w, h] = spriteMap[getIconKey(item)];

  return {
    height: "100%",
    backgroundImage: `url(${spriteIcon})`,
    backgroundRepeat: "no-repeat",
    backgroundSize: `${(SPRITE_WIDTH / w) * 100}% ${(SPRITE_HEIGHT / h) * 100}%`,
    backgroundPosition: `${(x / (SPRITE_WIDTH - w)) * 100}% ${
      (y / (SPRITE_HEIGHT - h)) * 100
    }%`,
    aspectRatio: `${w} / ${h}`
  };
};

/** 获取展示名称（文件夹用 name，文件用 original_name） */
export const getName = (item: AttachmentNode): string => {
  return item.type === "folder" ? item.name : item.original_name;
};

/** 构造「全部」/「回收站」这类根节点 */
export const createRootFolderNode = (
  name: string,
  id: number,
  children: FolderNode[] = []
): FolderNode => ({
  id,
  name,
  user_id: 0,
  parent_id: 0,
  sort: 0,
  type: "folder",
  children,
  created_at: "",
  updated_at: "",
  created_at_ts: 0,
  updated_at_ts: 0
});
