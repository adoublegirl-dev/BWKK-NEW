Component({
  data:{selected:'home',items:[
    {key:'home',name:'广场',page:'index'}, {key:'orders',name:'接单',page:'my-orders',push:true},
    {key:'create',name:'发布',page:'post-create',push:true}, {key:'shop',name:'商城',page:'shop'},
    {key:'profile',name:'我的',page:'profile'}
  ]},
  lifetimes:{attached(){this.sync()}},
  pageLifetimes:{show(){this.sync()}},
  methods:{
    sync(){
      const pages=getCurrentPages(), current=pages[pages.length-1];
      const item=this.data.items.find(t=>current && current.route==='pages/'+t.page+'/'+t.page);
      if(item) this.setData({selected:item.key});
    },
    go(e){
      const item=this.data.items[e.currentTarget.dataset.i];
      if(!item || this.busy) return;
      if(this.data.selected===item.key){ wx.pageScrollTo({scrollTop:0,duration:220});return; }
      this.busy=true;
      const opts={url:'/pages/'+item.page+'/'+item.page,complete:()=>{this.busy=false}};
      if(item.push) wx.navigateTo(opts); else wx.switchTab(opts);
    }
  }
});
