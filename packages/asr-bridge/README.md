# @milkfish/asr-bridge

Node.js 20+。在工作区安装好依赖后使用 `asr-bridge`，也可从仓库根目录直接运行以下命令。

SRT 导出会拒绝时间倒序或重叠的字幕，不自动改动时间。正文中的 `-->` 和 `&` 使用实体转义，包内 `parseSrt` 和 director 的 `parseSubtitles` 均能还原。方案编号和金额或区间难以区分时保留原文，例如 `提取 2 2 5 - 300`。

```sh
node packages/asr-bridge/bin/asr-bridge.mjs detect
node packages/asr-bridge/bin/asr-bridge.mjs transcribe input.mp4 --domain finance-insurance --out cut.srt
node packages/asr-bridge/bin/asr-bridge.mjs transcribe input.wav --provider openai --domain ai-creator --out cut.srt
```

输出目录需已存在，已有同名输出会覆盖。UTF-8 的 `cut.srt` 可交给 director 的 `parseSubtitles`。`cut.json` 包括 provider、durationMs、纠偏后 segments、原始 words、silences、corrections。时间均为毫秒。词级时间不可用时 words 为空，不根据纠偏结果虚构时间。每次替换记录原文、替换结果、所在字幕起点和规则 ID。

| --provider | 本机要求及环境配置 |
| --- | --- |
| faster-whisper | Python 安装 faster-whisper，`FASTER_WHISPER_MODEL` 默认 small，CPU int8 |
| funasr | Python 安装 funasr 及其推理依赖，`FUNASR_MODEL` 默认 paraformer-zh，另需 fsmn-vad 和 ct-punc |
| whisper | OpenAI Whisper CLI，`WHISPER_BIN` 默认 whisper，`WHISPER_MODEL` 默认 small |
| whisper.cpp | `WHISPER_CPP_BIN` 默认 whisper-cli，`WHISPER_CPP_MODEL` 指向已有模型文件 |
| openai | `ASR_API_KEY` 或 `OPENAI_API_KEY`，`ASR_BASE_URL` 或 `OPENAI_BASE_URL` 默认 https://api.openai.com/v1，`ASR_MODEL` 默认 whisper-1 |
| vad-segments | 仅 FFmpeg。按 -35 dB、至少 350 ms 静音分割，标注 [有声片段]，可能包含音乐或噪声 |

所有路径先用 FFmpeg 把首条音轨转为 16 kHz 单声道 PCM16 WAV。优先 `FFMPEG_PATH`，再用安装包或 PATH。Python 通过 `ASR_PYTHON` 指向虚拟环境的解释器，以隔离模式运行，模块需安装在该环境内。

默认 auto 按表中顺序选择首个探测可用的本地引擎，跳过 openai。detect 只检查可执行文件、模块和配置，不下载权重、不发起 API 请求。首次本地推理可能下载模型，离线运行请预载。已选引擎运行失败会报错，可显式指定 vad-segments 获取时间轴。

只有显式选择 openai 才上传完整 WAV。服务需支持 POST `/audio/transcriptions`、verbose_json 及时间戳，使用 HTTPS 或本机回环 HTTP。请核对中转地址与密钥配对，长音频受服务上传限制，当前不自动切块。

```ts
import { transcribe, toSrt } from "@milkfish/asr-bridge";

const result = await transcribe("input.mp4", {
  domain: "ai-creator",
  rules: [{ id: "brand", pattern: /米尔克鱼/gu, replacement: "Milkfish" }],
});
const subtitles = toSrt(result.segments);
```

自定义规则在内置规则之后逐字幕生效。只使用可信词典。包含数字、符号或常见金融单位的自定义替换会跳过。内置 225、567 仅在有方案、计划等标签时移除内部空格。
