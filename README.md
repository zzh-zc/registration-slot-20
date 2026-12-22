# 活动报名链接（20 名额）

手机打开链接即可报名：

- **20 个成功名额**，报满后后来的手机号记为失败（仍占「已参与」一次）
- **每个手机号只能提交一次**（服务端 SQLite 持久化；浏览器 `localStorage` 防止同一手机重复点）
- 有余额时：**约 90% 报名成功 / 10% 报名失败**（失败后该号不可再报）

## 本地试跑

```bash
cd registration-link
npm install
npm start
```

浏览器打开 `http://localhost:3000` 即报名页。

环境变量（可选）：

| 变量 | 默认 | 说明 |
|------|------|------|
| `PORT` | 3000 | 端口 |
| `TOTAL_SLOTS` | 20 | 成功名额 |
| `SUCCESS_RATE` | 0.9 | 成功概率 |
| `DB_PATH` | `./data/registrations.db` | 数据库路径 |

## 挂 GitHub 给别人访问

GitHub **Pages 只能放静态页**，名额和手机号校验必须在服务端，请用 **Render（免费）连 GitHub 仓库**：

1. 在 GitHub 新建仓库，把本目录 `registration-link` 下的文件推上去（可只推这个文件夹作为仓库根目录）。
2. 打开 [Render](https://render.com) → **New** → **Blueprint** 或 **Web Service**，连接该仓库。
3. 若用本仓库自带的 `render.yaml`：选 **Apply Blueprint**，会自动挂载磁盘到 `data/`，名额数据重启不丢。
4. 部署完成后，Render 会给一个地址，例如 `https://registration-link-xxxx.onrender.com`，**把这个链接发给别人即可**。

> 免费实例一段时间无访问会休眠，首屏可能慢几秒，属正常现象。

## 管理说明

- 数据在服务器 `data/registrations.db` 的 `registrations` 表。
- 如需清零：删除磁盘上的 db 文件或换一个新 Render 服务。

## 规则摘要（实现逻辑）

1. 首次提交：校验手机号 → 若已满则失败并写入记录；若有名额则随机 90/10 → 成功计入名额。
2. 再次提交同一手机号：直接返回上次结果，不重复占名额、不重新抽奖。