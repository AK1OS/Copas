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
