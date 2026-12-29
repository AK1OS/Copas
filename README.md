# Copas

代码片段管理器。

## 克隆

```bash
git clone git@github.com:AK1OS/Copas.git
cd Copas
```

## 安装依赖

```bash
npm install
```

Electron 二进制较大（约 210MB），国内网络建议走镜像：

```bash
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npm install --registry=https://registry.npmmirror.com
```

## 使用

启动：

```bash
npm start
```

或者直接双击 `Copas.bat`（无控制台窗口）。

### 界面

- **左侧目录栏**：常用命令（默认）、未分类，以及自定义目录。点 `+` 新建目录。
- **右侧命令区**：点某条命令即复制到剪贴板。
- **搜索框**：在当前目录内搜索。
- **右键命令**：编辑 / 移动到目录 / 删除。
- **顶部 `+ ADD`**：新建命令片段。
- **🌙 按钮**：切换暗色模式。
- **Alt+C**：显示 / 隐藏窗口（全局快捷键）。窗口关闭后最小化到托盘。

数据存在本地 `localStorage`，Windows 下的位置是
`C:\Users\<用户名>\AppData\Roaming\Copas`。

## 数据备份与恢复

`data/snippets.json` 是代码片段 + 目录的备份（共 103 条，17 个目录）。
数据放在 `localStorage` 里，不在仓库里，所以本地数据丢失时按下面的方法恢复。

### 恢复

1. 启动 dev 模式（会自动打开 DevTools 控制台）：

   ```bash
   npm run dev
   ```

2. 在 DevTools 的 Console 里粘贴 `data/restore-console.js` 的全部内容，回车。
3. 页面会自动刷新，数据就回来了。

> 也可以在 Copas 窗口按 `Ctrl+Shift+I` 打开 DevTools 再粘贴
> （DevTools 默认是停靠的，切到 Console 标签即可）。

### 重新备份（数据有更新后）

`data/snippets.json` 的内容来自运行时的 `localStorage`。要重新导出：

1. 打开 DevTools 控制台，执行：

   ```js
   copy(localStorage.getItem('snippets'))
   ```

   然后粘贴到 `data/snippets.json`（默认就是一整段 JSON，不需要格式化）。

