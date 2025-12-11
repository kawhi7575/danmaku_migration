# Bilibili Danmaku Migrator for Yinhuadm (B站弹幕迁移工具)

这是一个用于将 Bilibili 的弹幕迁移到 Yinhuadm (及其他潜在支持的网站) 的 Tampermonkey 用户脚本。它允许用户在观看视频时，搜索并加载 Bilibili 对应番剧的弹幕，并提供丰富的自定义设置和本地缓存功能。

## 功能特点

*   **弹幕迁移**: 支持通过关键词搜索 Bilibili 上的番剧或视频，并将弹幕加载到当前播放器。
*   **自动匹配**: 尝试根据当前页面标题自动搜索并匹配相关 Bilibili 视频。
*   **高度可配置**:
    *   **透明度**: 可调节弹幕透明度。
    *   **字体大小**: 可调节弹幕字体大小。
    *   **速度**: 可调节弹幕滚动速度。
    *   **显示区域**: 可控制弹幕在屏幕上的覆盖范围（防止遮挡字幕）。
    *   **时间偏移**: 支持手动微调弹幕时间轴（+/- 0.5秒），以解决音画不同步问题。
*   **设置持久化**: 自动保存您的偏好设置（透明度、大小等），下次访问自动应用。
*   **弹幕缓存**: 自动缓存已加载的弹幕数据，避免重复请求，节省流量并提升加载速度。
*   **界面友好**:
    *   提供可折叠、可拖拽的悬浮控制面板。
    *   清晰的状态提示，告知当前加载进度和缓存状态。
    *   支持手动输入关键词进行精确搜索。

## 安装说明

1.  安装浏览器扩展程序 **Tampermonkey** (油猴)。
    *   [Chrome Store](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
    *   [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd)
    *   [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/)
2.  创建一个新脚本，将 `danmaku_migration.js` 的内容复制进去并保存。

## 使用方法

### 1. 启动与界面

脚本安装后，在支持的网站播放视频时，页面右下角会出现一个悬浮控制面板。

![alt text](https://github.com/kawhi7575/danmaku_migration/blob/master/docs/pictures/image.png)

### 2. 搜索与加载弹幕

*   **自动搜索**: 脚本会自动尝试根据页面信息搜索。
*   **手动搜索**:
    1.  在面板的 "Search" 标签页中，输入番剧名称或关键词。
    2.  点击 "Search" 按钮。
    3.  在搜索结果中点击对应的视频标题。
    4.  如果视频包含多个分集，选择正确的分集（如 P1, P2...）。

![alt text](https://github.com/kawhi7575/danmaku_migration/blob/master/docs/pictures/image-2.png)

### 3. 调整设置

在 "Settings" 标签页中，您可以实时调整弹幕的显示效果：

*   **Opacity (透明度)**: 拖动滑块调整。
*   **Font Size (字体大小)**: 调整弹幕文字大小。
*   **Speed (速度)**: 调整弹幕飞行速度。
*   **Display Area (显示区域)**: 限制弹幕只在屏幕上方部分区域显示。

![alt text](https://github.com/kawhi7575/danmaku_migration/blob/master/docs/pictures/image3.png)

### 4. 弹幕同步

如果弹幕与视频画面不同步，可以使用面板底部的偏移控制：
*   **Offset -**: 弹幕提前 0.5 秒。
*   **Offset +**: 弹幕延后 0.5 秒。
*   当前偏移量会显示在中间。

### 5. 最小化

点击面板右上角的最小化按钮（或双击面板顶部区域），可以将面板收起为一个圆形图标，避免遮挡视线。再次点击图标即可恢复。

![alt text](https://github.com/kawhi7575/danmaku_migration/blob/master/docs/pictures/image4.png)

## 常见问题

*   **Q: 为什么搜索不到结果？**
    *   A: 尝试精简关键词，去掉无关的集数或后缀，只保留番剧核心名称。
*   **Q: 弹幕加载失败？**
    *   A: 可能是网络问题或 Bilibili API 限制，请稍后重试。
*   **Q: 缓存数据在哪里？**
    *   A: 缓存数据存储在 Tampermonkey 的本地存储中，有效期默认 2小时。

## 开发与贡献

欢迎提交 Issue 或 Pull Request 来改进此脚本。

## 许可证

MIT License
