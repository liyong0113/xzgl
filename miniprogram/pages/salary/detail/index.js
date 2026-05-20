const { request } = require('../../../utils/request');

Page({
  data: { id: '', salary: null, statusText: { published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放' } },
  onLoad(options) { this.setData({ id: options.id }); },
  onShow() { this.load(); },
  async load() {
    const salary = await request({ url: `/wx/my-salaries/${this.data.id}` });
    this.setData({ salary });
  },
  confirmSalary() {
    wx.showModal({
      title: '确认薪资',
      content: '确认本月薪资无误？',
      success: async (res) => {
        if (!res.confirm) return;
        await request({ url: `/wx/my-salaries/${this.data.id}/confirm`, method: 'POST' });
        wx.showToast({ title: '已确认' });
        this.load();
      }
    });
  },
  feedback() {
    wx.showModal({
      title: '薪资疑问',
      editable: true,
      placeholderText: '请填写需要核对的问题',
      success: async (res) => {
        if (!res.confirm || !res.content) return;
        await request({ url: `/wx/my-salaries/${this.data.id}/feedback`, method: 'POST', data: { feedback: res.content } });
        wx.showToast({ title: '已提交' });
        this.load();
      }
    });
  }
});
