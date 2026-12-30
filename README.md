# 四姑娘山 · 中国山岳三维志 ｜ Mount Siguniang

**[在线游览 · Live tour ↗](https://ironadd.github.io/siguniangshan-3d/)**　·　[模型下载 · Blender + GLB](https://github.com/ironadd/siguniangshan-3d/releases/latest/download/siguniangshan-3d-models.zip)　·　[山河入境 · Explore China in 3D](https://ironadd.github.io/)

在猫鼻梁看四峰并立，循栈道穿过双桥沟、长坪沟与海子沟。<br>
[Compare the four summits from Maobiliang](https://ironadd.github.io/siguniangshan-3d/#maobiliang/walk/1/0) above the prayer flags. Descend into Shuangqiao Valley for the larch forest and lakeside boardwalks.

[![从猫鼻梁的经幡与石垒前眺望四峰，场景渲染](docs/preview.jpg)](https://ironadd.github.io/siguniangshan-3d/)

[地形数据许可](public/DATA.txt)

从猫鼻梁向东北看，石垒上的彩幡后面是四座山峰。左侧的幺妹峰最高，岩壁上有向下延伸的雪沟。往右看，三峰、二峰和大峰逐渐降低。沿双桥沟进入落叶松林，可以从白塔旁的栈道走到草甸，在四姑娜措看伸出水面的枯树。长坪沟的木道经过斯古拉寺，沿溪流通往枯树滩。海子沟的锅庄坪又能从另一侧看到山脊。

这个 Three.js 场景有 24 个观察机位和 7 段独立步道。可以切换晴昼、晨光、晚霞与月夜，控制云量、积雪、动画和画质。高画质下，四个海子共用一台反射相机，切换水域或光照时重新记录山体倒影。

## 七段步道

|路线|模型长度|沿途所见|
|---|---:|---|
|[猫鼻梁](https://ironadd.github.io/siguniangshan-3d/#maobiliang/walk/1/0)|211 米|经幡、石垒、题石与观景台石栏|
|[双桥沟 · 红杉林](https://ironadd.github.io/siguniangshan-3d/#larch/walk/2/0)|607 米|从林间入口经过木阶与弯道，走向雪山下的林缘|
|[双桥沟 · 布达拉峰白塔](https://ironadd.github.io/siguniangshan-3d/#stupa/walk/3/0)|342 米|从公路西侧走到白塔下，沿环形栈桥绕过经幡|
|[双桥沟 · 四姑娜措](https://ironadd.github.io/siguniangshan-3d/#siguna/walk/4/0)|520 米|南岸木桥、没入水里的枯木、东岸湖湾及北岸林地|
|[长坪沟 · 斯古拉寺至枯树滩](https://ironadd.github.io/siguniangshan-3d/#temple/walk/5/0)|3,530 米|寺前转经筒、林间石阶、溪谷栈道与枯树滩|
|[海子沟 · 锅庄坪](https://ironadd.github.io/siguniangshan-3d/#guozhuang/walk/6/0)|622 米|林缘栈道、草坡与朝山坪远眺|
|[长坪沟 · 木骡子](https://ironadd.github.io/siguniangshan-3d/#muluozi/walk/7/0)|604 米|谷地牧场、牦牛群、浅溪与雪峰西侧|

点底栏选择机位，左右方向键切换。鼠标或单指拖动环顾，滚轮或双指缩放。按 H 收起界面。「巡游」会依次展示各处风景。

进入「徒步」后可以选站、拖动高程图、展开路线图或开启自动前行。按 W 和 S 前后移动、A 和 D 小幅横移、Shift 加速、Esc 退出。手机可使用屏幕箭头。沿途可复制地址，从相近里程继续。扬声器控制程序合成的环境声，默认关闭。

## 本地运行和模型导出

推荐 Node.js 22、npm 与支持 WebGL 2 的浏览器。导出中文匾额需要本地中文字体。

```sh
npm ci
npm run dev
npm test
npm run build
npm run export
blender -b --factory-startup -P tools/blender_scene.py -- --glb exports/siguniangshan-3d.glb
```

- 网站由 `dist/` 发布。网页直接载入高程和程序纹理，动态生成场景，无须下载 GLB。手机默认降低渲染分辨率。
- `tools/export.mjs` 生成 `exports/siguniangshan-3d.glb`，包含约 36.86 公里见方的区域、内嵌材质和相机。远景植被经过简化，平面树冠在导出时换为实体几何。
- `tools/blender_scene.py` 面向 Blender 5.3。脚本设置晴昼天空、山体高度着色与大气透视，打包纹理并保存 .blend 和 JPG。只预览构图可追加 `--samples 16 --width 1280 --preview-only`。移动、光照切换、体积云与水波动画由网页提供。
- `npm test` 检查地形、机位、路线里程、相机转场、网格索引和地表物嵌入深度。每 5 厘米检查步道与地表、障碍物的净空，另在中线和两侧以膝、胸、眼三种高度对场景三角网格采样。测试范围限于设定路线及相机转场，自由观察时仍可能遇到遮挡。

## 地形与重建范围

原点在北纬 31.105°、东经 102.848°。单位为米，X 向东、Z 向南、Y 向上，Y 为零时海拔为 3,500 米。Copernicus DEM GLO-30 经过局部平面投影，重采样为 1,537 × 1,537 个间距 24 米的高程点。网页与 Blender 外围覆盖约 36.86 公里见方的区域。仓库内已含派生数据。安装 NumPy、Pillow、SciPy 后，可以依次执行 `python tools/terrain.py` 与 `python tools/shade.py` 重新生成高程和山体遮蔽图。

景区最新发布的幺妹峰海拔为 6,247.8 米。模型按该数值校正峰尖，参考照片补出西南壁的左肩、岩肋与雪沟，另将三峰、二峰、大峰的峰尖校至 5,355、5,276 和 5,025 米。地形经局部整形，以容纳台地、栈道、溪流及湖床。山体细节、植被季相、湖岸、寺院和道路均为艺术化重建，冰雪线和日照效果不对应特定日期。

机位和徒步段只选取部分景点，里程以模型中路径的三维弧长为准。幺妹峰、布达拉峰、大海子与花海子等机位仅供观察。场景未设置登顶路线。此项目使用 AI 辅助编程与建模，供学习和浏览，不能用于导航、测绘、登山决策或冰川监测。

## 资料与照片参考

- [景区端午游览指引](https://www.sgns.cn/info/weichat/4749-2022-06-01-02-04-24)、[四姑娘山地质公园游览线路](https://www.sgnsgeopark.cn/guideline/methods)和[景区推荐路线](https://www.sgns.cn/play/line)用于核对三沟的景点顺序、栈道与游览方式。
- [景区发布的幺妹峰高程](https://www.sgns.cn/info/news/6486-2026-04-17-02-31-20)与[四峰资料](https://www.sgns.cn/info/news/6076-2024-09-13-08-44-38)用于核对四座山峰的海拔。
- [南麂土著的猫鼻梁和长坪沟远眺组图](https://k.sina.cn/article_1966327084_p7533c52c00100unpg.html)用于观察幺妹峰的肩部转折、四峰剪影与观景点石垒。[双桥沟、长坪沟实景图集](https://jimho55.pixnet.net/blog/posts/10349402258)用于对照白塔层次、木道、落叶松与湖中枯木。[布达拉峰与草甸游记](https://you.ctrip.com/travels/danba704/4119947.html)用于核对白塔与公路的相对位置和牦牛牧场风貌。
- 位置参考 [OpenStreetMap](https://www.openstreetmap.org/#map=12/31.105/102.848)，© OpenStreetMap 贡献者。实景照片只用于观察和比对，未收入项目或制成贴图。

## 许可

原创代码与自建模型采用 [MIT](LICENSE)。Three.js 许可见 [THREE-LICENSE.txt](public/THREE-LICENSE.txt)。高程数据和含有地形的模型适用 [Copernicus 数据条款](public/DATA.txt)，再分发时请保留数据来源、许可和免责说明。

## 下一站 · Where to next?

<table>
<tr>
<td align="center" width="33%"><a href="https://ironadd.github.io/daocheng-yading-3d/"><img width="235" src="https://raw.githubusercontent.com/ironadd/ironadd.github.io/main/assets/daocheng-yading.webp" alt="稻城亚丁 · Daocheng Yading"><br><strong>稻城亚丁</strong><br><sub>Daocheng Yading</sub></a><br><a href="https://github.com/ironadd/daocheng-yading-3d">源码 · Code</a></td>
<td align="center" width="33%"><a href="https://ironadd.github.io/gonggashan-3d/"><img width="235" src="https://raw.githubusercontent.com/ironadd/ironadd.github.io/main/assets/gonggashan.webp" alt="贡嘎山 · Mount Gongga"><br><strong>贡嘎山</strong><br><sub>Mount Gongga</sub></a><br><a href="https://github.com/ironadd/gonggashan-3d">源码 · Code</a></td>
<td align="center" width="33%"><a href="https://ironadd.github.io/jiuzhaigou-3d/"><img width="235" src="https://raw.githubusercontent.com/ironadd/ironadd.github.io/main/assets/jiuzhaigou.webp" alt="九寨沟 · Jiuzhaigou"><br><strong>九寨沟</strong><br><sub>Jiuzhaigou</sub></a><br><a href="https://github.com/ironadd/jiuzhaigou-3d">源码 · Code</a></td>
</tr>
</table>

**[山河入境 · 数字中国 3D 山河](https://ironadd.github.io/)**　·　[查找游线 · Find a route](https://ironadd.github.io/#routes)　·　[系列索引 · All 35 projects](https://github.com/ironadd/ironadd.github.io)

---

**[访问统计说明 · Privacy](https://ironadd.github.io/privacy.html)**　官方演示页只按日期和项目汇总浏览次数，不设置统计 Cookie。自行部署的副本不会上报。

The official demo counts page views by day and project. No analytics cookies. Self-hosted copies do not report.
