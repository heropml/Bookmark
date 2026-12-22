// 模块已按依赖顺序加载；事件绑定和启动操作统一在这里执行。
initPreferences();
initOrganizer();
initNavigation();
initBookmarks();
initLibrary();
initCategoryArrangement();
const recordVisit = initBookmarkVisits(() => {
  if (state.q.trim()) render();
});
initBookmarkMenu(recordVisit, initBookmarkEditor());
initWindowState();
initPointerEffects();
initAppearance();
initAppearancePresets();
initAdvanced();
initWallpaper();
initLayoutDensity();
initSearchShortcuts();
initWeatherControls();
initUpdate();
initBookmarkSync();
initEffects();
initClock();
initWeatherRefresh();
if (!ITEMS.length) {
  document.getElementById("main").innerHTML = '<div class="empty">暂无书签数据</div>';
} else {
  render();
}
