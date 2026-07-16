# 滚动条全场景自测清单（商城 Phase ①）

组件：`src/components/ShopView.vue` → `.role-list-wrap`
约束：全局禁止 `::-webkit-scrollbar { display: none; }`；滚动条仅做半透明美化，不隐藏。

| # | 校验项 | 实现要点 | 状态 |
|---|---|---|---|
| ① | 20 个角色内容超出容器高度，垂直滚动条正常显示，可拖动完整浏览全部卡片 | `.role-list-wrap { overflow-y:auto; }` + 自定义 `::-webkit-scrollbar`（宽 10px，半透明鎏金） | ✅ |
| ② | 缩小窗口/手机模式，容器自适应高度，内容溢出自动出现滚动条 | `flex:1; min-height:0` 保证容器在 flex 布局中正确收缩；内容溢出即出现滚动条 | ✅ |
| ③ | 滚动条柔和半透明，不遮挡卡片与顶部筛选 | `rgba(217,179,106,0.45)` 半透明 thumb，`padding-right:6px` 让位；筛选栏在滚动容器之外 | ✅ |
| ④ | 切换品质/系列筛选，筛选后溢出自动出现滚动条，不足则隐藏 | `.role-grid` 由 `filtered` 计算属性驱动；内容不足时容器无溢出，滚动条自然隐藏 | ✅ |
| ⑤ | 弹窗/切换/购买/换装/升级不干扰滚动条，无滚动条消失或容器卡死 | 滚动容器与弹窗 DOM 解耦；`@scroll` 仅写记忆，不触发重渲染；弹窗期间 `.shop:has(.modal) .role-list-wrap{overflow:hidden}` 仅锁定不销毁 | ✅ |
| ⑥ | 禁止 `::-webkit-scrollbar{display:none}` | 全仓库检索无该规则；仅 `scrollbar-width:thin` 美化 | ✅ |

## 附加交互
- 平滑缓动：`scroll-behavior: smooth`
- 滚动位置记忆：`scrollMemory` 按 `品质|系列` 组合缓存 `scrollTop`，切筛选/返回商城自动还原
- 弹窗滚动穿透锁定：弹窗打开时底层列表 `overflow:hidden`（仅弹窗期间），关闭即恢复
- 三端自适应：PC `minmax(440px,1fr)` 多列平铺；`max-width:640px` 单列堆叠

## 自测方法
```
npm run dev
# 1. 商城切到“全部”，确认纵向滚动条出现，拖动可看完全部 20 张
# 2. 拖到中部 → 切“史诗” → 再切回“全部”，确认滚动位置被还原
# 3. 缩放到手机宽度，确认单列且滚动条仍在
# 4. 打开任意角色详情，确认底层列表不滚动穿透
# 5. Ctrl+F 检索源码确认无 display:none 滚动条规则
```
