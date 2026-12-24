const app = getApp();
const postApi = require('../../services/post');
const rotation = require('../../services/rotation');
const urgent = require('../../services/urgent');
const { getCurrentLocation, chooseLocation, getDistance, formatDistance } = require('../../utils/location');
const { resolveImage, resolveAvatar } = require('../../utils/image');
const guideKey = 'bwkk.guide.v2';
const live = a => !(a.endTime || a.expiresAt) || Date.parse(a.endTime || a.expiresAt) > Date.now();
const pageSize = 12;
const steps = list => list.map(([icon,label,description])=>({icon,label,description}));
function timeLabel(p) {
  const left = Math.ceil((Date.parse(p.deadline) - Date.now()) / 60000);
  if (!Number.isFinite(left)) return '';
  if (left <= 0) return '已截止';
  if (left < 60) return '剩 ' + left + ' 分钟';
  if (left >= 1440) return '剩 ' + Math.floor(left / 1440) + ' 天';
  return '剩 ' + Math.floor(left / 60) + ' 小时';
}
Page({
  data: {
    navTop: 24, navHeight: 44, navRight: 100,
    channel: 'all', sort: 'latest', sorts: [{id:'latest',label:'最新'},{id:'reward',label:'高赏'},{id:'nearest',label:'距离'}],
    draft:'', keyword:'', point:null, locating:false, posts:[], loading:true, failed:false, more:true,
    ads:[], slide:0, urgentIds:{}, hint:false, guide:false, helping:false,
    askSteps:steps([['pin','想看哪里？','选好地点，写下想确认的事。'],['clock','等一份现场回复','定好截止时间和奖励，等路过的人接单。'],['check','看过再确认','从「我的帖子」查看回复，选中满意的一份后结算。']]),
    helpSteps:steps([['compass','找一件顺路的事','按距离找需求，核对地点和截止时间。'],['camera','把现场带回来','在「接单」里找到任务，提交照片和说明。'],['coin','查看结果','回复被选中后，去「我的」查看积分明细。']])
  },
  onLoad() {
    this.version = this.adVersion = 0;
    this.setData({hint:!wx.getStorageSync(guideKey)});
    this.resizeNav();
  },
  resizeNav() {
    const w = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const box = wx.getMenuButtonBoundingClientRect();
    const top = w.statusBarHeight || 20;
    this.setData({navTop:top,navHeight:box && box.height ? Math.max(44,box.height + 2*(box.top-top)) : 44,navRight:box && box.left ? w.windowWidth-box.left+6 : 100});
  },
  onResize(){ this.resizeNav(); },
  onShow(){
    this.getTabBar?.()?.sync?.(this.route);
    this.visible=true;
    this.refresh();
    clearInterval(this.timer);
    this.timer=setInterval(()=>{
      const ads=this.data.ads.filter(live);
      if(ads.length!==this.data.ads.length) this.setData({ads,slide:0});
      const patch={};
      this.data.posts.forEach((p,i)=>{const time=timeLabel(p);if(time!==p.time)patch['posts['+i+'].time']=time;});
      if(Object.keys(patch).length) this.setData(patch);
    },60000);
  },
  onHide(){ this.visible=false;clearInterval(this.timer); },
  onUnload(){ this.onHide();this.version++;this.adVersion++; },
  onPullDownRefresh(){this.refresh().finally(()=>wx.stopPullDownRefresh());},
  refresh(){
    const token=++this.adVersion;
    rotation.getActive().then(res=>{
      if(token!==this.adVersion)return;
      const ads=(Array.isArray(res.data)?res.data:[]).filter(a=>a.imageUrl && live(a)).map(a=>({...a,cover:resolveImage(a.imageUrl)}));
      this.setData({ads,slide:0});
    }).catch(()=>{if(token===this.adVersion)this.setData({ads:[],slide:0});});
    urgent.getActivePosts().then(res=>{
      if(token!==this.adVersion)return;
      const urgentIds={};(res.data||[]).forEach(p=>{urgentIds[p.id]=true;});this.setData({urgentIds});
    }).catch(()=>{});
    return this.load(true);
  },
  onAdError(e){this.setData({ads:this.data.ads.filter(a=>a.id!==e.currentTarget.dataset.id),slide:0});},
  onSlide(e){this.setData({slide:e.detail.current});},
  onAdTap(e){
    const ad=this.data.ads.find(a=>a.id===e.currentTarget.dataset.id);
    if(!ad || !live(ad))return;
    rotation.recordClick(ad.id).catch(()=>{});
    if(ad.linkPostId)return this.openPost(ad.linkPostId);
    if(ad.linkUrl && /^https?:\/\//i.test(ad.linkUrl))return wx.setClipboardData({data:ad.linkUrl});
    app.globalData.currentAd=ad;
    wx.navigateTo({url:'/pages/rotation-detail/rotation-detail?id='+encodeURIComponent(ad.id)});
  },
  onReachBottom(){if(!this.data.loading && this.data.more && !this.data.failed)this.load(false);},
  retry(){this.load(this.resetFailed);},
  async load(reset){
    if(!reset && (this.busy || !this.data.more))return;
    const version=++this.version;
    this.busy=true;
    const page=reset?1:this.page+1;
    const {sort,keyword,channel,point}=this.data;
    const params={page,pageSize,sort};
    if(keyword)params.keyword=keyword;
    if(channel==='merchant')params.postType='merchant';
    if(point){params.latitude=point.latitude;params.longitude=point.longitude;}
    this.setData({loading:true,failed:false});
    try {
      const res=await postApi.getList(params);
      if(version!==this.version)return;
      const rows=Array.isArray(res.data)?res.data:res.data.list;
      const list=reset?[]:this.data.posts.slice();
      const ids=new Set(list.map(p=>p.id));
      for(const p of rows){
        if(ids.has(p.id))continue;
        ids.add(p.id);
        const distance=point && Number.isFinite(p.latitude) && Number.isFinite(p.longitude)?formatDistance(getDistance(point.latitude,point.longitude,p.latitude,p.longitude)):'';
        const u=p.user||{};
        list.push({...p,avatar:resolveAvatar(u.avatarUrl),mine:!!u.id && u.id===app.globalData.userId,distance,time:timeLabel(p)});
      }
      this.page=page;
      this.setData({posts:list,more:rows.length>=pageSize && (reset || list.length>this.data.posts.length)});
    } catch(e){if(version===this.version){this.resetFailed=reset;this.setData({failed:true});}}
    finally {if(version===this.version){this.busy=false;this.setData({loading:false});}}
  },
  reset(patch){this.setData({...patch,posts:[],more:true});this.load(true);},
  onInput(e){this.setData({draft:e.detail.value});if(!e.detail.value && this.data.keyword)this.clearSearch();},
  search(){const keyword=this.data.draft.trim();this.reset({draft:keyword,keyword});},
  clearSearch(){this.reset({draft:'',keyword:''});},
  changeChannel(e){const channel=e.currentTarget.dataset.id;if(channel!==this.data.channel)this.reset({channel});},
  async changeSort(e){
    const sort=e.currentTarget.dataset.id;
    if(this.data.locating || sort===this.data.sort)return;
    if(sort==='nearest' && !this.data.point){
      this.setData({locating:true});
      try{const loc=await getCurrentLocation();this.reset({sort,point:{...loc,name:loc.district||loc.city||'当前位置'}});}
      catch(e){ /* 定位工具负责提示，保留原排序 */ }
      finally{this.setData({locating:false});}
    } else this.reset({sort});
  },
  choosePoint(){
    if(this.data.locating)return;
    chooseLocation().then(p=>this.reset({point:{...p,name:p.name||p.address||'已选地点'},sort:'nearest'})).catch(e=>{
      if(!/cancel/.test(e.errMsg||''))wx.showToast({title:'无法选点，请检查定位权限',icon:'none'});
    });
  },
  openPost(id){wx.navigateTo({url:'/pages/post-detail/post-detail?id='+encodeURIComponent(id)});},
  detail(e){this.openPost(e.currentTarget.dataset.id);},
  dismiss(){this.setData({hint:false});wx.setStorageSync(guideKey,true);},
  openGuide(){this.dismiss();this.setData({guide:true,helping:false});},
  closeGuide(){this.setData({guide:false});},
  guideTab(e){this.setData({helping:e.currentTarget.dataset.tab==='help'});},
  start(){this.closeGuide();if(!this.data.helping)wx.navigateTo({url:'/pages/post-create/post-create'});},
  noop(){}
});
