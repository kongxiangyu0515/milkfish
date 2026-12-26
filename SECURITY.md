# 安全策略 / Security policy

## 支持范围与私密上报

安全修复面向默认分支的最新提交和最新稳定版。旧版本和其他分支不保证回补。

请在本仓库的 **Security → Advisories → Report a vulnerability** 通过 GitHub Security Advisories 私密上报。若看不到入口，请仅在公开 Issue 中请求启用 [Private Vulnerability Reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately)，不要公开漏洞细节。

私密报告请注明受影响的版本或提交、运行环境、影响范围和最小复现步骤。请用示例数据替换密钥、私有素材和本机路径。

### 安全边界

- 工作台在浏览器中预览动效。Vercel 部署和公网主机名下的请求不会触发本机 3001 端口探测。仅在非 Vercel 环境且请求的 `Host` 为 `localhost` 或 `127.0.0.1` 时才会探测。
- `/api/mcp` 无状态，收到 `Origin` 时会校验来源，也允许不发送该请求头的客户端。私有部署需另行配置访问控制。
- 本地渲染流程会拒绝含 `..` 路径段的 MP4 输出路径。请仅使用可信的工程和素材。

## Supported versions and private reports

Security fixes target the latest commit on the default branch and the latest stable release. Backports to older versions or other branches are not guaranteed.

Use GitHub Security Advisories under **Security → Advisories → Report a vulnerability** in this repository. If the option is missing, open a public issue only to request [Private Vulnerability Reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately). Keep vulnerability details private.

In the private report, include the affected version or commit, environment, impact and minimal reproduction steps. Replace credentials, private media and local paths with sample data.

### Security boundaries

- The workbench previews effects in the browser. Vercel deployments and requests with public hostnames skip the local port 3001 probe. It runs only outside Vercel when the request `Host` is `localhost` or `127.0.0.1`.
- The stateless `/api/mcp` endpoint validates `Origin` when present and accepts clients that omit it. Configure separate access controls for private deployments.
- The local rendering pipeline rejects MP4 output paths containing `..` traversal segments. Use trusted projects and media only.
