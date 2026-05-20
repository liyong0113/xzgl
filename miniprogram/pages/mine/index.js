const { request } = require('../../utils/request');
Page({
  data: { me: {} },
  onShow() {
    if (!wx.getStorageSync('token')) return wx.redirectTo({ url: '/pages/login/index' });
    this.load();
  },
  async load() { this.setData({ me: await request({ url: '/wx/me' }) }); },
  logout() {
    wx.clearStorageSync();
    wx.redirectTo({ url: '/pages/login/index' });
  }
});
