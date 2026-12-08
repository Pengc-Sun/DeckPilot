# deckpilot-export

DeckPilot 的导出 Executa（自建，**不是市场工具复用**，原因见 [docs/tool-registry.md](../../docs/tool-registry.md)）。

一个工具方法 `build_pptx`：接收最终编辑后的 Presentation JSON，用与应用内预览相同的
`src/templates/layouts.ts` + `src/export/localPptx.ts` 渲染 16:9 PPTX，返回 base64 字节。
不声明任何 `host_capabilities`，不调用模型，因此调用它不消耗额度。

## 协议

stdio 行分隔 JSON-RPC（v2）：`initialize` / `describe` / `health` / `invoke`。
`invoke` 返回调度信封 `{"success":true,"data":{file_name,mime,slide_count,byte_size,pptx_b64}}`
或 `{"success":false,"error":"…"}`。`manifest.json` 是 `describe` 的响应，CLI 会把它同步为
服务端的 `manifest_cache`。

## 本地开发

```sh
npm run build:executa -- --bundle-only          # 生成 dist/plugin.cjs
anna-app executa dev --dir executas/deckpilot-export --describe
anna-app executa dev --dir executas/deckpilot-export --health
anna-app executa dev --dir executas/deckpilot-export --invoke build_pptx --args '{"presentation":{…}}'
```

## 打包（发布用）

多文件归档，入口是 POSIX sh 启动器，内部使用随包分发的官方 Node 二进制：

```
bin/deckpilot-export   启动器（entrypoint，0o755）
bin/node               官方 Node 二进制（0o755）
lib/plugin.cjs         esbuild 打包的插件（pptxgenjs 已内联）
manifest.json          runtime.binary.entrypoint / permissions
```

```sh
npm run build:executa -- \
  --platform darwin-arm64=/path/to/node-v24.19.0-darwin-arm64/bin/node \
  --platform linux-x86_64=/path/to/node-v24.19.0-linux-x64/bin/node

npm run verify:executa -- executas/deckpilot-export/dist/deckpilot-export-0.1.0-darwin-arm64.tar.gz
```

Node 二进制必须与 `node --version` 一致（当前 24.19.0），可从 https://nodejs.org/dist/v24.19.0/
下载并用 `SHASUMS256.txt` 校验。`dist/` 不入库，发布前需重新构建。
