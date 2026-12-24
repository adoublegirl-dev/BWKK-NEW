function currentRoute() {
  const stack = getCurrentPages();
  const page = stack[stack.length - 1];
  return page && page.route;
}

Component({
  data: {
    selected: '',
    items: [
      { key: 'home', name: '广场', page: 'index' },
      { key: 'orders', name: '接单', page: 'my-orders' },
      { key: 'create', name: '发布', page: 'post-create', push: true },
      { key: 'shop', name: '商城', page: 'shop' },
      { key: 'profile', name: '我的', page: 'profile' }
    ]
  },
  lifetimes: {
    ready() { this.sync(); }
  },
  methods: {
    sync(route) {
      const path = route || currentRoute();
      const tab = this.data.items.find(item => !item.push && path === 'pages/' + item.page + '/' + item.page);
      if (tab && this.data.selected !== tab.key) this.setData({ selected: tab.key });
    },
    go(e) {
      const item = this.data.items[e.currentTarget.dataset.i];
      if (!item || this.busy) return;
      const path = 'pages/' + item.page + '/' + item.page;
      // 每个 tab 都有自己的组件实例。高亮只管显示，不作为拦截跳转的依据。
      if (!item.push && currentRoute() === path) {
        this.sync(path);
        wx.pageScrollTo({ scrollTop: 0, duration: 220 });
        return;
      }
      this.busy = true;
      const options = {
        url: '/' + path,
        fail: () => wx.showToast({ title: '页面切换失败，请重试', icon: 'none' }),
        complete: () => { this.busy = false; }
      };
      if (item.push) wx.navigateTo(options);
      else wx.switchTab(options);
    }
  }
});
