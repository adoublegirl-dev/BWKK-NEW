const app = getApp();
const postApi = require('../../services/post');
const orderApi = require('../../services/order');
const urgentApi = require('../../services/urgent');
const { resolveAvatar, resolveImages } = require('../../utils/image');

const URGENT_STATUS_TEXT = {
  pending: '审核中',
  active: '加急中',
  rejected: '未通过',
  expired: '已过期',
};

Page({
  data: {
    id: '',
    post: null,
    actionType: 'idle',
    isOwner: false,
    myOrderId: '',
    countdown: '',
    submissions: [], myOrder: null, compare:false, replyLoading:false, replyFailed:false, confirming:false, accepting:false,
    loading: true,

    // 发帖人信息（后端返回在 user 里，不是 poster）
    posterName: '',
    posterAvatar: '',
    posterCredit: 100,

    // 加急
    urgentStatus: '',
    urgentStatusText: '',
    urgentRemain: '',
    urgentRejectReason: '',
    urgentOptions: urgentApi.URGENT_OPTIONS,
    urgentSheetShow: false,
    urgentMode: 'apply', // apply | extend
    selectedDuration: 0,
    urgentSubmitting: false,
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ id: options.id });
      this.loadDetail(options.id);
    }
    // 首次 onShow 紧跟在 onLoad 后面，不用重复拉
    this._skipNextShow = true;
  },

  /**
   * 从提交页、图片预览等页面返回时会触发
   * 需要重新拉详情，否则按钮和状态还停留在进入时的样子
   */
  onShow() {
    if (this._skipNextShow) {
      this._skipNextShow = false;
      return;
    }
    if (this.data.id && !this.data.loading) {
      this.loadDetail(this.data.id);
    }
  },

  onUnload() {
    if (this._timer) clearInterval(this._timer);
    if (this._urgentTimer) clearInterval(this._urgentTimer);
  },

  loadDetail(id) {
    this.setData({ loading: true });
    postApi.getDetail(id).then((res) => {
      const post = res.data;
      // 双保险：userId 为空时从 userInfo 里取
      const myId = app.globalData.userId
        || (app.globalData.userInfo && app.globalData.userInfo.id)
        || '';
      const isOwner = !!myId && post.userId === myId;
      const u = post.user || {};

      let actionType = 'idle';
      let myOrderId = '';
      let myOrder = null;
      if (isOwner) {
        actionType = 'owner';
        this.loadSubmissions(id);
      } else if (myId) {
        // 详情接口不返回 myOrderStatus，从 orders 里找自己那条
        const foundOrder = (post.orders || []).find((o) => o.userId === myId);
        if (foundOrder) {
          myOrderId = foundOrder.id;
          let images = [];
          try {
            images = Array.isArray(foundOrder.images) ? foundOrder.images : JSON.parse(foundOrder.images || '[]');
          } catch (e) {}
          myOrder = { ...foundOrder, images: resolveImages(Array.isArray(images) ? images : []) };
          if (foundOrder.status === 'accepted') actionType = 'accepted';
          else if (foundOrder.status === 'submitted') actionType = 'submitted';
          else if (foundOrder.status === 'selected') actionType = 'selected';
          else if (foundOrder.status === 'rejected') actionType = 'rejected';
          else if (foundOrder.status === 'expired') actionType = 'expired';
        }
      }

      this.setData({
        post,
        actionType,
        isOwner,
        myOrderId,
        myOrder,
        deadlineText:this.formatTime(post.deadline),
        posterName: u.nickname || '用户',
        posterAvatar: resolveAvatar(u.avatarUrl),
        posterCredit: u.posterCredit != null ? u.posterCredit : 100,
        loading: false,
      });
      this._startCountdown(post.deadline);
      if (isOwner) this.loadUrgentStatus(id);
    }).catch(() => this.setData({ loading: false }));
  },

  // ==================== 加急 ====================

  loadUrgentStatus(id) {
    urgentApi.getStatus(id)
      .then((res) => {
        const d = res.data || {};
        this.setData({
          urgentStatus: d.status || '',
          urgentStatusText: URGENT_STATUS_TEXT[d.status] || '',
          urgentRejectReason: d.rejectReason || '',
        });
        this._updateRemain(d.expiresAt);
      })
      .catch(() => {
        // 没有加急记录时后端会返回空，这里用详情里的字段兜底
        const p = this.data.post;
        if (p && p.urgentStatus) {
          this.setData({
            urgentStatus: p.urgentStatus,
            urgentStatusText: URGENT_STATUS_TEXT[p.urgentStatus] || '',
            urgentRejectReason: p.urgentRejectReason || '',
          });
          this._updateRemain(p.urgentExpiresAt);
        }
      });
  },

  _updateRemain(expiresAt) {
    if (this._urgentTimer) clearInterval(this._urgentTimer);
    if (!expiresAt) {
      this.setData({ urgentRemain: '' });
      return;
    }
    const tick = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        this.setData({ urgentRemain: '已结束', urgentStatusText: '已过期' });
        clearInterval(this._urgentTimer);
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      this.setData({ urgentRemain: h > 0 ? `${h} 小时 ${m} 分` : `${m} 分钟` });
    };
    tick();
    this._urgentTimer = setInterval(tick, 60000);
  },

  onOpenUrgentSheet(e) {
    const mode = (e && e.currentTarget && e.currentTarget.dataset.mode) || 'apply';
    this.setData({ urgentSheetShow: true, urgentMode: mode, selectedDuration: 0 });
  },

  onCloseUrgentSheet() {
    this.setData({ urgentSheetShow: false });
  },

  onSelectDuration(e) {
    const duration = Number(e.currentTarget.dataset.duration);
    this.setData({ selectedDuration: duration });
  },

  onSheetStop() {
    // 阻止冒泡，点内容区不关闭弹层
  },

  onSubmitUrgent() {
    const duration = this.data.selectedDuration;
    if (!duration) {
      wx.showToast({ title: '请选择加急时长', icon: 'none' });
      return;
    }
    if (this.data.urgentSubmitting) return;

    const opt = this.data.urgentOptions.find((o) => o.duration === duration);
    const costText = opt ? `${opt.cost} 积分` : '';
    const actionText = this.data.urgentMode === 'extend' ? '追加' : '申请';

    wx.showModal({
      title: `确认${actionText}加急`,
      content: `${actionText} ${opt.label}，消耗 ${costText}。${this.data.urgentMode === 'apply' ? '提交后等待审核，通过才会生效。' : ''}`,
      confirmText: `确认${actionText}`,
      confirmColor: '#006957',
      success: (r) => {
        if (r.confirm) this.doSubmitUrgent(duration);
      },
    });
  },

  doSubmitUrgent(duration) {
    this.setData({ urgentSubmitting: true });
    wx.showLoading({ title: '提交中...', mask: true });

    const req = this.data.urgentMode === 'extend'
      ? urgentApi.extend(this.data.id, duration)
      : urgentApi.apply(this.data.id, duration);

    req
      .then(() => {
        wx.hideLoading();
        wx.showToast({
          title: this.data.urgentMode === 'extend' ? '已追加' : '已提交申请',
          icon: 'success',
        });
        this.setData({ urgentSheetShow: false, urgentSubmitting: false });
        this.loadDetail(this.data.id);
      })
      .catch(() => {
        wx.hideLoading();
        this.setData({ urgentSubmitting: false });
      });
  },

  // ==================== 原有逻辑 ====================

  toggleCompare(){this.setData({compare:!this.data.compare});},
  reloadReplies(){if(this.data.isOwner)this.loadSubmissions(this.data.id);},
  viewReplies(){
    this.reloadReplies();
    wx.pageScrollTo({selector:'#replies',duration:250});
  },
  loadSubmissions(id) {
    const version=this.replyVersion=(this.replyVersion||0)+1;
    this.setData({replyLoading:true,replyFailed:false});
    orderApi.getSubmissions(id)
      .then((res) => {
        if(version!==this.replyVersion)return;
        const raw = Array.isArray(res.data) ? res.data : [];
        const submissions = raw.map((s) => {
          let imgs = [];
          if (Array.isArray(s.images)) {
            imgs = s.images;
          } else if (typeof s.images === 'string' && s.images) {
            try {
              const parsed = JSON.parse(s.images);
              if (Array.isArray(parsed)) imgs = parsed;
            } catch (e) {
              imgs = [];
            }
          }
          const u = s.user || {};
          return {
            ...s,
            orderId: s.id,
            time: (s.submittedAt ? this.formatTime(s.submittedAt) : ''),
            doerName: u.nickname || '接单人',
            doerAvatar: resolveAvatar(u.avatarUrl),
            images: resolveImages(imgs),
            statusText: s.status === 'selected' ? '已选中' : s.status === 'rejected' ? '未选中' : '待确认',
          };
        });
        postApi.viewSubmissions(id).catch(() => {});
        submissions.sort((a,b)=>Number(b.status==='selected')-Number(a.status==='selected'));
        this.setData({ submissions,replyLoading:false,hasChoice:submissions.some(x=>x.status==='selected') });
      })
      .catch(() => {if(version===this.replyVersion)this.setData({replyLoading:false,replyFailed:true});});
  },

  formatTime(t){
    const d=new Date(t),pad=n=>String(n).padStart(2,'0');
    return isNaN(d.getTime())?'':(d.getMonth()+1)+'月'+d.getDate()+'日 '+pad(d.getHours())+':'+pad(d.getMinutes());
  },
  _startCountdown(deadline) {
    if (!deadline) return;
    if (this._timer) clearInterval(this._timer);
    const update = () => {
      const diff = new Date(deadline).getTime() - Date.now();
      if (diff <= 0) { this.setData({ countdown: '已截止' }); clearInterval(this._timer); return; }
      const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000);
      this.setData({ countdown: h > 0 ? `${h}时${m}分` : `${m}分钟` });
    };
    update();
    this._timer = setInterval(update, 60000);
  },

  onAccept() {
    if(this.data.accepting || this.data.myOrderId || this.data.actionType!=='idle')return;
    this.setData({accepting:true});
    orderApi.accept(this.data.id).then(() => {
      wx.showToast({ title: '接单成功' });
      this.setData({ actionType: 'accepted' });
      this.loadDetail(this.data.id);
    }).catch(()=>{}).finally(()=>this.setData({accepting:false}));
  },

  onGoSubmit() {
    const { myOrderId, id } = this.data;
    if (!myOrderId) {
      wx.showToast({ title: '没找到你的接单记录', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: `/pages/submit-task/submit-task?orderId=${myOrderId}&postId=${id}`,
    });
  },

  previewImage(e) {
    const { urls, current } = e.currentTarget.dataset;
    if (!urls || !urls.length) return;
    wx.previewImage({ current, urls });
  },

  onConfirm(e) {
    const {isOwner,post,submissions,confirming,hasChoice}=this.data;
    const row=submissions.find(s=>s.orderId===e.currentTarget.dataset.orderid);
    if(!isOwner || !row || row.status!=='submitted' || confirming || hasChoice || post.status!=='active')return;
    this.setData({confirming:true});
    wx.showModal({title:'确认采纳这份回复？',content:'将选中「'+row.doerName+'」的回复。其他回复将不再入选，操作不可撤销。',confirmText:'确认采纳',confirmColor:'#006957',
      success:r=>{
        if(!r.confirm){this.setData({confirming:false});return;}
        orderApi.confirm(row.orderId).then(()=>{
          this.setData({hasChoice:true});
          wx.showToast({title:'已采纳回复',icon:'success'});
          this.loadDetail(this.data.id);
        }).catch(()=>{}).finally(()=>this.setData({confirming:false}));
      },fail:()=>this.setData({confirming:false})});
  },
  onShareAppMessage() {
    return { title: this.data.post?.title || '帮我看看', path: '/pages/post-detail/post-detail?id=' + this.data.id };
  }
});
