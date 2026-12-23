# Piste Scout

今天哪些雪道开着，适不适合你的单板或双板？

**[打开看板](https://redcarpg.github.io/piste-scout/)** · [English](README.md)

Piste Scout 把雪场公布的信息（缆车、雪道、雪深、雪崩公报）和真实地形对在一起，算出每条雪道最陡的一段和最长的平路：单板能知道哪里要下来走，新手能知道哪条绿道藏着陡坡。

![Isola 2000 夜景：真实地形，适合的雪道是金色](docs/dashboard.jpg)

**目前是早期版本**，有命令行和本机看板，支持法国南阿尔卑斯的四家雪场：Isola 2000、Valberg、Auron、Serre Chevalier。计划中：发到手机的预警、第一人称雪道预览。

## 使用

需要 Node 22.18 或更高版本，不用编译，也不用安装依赖。

```
git clone https://github.com/RedCarpG/piste-scout
cd piste-scout
node src/cli.ts status
node src/cli.ts pistes isola-2000 --discipline snowboard --level advanced
node src/cli.ts crowd isola-2000 --lang zh
node src/cli.ts serve        # 看板：http://127.0.0.1:8765
```

看板显示真实的山，高度没有夸张。颜色只回答「该滑哪条」：金色适合你，红色是要避开的，其余是淡蓝，未开放的是虚线；也可以切到「按难度」，用绿蓝红黑上色。拖动旋转，滚轮缩放，点一条雪道看它的高度剖面。需要支持 WebGL 2 的浏览器，不加载其他网站的内容，只在本机能访问。

加 `--json` 输出 JSON。默认设置写在 `~/.piste-scout/config.json`，格式见英文说明。

## 公开网页

和本机看板相同，但没有后台程序：`src/` 的代码在你的浏览器里运行，直接读取 LiftRadar 和 Open-Meteo，每小时最多一次。open-piste 不允许其他网页直接读取，由定时任务每天保存四次。「今天实际」只记在你的浏览器里。仓库 60 天没有改动时，GitHub 会暂停定时任务，需要到 Actions 页重新打开。

## 使用前要知道

- **不是实时数据。** 来源一天只读几次，刚停的缆车仍会显示开放。每行都写了数据时间。
- **人流只是粗略估计。** 没有公开的排队数据，只按学校假期、周几、天气和缆车开放数加减分（`src/crowd.ts`），分值是暂定的，不含外国假期。滑完用 `crowd <雪场> --log busy` 记下实际情况，以后用来校准。
- **不能用来判断安全。** 雪崩等级只转述官方公报，以雪场的标志和工作人员为准。
- **判断标准是暂定的。** 坡度低于 5% 且连续 100 米以上算平路；新手的上限是最陡 50 米不超过 25%。都是估计值，没在雪上验证过。
- **坡度按夏天的地面算**，不含积雪。
- **不规划路线。** 标为 good 的雪道，也可能要先经过更难的雪道才能到。
- **对不上地图的雪道**标为 `unknown`，不猜。
- **Auron** 目前没有来源能读到的当天报告，看板能显示各条雪道适不适合你，但不知道哪些开放。

## 许可

代码：[MIT](LICENSE)。数据见 [DATA.md](DATA.md)，其中 `data/terrain/` 里的雪道为 ODbL。
