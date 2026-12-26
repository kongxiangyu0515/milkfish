import { parseArgs } from "node:util";
import { isBatchDomain, runBatchPipeline } from "./batch.js";
import { formatDoctorReportZh, runDoctor } from "./doctor.js";
import type { BatchDomain, BatchThemeOption } from "./types.js";

export const CLI_HELP_TEXT = `Milkfish 批量一键成片与本机环境自检工具 (@milkfish/batch-cli)

用法：
  milkfish doctor [--dir <输出目录>] [--json]
  milkfish batch --input <输入目录> --out <输出目录> [选项]
  milkfish --help

子命令：
  doctor                只读体检本机环境（Node.js / FFmpeg / FFprobe / Edge或Chrome / ASR / 目录权限 / 磁盘空间）
  batch                 扫描输入文件夹自动配对视频与字幕/文稿，批量排镜、金融零编造校验并一键成片

batch 常用选项：
  -i, --input <dir>     只读输入文件夹路径（支持 Windows 带引号路径，自动防路径穿越与符号链接越界）
  -o, --out <dir>       输出目录路径（写入 jobs/*、batch-checkpoint.json、batch-summary.md/json）
  --domain <domain>     领域预设：finance-insurance（默认）| ai-creator | general-knowledge
  --theme <theme>       商业皮肤或渲染预设：editorial-porcelain-blue | finance-obsidian-gold | magazine-warm-amber | ai-cyber-slate | finance-porcelain-v2 | ai-cyber-v2
  --broll-dir <dir>     可选本地只读 B-roll 素材目录（复用 @milkfish/media-memory 检索建议）
  --trim-silence        自动检测并裁切口播静音停顿（传给本地渲染器）
  --dry-run             安全演练模式：完成配对、分镜、合规审计并生成报告，不触发重量级视频渲染
  --resume              断点续跑：跳过已完成且源文件哈希未变化的条目（源文件改动后自动重跑）
  --timeout-ms <ms>     单条视频渲染超时毫秒数（默认 600000）
  --json                以 JSON 格式输出结果
  -h, --help            显示本帮助信息

示例：
  milkfish doctor
  milkfish batch --input "D:\\口播素材\\金融保险" --out ./outputs/batch-finance --domain finance-insurance --dry-run
  milkfish batch --input ./clips --out ./outputs/batch-ai --domain ai-creator --theme ai-cyber-slate --trim-silence --resume
`;

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const defaultIo: CliIo = {
  stdout: (text) => console.log(text),
  stderr: (text) => console.error(text),
};

export async function main(args: string[], io: CliIo = defaultIo): Promise<number> {
  if (args.length === 0) {
    io.stdout(CLI_HELP_TEXT);
    return 0;
  }

  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      json: { type: "boolean" },
      dir: { type: "string" },
      input: { type: "string", short: "i" },
      out: { type: "string", short: "o" },
      domain: { type: "string" },
      theme: { type: "string" },
      "broll-dir": { type: "string" },
      "trim-silence": { type: "boolean" },
      "dry-run": { type: "boolean" },
      resume: { type: "boolean" },
      "timeout-ms": { type: "string" },
    },
  });

  const [command, firstArg] = positionals;

  if (values.help || command === "help") {
    io.stdout(CLI_HELP_TEXT);
    return 0;
  }

  if (command === "doctor") {
    const report = await runDoctor({
      outputDir: values.dir ?? values.out ?? firstArg,
    });
    if (values.json) {
      io.stdout(JSON.stringify(report, null, 2));
    } else {
      io.stdout(formatDoctorReportZh(report));
    }
    return report.ready ? 0 : 1;
  }

  if (command === "batch") {
    const inputDir = values.input ?? firstArg;
    const outputDir = values.out;
    if (!inputDir || !outputDir) {
      throw new Error("batch 命令必须提供 --input <输入目录> 与 --out <输出目录>。运行 `milkfish --help` 查看示例。");
    }

    const domainRaw = values.domain ?? "finance-insurance";
    if (!isBatchDomain(domainRaw)) {
      throw new Error(`无效 --domain 值 "${domainRaw}"，仅支持 finance-insurance | ai-creator | general-knowledge。`);
    }

    let renderTimeoutMs: number | undefined;
    if (values["timeout-ms"] !== undefined) {
      renderTimeoutMs = Number(values["timeout-ms"]);
      if (!Number.isFinite(renderTimeoutMs) || renderTimeoutMs <= 0) {
        throw new Error(`无效 --timeout-ms 值 "${values["timeout-ms"]}"，必须为正整数毫秒。`);
      }
    }

    const summary = await runBatchPipeline({
      inputDir,
      outputDir,
      domain: domainRaw as BatchDomain,
      theme: values.theme as BatchThemeOption | undefined,
      brollDir: values["broll-dir"],
      trimSilence: Boolean(values["trim-silence"]),
      dryRun: Boolean(values["dry-run"]),
      resume: Boolean(values.resume),
      renderTimeoutMs,
    });

    if (values.json) {
      io.stdout(JSON.stringify(summary, null, 2));
    } else {
      io.stdout(
        [
          `Milkfish 批量流水线完成（${summary.dryRun ? "演练模式 --dry-run" : "成片模式"}）`,
          `统计：共 ${summary.counts.total} 条 ｜ 成功 ${summary.counts.succeeded} ｜ 续跑跳过 ${summary.counts.skipped} ｜ 待听写 ${summary.counts.needsTranscript} ｜ 失败 ${summary.counts.failed}`,
          `汇总报告：${summary.summaryMdPath}`,
          `JSON 明细：${summary.summaryJsonPath}`,
        ].join("\n"),
      );
    }

    return summary.counts.failed > 0 ? 1 : 0;
  }

  throw new Error(`未知子命令 "${command ?? ""}"。支持 doctor / batch，运行 milkfish --help 查看用法。`);
}
