import { type App, type Editor, Modal, Setting } from "obsidian";
import { t } from "./i18n";
import { buildLinkMarkdown, checkEditedUrl, type ParsedLink } from "./quickInputs";

/**
 * 编辑链接弹窗：与 obsidian-editing-toolbar 一样使用 Obsidian 原生 Modal，
 * 由 Obsidian 接管焦点、位置与 Esc 关闭，避免自绘浮层被右键菜单关闭流程干扰。
 * 写入位置按打开时的 offset 快照，输入过程中编辑器失焦也不会错位。
 */
export class EditLinkModal extends Modal {
  constructor(
    app: App,
    private editor: Editor,
    private from: number,
    private to: number,
    private link: ParsedLink,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    this.modalEl.addClass("la-edit-link-modal");
    this.titleEl.setText(t("popoverEditLinkTitle"));

    let textValue = this.link.text;
    let urlValue = this.link.url;

    const errorEl = contentEl.createDiv({ cls: "line-actions-popover-error" });
    const clearError = (): void => {
      errorEl.textContent = "";
      errorEl.classList.remove("is-visible");
    };
    const submit = (): void => {
      const url = urlValue.trim();
      let insert: string;
      if (!url) {
        // 地址清空 → 移除链接格式，只保留文字（图片退化为替代文字，尺寸与 title 一并去掉）
        insert = textValue.trim();
      } else {
        const check = checkEditedUrl(url);
        if (!check.ok) {
          errorEl.textContent = check.message;
          errorEl.classList.add("is-visible");
          return;
        }
        const label = textValue.trim() || url;
        insert = buildLinkMarkdown(label, url, this.link);
      }
      // 按打开时的 offset 快照写入原编辑器，输入过程中失焦也不会写错位置
      const docLength = this.editor.getValue().length;
      const from = Math.max(0, Math.min(this.from, docLength));
      const to = Math.max(from, Math.min(this.to, docLength));
      this.editor.replaceRange(insert, this.editor.offsetToPos(from), this.editor.offsetToPos(to));
      this.editor.setCursor(this.editor.offsetToPos(from + insert.length));
      this.close();
    };

    new Setting(contentEl).setName(t("popoverLinkText")).addText((text) => {
      text.setPlaceholder(t("popoverLinkTextPh"));
      text.setValue(textValue);
      text.onChange((value) => {
        textValue = value;
      });
      text.inputEl.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          submit();
        }
      });
    });

    new Setting(contentEl)
      .setClass("la-edit-link-url-row")
      .setName(t("popoverLinkUrl"))
      .setDesc(`${t("popoverLinkHint")} · ${t("popoverLinkClearHint")}`)
      .addText((text) => {
        text.setPlaceholder(t("popoverLinkUrlPh"));
        text.setValue(urlValue);
        text.onChange((value) => {
          urlValue = value;
          clearError();
        });
        text.inputEl.addEventListener("keydown", (event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            submit();
          }
        });
      });

    new Setting(contentEl)
      .addButton((button) => {
        button.setButtonText(t("popoverCancel")).onClick(() => this.close());
      })
      .addButton((button) => {
        button.setButtonText(t("popoverUpdate")).setCta().onClick(submit);
      });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
