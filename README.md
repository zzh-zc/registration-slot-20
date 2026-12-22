# 活动报名链接（20 名额）

用浏览器 / App 打开链接即可报名：

- **20 个成功名额**，报满后新来的姓名记为失败（仍占「已参与」一次）
- **每个姓名只能提交一次**（服务端 SQLite 持久化；浏览器 `localStorage` 防止同一浏览器重复点）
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
| `STATS_TOKEN` | `changeme` | 统计页口令（务必修改） |

## 页面地址（H5，适合 App / 微信内打开）

| 页面 | 路径 | 说明 |
|------|------|------|
| 报名 | `/` | 参与者填写姓名 |
| 统计 | `/admin.html` | 组织者输入 `STATS_TOKEN` 查看成功名单与人数 |

统计接口：`GET /api/stats`，请求头 `X-Stats-Token: 你的口令`。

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

## 名额是不是所有人共用？

**是。** 成功人数、剩余名额都存在**服务器**的 SQLite 里，只要大家都打开**同一个报名链接**（同一个 Render / 隧道地址），就会看到同一份剩余数；有人报名成功，别人页面会在几秒内自动变少。

不会共用的情况（需注意）：

- 有人打开的是 `localhost`，有人打开的是公网链接 → 两套库，互不相干。
- 只打开了 GitHub Pages 静态页、没有连到正在跑 `server.js` 的地址 → 接口不可用或不是同一份数据。
- 多实例部署且没有共享数据库（不要用无盘的多副本跑 SQLite）。

## 规则摘要（实现逻辑）

1. 首次提交：校验姓名 → 若已满则失败并写入记录；若有名额则随机 90/10 → 成功计入名额。
2. 再次提交同一姓名：直接返回上次结果，不重复占名额、不重新抽奖。