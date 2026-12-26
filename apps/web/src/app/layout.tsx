import "./studio.css";
import "./wizard.css";
import { Providers } from "@/components/Providers";
export const metadata = {
  title: "Milkfish · 1,012 项花字、贴纸与动效资产 · 可视化分镜中间层",
  description: "从 442 款花字、173 枚贴纸、280 个动效、70 套色板和 47 个配方中挑选素材，复制写稿标注、调参连播，再导出剪映草稿或通过 MCP 连接 AI 工具。",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
