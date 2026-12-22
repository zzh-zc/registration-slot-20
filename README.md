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

## 线上仓库（已创建）

代码在：**https://github.com/zzh-zc/registration-slot-20**

## 一键永久部署（推荐，约 2 分钟）

GitHub Pages 不能跑报名接口，请用 Render 免费托管（自带 `render.yaml`，名额数据落盘）：

**[👉 点此一键部署到 Render](https://render.com/deploy?repo=https://github.com/zzh-zc/registration-slot-20)**

登录 Render → 授权 GitHub → 点 **Apply**，完成后会得到 `https://registration-slot-20.onrender.com` 这类地址，**发给参与者即可**。

> 免费实例闲置会休眠，首次打开可能要等几秒。

## 管理说明

- 数据在服务器 `data/registrations.db` 的 `registrations` 表。
- 如需清零：删除磁盘上的 db 文件或换一个新 Render 服务。

## 规则摘要（实现逻辑）

1. 首次提交：校验手机号 → 若已满则失败并写入记录；若有名额则随机 90/10 → 成功计入名额。
2. 再次提交同一手机号：直接返回上次结果，不重复占名额、不重新抽奖。