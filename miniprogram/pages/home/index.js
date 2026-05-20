const { request } = require('../../utils/request');

Page({
  data: { me: {}, latest: null, month: '', statusText: { published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放' } },
  onShow() {
    if (!wx.getStorageSync('token')) return wx.redirectTo({ url: '/pages/login/index' });
    this.load();
  },
  async load() {
    const d = new Date();
    this.setData({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` });
    const me = await request({ url: '/wx/me' });
    const salaries = await request({ url: '/wx/my-salaries' });
    this.setData({ me, latest: salaries[0] || null });
  },
  goSalary() { wx.switchTab({ url: '/pages/salary/list/index' }); }
});
