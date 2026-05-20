const { request } = require('../../utils/request');

Page({
  data: {
    phone: '',
    password: '',
    servicePhone: '400-000-0000'
  },
  onPhone(e) { this.setData({ phone: e.detail.value }); },
  onPassword(e) { this.setData({ password: e.detail.value }); },
  async login() {
    if (!this.data.phone || !this.data.password) {
      wx.showToast({ title: '请输入手机号和密码', icon: 'none' });
      return;
    }
    try {
      const data = await request({ url: '/auth/login', method: 'POST', data: { phone: this.data.phone, password: this.data.password } });
      if (data.user.role !== 'worker') {
        wx.showToast({ title: '管理员账号不能登录小程序', icon: 'none' });
        return;
      }
      wx.setStorageSync('token', data.token);
      wx.setStorageSync('user', data.user);
      wx.switchTab({ url: '/pages/home/index' });
    } catch (err) {}
  },
  goBooking() {
    wx.makePhoneCall({ phoneNumber: this.data.servicePhone });
  },
  callService() {
    wx.makePhoneCall({ phoneNumber: this.data.servicePhone });
  }
});
