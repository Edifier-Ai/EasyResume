import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ALL_TEMPLATE_IDS,
  createContentItem,
  createCustomField,
  createResume,
  createSection,
} from "@/lib/schema";
import {
  clearPreviewFocus,
  getPreviewFocusSnapshot,
  pinPreviewTarget,
  setDomPreviewTarget,
  setOverlayPreviewTarget,
} from "@/lib/previewFocus";
import { ResumePreview } from "./ResumePreview";
import {
  BASICS_PLACEHOLDERS,
  SECTION_PLACEHOLDERS,
  hasRichTextContent,
  isContentItemEmpty,
  resolveContactPlaceholders,
} from "./placeholders";

describe("preview placeholders", () => {
  it("treats empty Tiptap HTML paragraphs as empty content", () => {
    expect(hasRichTextContent("")).toBe(false);
    expect(hasRichTextContent("<p></p>")).toBe(false);
    expect(hasRichTextContent("<p><br></p>")).toBe(false);
    expect(hasRichTextContent("<p>&nbsp;</p>")).toBe(false);
    expect(hasRichTextContent("<p>性能优化</p>")).toBe(true);

    const blankWork = createContentItem({ text: "<p></p>" });
    expect(isContentItemEmpty(blankWork, "work")).toBe(true);

    const presentOnly = createContentItem({ dates: { end: "" } });
    expect(isContentItemEmpty(presentOnly, "work")).toBe(false);

    const eduMajorOnly = createContentItem({ major: "计算机科学" });
    expect(isContentItemEmpty(eduMajorOnly, "education")).toBe(false);

    const certImageOnly = createContentItem({ photoUrl: "data:image/png;base64,AA==" });
    expect(isContentItemEmpty(certImageOnly, "certificates")).toBe(false);
  });

  it("picks preferred visible contact placeholders and respects hidden fields", () => {
    const resume = createResume("classic");
    expect(resolveContactPlaceholders(resume.basics).map((p) => p.key)).toEqual([
      "phone",
      "email",
      "location",
    ]);

    resume.basics.fieldOrder = resume.basics.fieldOrder.map((f) =>
      f.key === "phone" || f.key === "email" || f.key === "location"
        ? { ...f, visible: false }
        : f
    );
    expect(resolveContactPlaceholders(resume.basics).map((p) => p.key)).toEqual([
      "status",
      "birthDate",
      "url",
    ]);
  });

  it("renders print-hidden gray placeholders for blank resumes across all 12 templates in interactive mode", () => {
    for (const templateId of ALL_TEMPLATE_IDS) {
      const resume = createResume(templateId);
      resume.sections.push(createSection("certificates"));
      const html = renderToStaticMarkup(createElement(ResumePreview, { resume, interactive: true }));

      expect(html).toContain('data-preview-placeholder="true"');
      expect(html).toContain("print:hidden");
      expect(html).toContain(BASICS_PLACEHOLDERS.label);
      expect(html).toContain("手机号");
      expect(html).toContain(SECTION_PLACEHOLDERS.work.heading!);
      expect(html).toContain(SECTION_PLACEHOLDERS.project.heading!);
      expect(html).toContain(SECTION_PLACEHOLDERS.education.heading!);
      expect(html).toContain(SECTION_PLACEHOLDERS.skill.paragraphs![0]);
      expect(html).toContain(SECTION_PLACEHOLDERS.certificates.heading!);
    }
  });

  it("omits placeholders in non-interactive mode and removes them once content is entered", () => {
    const blank = createResume("classic");
    const nonInteractiveHtml = renderToStaticMarkup(
      createElement(ResumePreview, { resume: blank, interactive: false })
    );
    expect(nonInteractiveHtml).not.toContain('data-preview-placeholder="true"');
    expect(nonInteractiveHtml).not.toContain(SECTION_PLACEHOLDERS.work.heading!);

    const filled = createResume("classic");
    filled.basics.name = "林清";
    filled.basics.label = "后端工程师";
    filled.basics.phone = "139-0000-0000";
    filled.sections[0].items[0] = createContentItem({
      heading: "星河科技",
      subheading: "高级后端工程师",
      text: "<p>主导高并发网关重构</p>",
    });
    const filledHtml = renderToStaticMarkup(
      createElement(ResumePreview, { resume: filled, interactive: true })
    );

    expect(filledHtml).toContain("林清");
    expect(filledHtml).toContain("后端工程师");
    expect(filledHtml).toContain("139-0000-0000");
    expect(filledHtml).not.toContain("邮箱地址");
    expect(filledHtml).not.toContain(BASICS_PLACEHOLDERS.summary);
    expect(filledHtml).toContain("星河科技");
    expect(filledHtml).not.toContain(SECTION_PLACEHOLDERS.work.heading!);
    // 尚未填写的项目经历仍保留占位
    expect(filledHtml).toContain(SECTION_PLACEHOLDERS.project.heading!);
  });

  it("reacts to visible basic field toggles, ordering, photo/custom/github slots, and active selection highlight", () => {
    const resume = createResume("classic");
    const custom = createCustomField({ label: "微信号", displayLabel: true });
    resume.basics.customFields = [custom];
    resume.basics.githubContributionsVisible = true;

    const expandedHtml = renderToStaticMarkup(
      createElement(ResumePreview, {
        resume,
        interactive: true,
        expandBasicsPlaceholders: true,
        activeSectionId: "basics",
        activeBasicField: "status",
      })
    );

    expect(expandedHtml).toContain(BASICS_PLACEHOLDERS.photo);
    expect(expandedHtml).toContain("求职状态");
    expect(expandedHtml).toContain("出生年月");
    expect(expandedHtml).toContain("邮箱地址");
    expect(expandedHtml).toContain("手机号");
    expect(expandedHtml).toContain("所在城市");
    expect(expandedHtml).toContain("个人主页");
    expect(expandedHtml).toContain("待填微信号");
    expect(expandedHtml).toContain(BASICS_PLACEHOLDERS.summary);
    expect(expandedHtml).toContain(BASICS_PLACEHOLDERS.github);
    expect(expandedHtml).toContain('data-basic-field="status" data-basic-active="true"');

    // 顺序联动：把电话移到状态之前，右侧预览槽位顺序同步变化
    const phoneIdx = resume.basics.fieldOrder.findIndex((f) => f.key === "phone");
    const statusIdx = resume.basics.fieldOrder.findIndex((f) => f.key === "status");
    const reordered = resume.basics.fieldOrder.slice();
    const [phoneField] = reordered.splice(phoneIdx, 1);
    reordered.splice(statusIdx, 0, phoneField);
    resume.basics.fieldOrder = reordered;

    // 取消勾选头像、生日、个人简介与 GitHub 贡献后，右侧预览同步移除对应槽位
    resume.basics.photoConfig.visible = false;
    resume.basics.githubContributionsVisible = false;
    resume.basics.fieldOrder = resume.basics.fieldOrder.map((f) =>
      f.key === "birthDate" || f.key === "summary" ? { ...f, visible: false } : f
    );

    const toggledHtml = renderToStaticMarkup(
      createElement(ResumePreview, {
        resume,
        interactive: true,
        expandBasicsPlaceholders: true,
        activeSectionId: "basics",
        activeBasicField: `custom:${custom.id}`,
      })
    );

    expect(toggledHtml).not.toContain(BASICS_PLACEHOLDERS.photo);
    expect(toggledHtml).not.toContain("出生年月");
    expect(toggledHtml).not.toContain(BASICS_PLACEHOLDERS.summary);
    expect(toggledHtml).not.toContain(BASICS_PLACEHOLDERS.github);
    expect(toggledHtml.indexOf("手机号")).toBeLessThan(toggledHtml.indexOf("求职状态"));
    expect(toggledHtml).toContain(`data-basic-field="custom:${custom.id}" data-basic-active="true"`);
  });

  it("coordinates overlay, DOM focus, and pinned preview selection state cleanly", () => {
    clearPreviewFocus();
    expect(getPreviewFocusSnapshot()).toBeNull();

    pinPreviewTarget({ sectionId: "basics", basicField: "birthDate" }, 5000);
    expect(getPreviewFocusSnapshot()).toEqual({
      sectionId: "basics",
      itemId: undefined,
      basicField: "birthDate",
    });

    // 按钮失焦/卸载导致 DOM focus 置空时，显式选中的固定高亮仍保持
    setDomPreviewTarget(null);
    expect(getPreviewFocusSnapshot()?.basicField).toBe("birthDate");

    // 用户聚焦新输入框时立即切换到新字段
    setDomPreviewTarget({ sectionId: "basics", basicField: "email" });
    expect(getPreviewFocusSnapshot()?.basicField).toBe("email");

    // 打开头像设置弹窗期间保持 photo 高亮
    setOverlayPreviewTarget({ sectionId: "basics", basicField: "photo" });
    expect(getPreviewFocusSnapshot()?.basicField).toBe("photo");
    setOverlayPreviewTarget(null);
    expect(getPreviewFocusSnapshot()?.basicField).toBe("email");

    clearPreviewFocus();
    expect(getPreviewFocusSnapshot()).toBeNull();
  });
});
