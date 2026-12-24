const { chooseLocation } = require('../../utils/location');
const postApi = require('../../services/post');
const paymentApi = require('../../services/payment');
const app = getApp();

Page({
  data: {
    title: '',
    description: '',
    location: null,
    locationName: '',
    reward: 0,
    availablePoints: 0, balanceReady:false, today:'', lastDate:'',
    compensateRate: 0,
    deadlineDate: '',
    deadlineTime: '18:00',
    submitting: false,
  },

  onLoad() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const day = d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    this.setData({today:day(new Date()),deadlineDate:day(tomorrow),lastDate:day(new Date(Date.now()+7*86400000))});
    this.loadBalance();
  },

  loadBalance() {
    paymentApi.getBalance().then((res) => {
      this.setData({ availablePoints: Math.max(0,Number(res.data.availablePoints)||0), balanceReady:true });
    }).catch(() => {});
  },

  onChooseLocation() {
    chooseLocation().then((loc) => {
      this.setData({ location: { latitude: loc.latitude, longitude: loc.longitude }, locationName: loc.name || loc.address });
    }).catch(() => {});
  },

  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  onDescInput(e) { this.setData({ description: e.detail.value }); },
  onRewardInput(e) {
    let val = parseInt(e.detail.value) || 0;
    if (val > this.data.availablePoints) val = this.data.availablePoints;
    if (val < 0) val = 0;
    this.setData({ reward: val });
  },
  onDateChange(e) { this.setData({ deadlineDate: e.detail.value }); },
  onTimeChange(e) { this.setData({ deadlineTime: e.detail.value }); },
  onCompensateChange(e) { this.setData({ compensateRate: e.detail.value }); },

  onSubmit() {
    const { description, location, reward, deadlineDate, deadlineTime, compensateRate } = this.data;
    if (!description.trim()) return wx.showToast({ title: '请填写需求描述', icon: 'none' });
    if (!location) return wx.showToast({ title: '请选择地点', icon: 'none' });
    if (!deadlineDate || !deadlineTime) return wx.showToast({ title: '请选择截止时间', icon: 'none' });

    const deadline = new Date(`${deadlineDate}T${deadlineTime}:00`);
    if (this.data.submitting || this.confirming) return;
    const span=deadline.getTime()-Date.now();
    if(!Number.isFinite(span) || span<600000 || span>7*86400000)return wx.showToast({title:'截止时间须在10分钟至7天内',icon:'none'});
    if(!this.data.balanceReady){this.loadBalance();return wx.showToast({title:'正在刷新余额，请稍后再试',icon:'none'});}
    if(!reward || reward<1 || reward>this.data.availablePoints)return wx.showToast({title:'请设置可用范围内的悬赏积分',icon:'none'});

    this.confirming=true;
      wx.showModal({
        title: '确认发布',confirmColor:'#006957',complete:()=>{this.confirming=false;},
        content: `将冻结 ${reward} 积分作为悬赏，确认发布？`,
        success: (r) => { if (r.confirm) this._doCreate({ description, location, locationName: this.data.locationName, reward, deadline: deadline.toISOString(), compensateRate }); }
      });

  },

  _doCreate(data) {
    if(this.data.submitting)return;
    this.setData({ submitting: true });
    // 字段映射：前端字段 → 后端字段
    const payload = {
      title: (this.data.title || '').trim(),
      description: data.description,
      locationName: data.locationName,
      latitude: data.location.latitude,
      longitude: data.location.longitude,
      rewardAmount: data.reward,
      compensateRate: Number(data.compensateRate) || 0,
      deadline: data.deadline,
    };
    postApi.create(payload).then(() => {
      wx.showToast({ title: '发布成功' });
      setTimeout(() => wx.navigateBack(), 1500);
    }).catch(() => this.setData({ submitting: false }));
  }
});
