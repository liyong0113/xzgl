const { request } = require('../../../utils/request');
Page({
  data: { rows: [], statusText: { published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放' } },
  onShow() {
    if (!wx.getStorageSync('token')) return wx.redirectTo({ url: '/pages/login/index' });
    this.load();
  },
  async load() {
    const rows = await request({ url: '/wx/my-salaries' });
    this.setData({ rows });
  },
  open(e) { wx.navigateTo({ url: `/pages/salary/detail/index?id=${e.currentTarget.dataset.id}` }); }
});
