# Piste Scout

今天哪些雪道开着，适不适合你的单板或双板？

[English](README.md)

Piste Scout 把雪场公布的信息（缆车、雪道、雪深、雪崩公报）和真实地形对在一起，算出每条雪道最陡的一段和最长的平路：单板能知道哪里要下来走，新手能知道哪条绿道藏着陡坡。

**目前是早期版本**，只有命令行，支持法国南阿尔卑斯的四家雪场：Isola 2000、Valberg、Auron、Serre Chevalier。计划中：网页看板、预警、3D 地形和雪道预览。

## 使用

需要 Node 22.18 或更高版本，不用编译，没有运行时依赖。

```
git clone https://github.com/RedCarpG/piste-scout
cd piste-scout
node src/cli.ts status
node src/cli.ts pistes isola-2000 --discipline snowboard --level advanced
```

加 `--json` 输出 JSON。默认设置写在 `~/.piste-scout/config.json`，格式见英文说明。

## 使用前要知道

- **不是实时数据。** 来源一天只读几次，刚停的缆车仍会显示开放。每行都写了数据时间。
- **不能用来判断安全。** 雪崩等级只转述官方公报，以雪场的标志和工作人员为准。
- **判断标准是暂定的。** 坡度低于 5% 且连续 100 米以上算平路；新手的上限是最陡 50 米不超过 25%。都是估计值，没在雪上验证过。
- **坡度按夏天的地面算**，不含积雪。
- **不规划路线。** 标为 good 的雪道，也可能要先经过更难的雪道才能到。
- **对不上地图的雪道**标为 `unknown`，不猜。
- **Auron** 目前没有来源能读到的当天报告，只有雪崩公报和天气。

## 许可

代码：[MIT](LICENSE)。数据见 [DATA.md](DATA.md)，其中 `data/terrain/` 为 ODbL。
