import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pollRenderStatus, RenderDelivery, RenderProgress } from "../components/WizardDelivery";
import WizardPage from "../app/wizard/page";
import Workbench from "../components/Workbench";
import { WizardStage } from "../components/WizardStage";
import { compileForPreview } from "./storyboard";
import { FINANCE_PLAIN_EXAMPLE, generateWizardStoryboard } from "./wizard";

describe("Wizard UI & /wizard route SSR smoke", () => {
  it("renders /wizard directly into Step 1 of the three-step creator wizard", () => {
    const html = renderToStaticMarkup(createElement(WizardPage));
    expect(html).toContain('data-testid="milkfish-wizard"');
    expect(html).toContain('data-testid="mode-switch-wizard"');
    expect(html).toContain('data-testid="mode-switch-library"');
    expect(html).toContain("放稿子与风格");
    expect(html).toContain("分镜微调与预览");
    expect(html).toContain("一键导出交付");
    expect(html).toContain("金融黑金");
    expect(html).toContain("瓷白蓝");
    expect(html).toContain("生成分镜方案");
    expect(html).toContain("杂志暖金");
    expect(html).toContain("AI 极客深灰");
    expect(html).toContain("金融口播示例");
    expect(html).toContain("AI 自媒体测评示例");
    expect(html).toContain("绑定本地原视频预览");
    expect(html).toContain('data-testid="auto-trim-toggle"');
    expect(html).toContain("自动去停顿（剪气口）");
    expect(html).toContain('data-testid="broll-mount-drawer"');
    expect(html).toContain("挂载本地空镜文件夹");
    expect(html).not.toContain("PatchOp");
    expect(html).not.toContain("FFmpeg");
  });

  it("keeps default Workbench landing on the motion library with mode switcher visible", () => {
    const html = renderToStaticMarkup(createElement(Workbench));
    expect(html).toContain('data-testid="mode-switch-wizard"');
    expect(html).toContain('data-testid="mode-switch-library"');
    expect(html).toContain('class="gallery"');
    expect(html).not.toContain('data-testid="milkfish-wizard"');
  });

  it("renders WizardStage with 9:16 Douyin safe-area guides and active SVG preview", () => {
    const board = generateWizardStoryboard({
      script: FINANCE_PLAIN_EXAMPLE,
      domainId: "finance-insurance",
      paletteId: "noir-amber",
      aspectRatio: "9:16",
      fps: 30,
      title: "港险演示",
    });
    const compiled = compileForPreview(board);
    const html = renderToStaticMarkup(
      createElement(WizardStage, {
        compiled,
        board,
        activeTimeMs: 900,
        icons: { [board.shots[0]!.shotId]: "shield" },
        onSeek: vi.fn(),
        onSelectShot: vi.fn(),
        onChangePalette: vi.fn(),
      }),
    );
    expect(html).toContain('data-testid="douyin-safe-guides"');
    expect(html).toContain("点赞 / 评论 / 收藏");
    expect(html).toContain("底部字幕与账号文案区");
    expect(html).toContain('data-theme="finance-obsidian-gold"');
    expect(html).toContain('data-icon-id="shield"');
    expect(html).toContain("测试人像");
    const delivery = renderToStaticMarkup(createElement(RenderDelivery, {
      board, icons: {}, disabled: false,
    }));
    expect(delivery).toContain("一键生成 MP4 成片");
    expect(delivery).toContain("使用测试人像底片试渲染");
    expect(delivery).toContain('checked=""');
    // Built-in presenter effect (host-evidence-dock) must not render a duplicate dashed presenterSlot
    expect(html).not.toContain("wizSafePresenter");
  });
});

describe("wizard render progress", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("recovers after transient failures on the same job and stops at completion", async () => {
    vi.useFakeTimers();
    const url = "/api/render/mp4?jobId=one";
    const fetch = vi.fn().mockRejectedValueOnce(Error("offline"))
      .mockResolvedValueOnce(Response.json({ status: "rendering" }))
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ status: "done" }));
    vi.stubGlobal("fetch", fetch);
    const update = vi.fn(), failed = vi.fn();
    const cancel = pollRenderStatus(url, update, failed);
    await vi.advanceTimersByTimeAsync(40_000);
    cancel();
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(Array(4).fill(url));
    expect(update.mock.calls.map(([job]) => job.status)).toEqual(["rendering", "done"]);
    expect(failed).not.toHaveBeenCalled();
  });

  it.each([404, 503])("treats HTTP %i as expired only on 404", async code => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => Response.json({}, { status: code }));
    vi.stubGlobal("fetch", fetch);
    const failed = vi.fn();
    const cancel = pollRenderStatus("/status", vi.fn(), failed);
    await vi.advanceTimersByTimeAsync(40_000);
    cancel();
    expect(fetch).toHaveBeenCalledTimes(code === 404 ? 1 : 4);
    expect(failed).toHaveBeenCalledWith(expect.any(String), code === 404);
  });

  it("renders terminal worker errors as an alert without an active progress bar", () => {
    const html = renderToStaticMarkup(createElement(RenderProgress, {
      job: { jobId: "one", status: "error", progress: 40, stage: "渲染超时" },
    }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("渲染超时");
    expect(html).not.toContain("<progress");
  });
});
