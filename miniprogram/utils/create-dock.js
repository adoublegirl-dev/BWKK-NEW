const postApi = require('../services/post');
const orderApi = require('../services/order');

function currentRoute() {
  const stack = getCurrentPages();
  const page = stack[stack.length - 1];
  return page && page.route;
}

// 微信的主 Tab 和普通页面各用独立组件实例，共享同一套路由和点击逻辑。
module.exports = function createDock(section = '') {
  return {
    data: {
      selected: section,
      badges: { orders: 0, profile: 0 },
      items: [
        { key: 'home', name: '广场', page: 'index' },
        { key: 'orders', name: '接单', page: 'my-orders' },
        { key: 'create', name: '发布', page: 'post-create', push: true },
        { key: 'shop', name: '商城', page: 'shop' },
        { key: 'profile', name: '我的', page: 'profile' }
      ]
    },
    lifetimes: {
      ready() { this.sync(); this.refreshBadges(); }
    },
    pageLifetimes: {
      show() { this.busy = false; this.sync(); this.refreshBadges(); }
    },
    methods: {
      refreshBadges() {
        const app = getApp();
        if (!app || !app.globalData || !app.globalData.token) {
          if (this.data.badges.orders || this.data.badges.profile) this.setData({ badges: { orders: 0, profile: 0 } });
          return;
        }
        Promise.all([
          postApi.getBadges().catch(() => ({ data: {} })),
          orderApi.getBadges().catch(() => ({ data: {} })),
        ]).then(([postRes, orderRes]) => {
          const postData = (postRes && postRes.data) || {};
          const orderData = (orderRes && orderRes.data) || {};
          // 接单角标只在接单结果产生后显示；发帖角标只统计新提交
          const resultCount = orderData.resultCount != null ? orderData.resultCount : orderData.newSelectedCount;
          const orders = resultCount != null
            ? (Number(resultCount) || 0)
            : (orderData.hasRedDot ? 1 : 0);
          const badges = {
            profile: Number(postData.unreadSubmissions) || 0,
            orders,
          };
          if (badges.profile !== this.data.badges.profile || badges.orders !== this.data.badges.orders) {
            this.setData({ badges });
          }
        }).catch(() => {});
      },
      sync(route) {
        // 普通页面保留所属栏目的高亮，点击该栏目仍会回到真正的 Tab 首页。
        if (section) return;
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
  };
};
