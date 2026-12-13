import { setIcon } from "obsidian";

/**
 * 命令图标渲染：默认按 Obsidian 图标名渲染；
 * 若 icon 以 "text:" 开头，则把后面的字面文本直接显示在按钮上（如 "text:[[]]" 显示 "[[]]"）。
 * 这样"插入双链 [[]]"命令可以显示方括号文字而非图标。
 */
export function renderCommandIcon(host: HTMLElement, icon: string): void {
  if (icon.startsWith("text:")) {
    host.classList.add("has-text-icon");
    host.createSpan({ cls: "line-actions-text-icon", text: icon.slice(5) });
    return;
  }
  setIcon(host, icon);
}
