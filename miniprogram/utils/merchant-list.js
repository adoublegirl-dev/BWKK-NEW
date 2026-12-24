const api = require('../services/merchant');
function mask(code) { return code && code.length >= 8 ? code.slice(0,2)+'••••'+code.slice(-2) : '••••'; }
async function loadNext(e) {
  const key=e.currentTarget.dataset.list;
  if (!['batches','history'].includes(key) || this.data[key+'Busy'] || !this.data[key+'More']) return;
  const original=this.data[key];
  const batch=key==='batches';
  const pageSize=batch ? 20 : 10;
  const page=Math.floor(original.length/pageSize)+1;
  this.setData({[key+'Busy']:true});
  try {
    const res=await (batch ? api.getBatches : api.getRedeemHistory)({page,pageSize});
    if(this.data[key]!==original)return;
    const raw=Array.isArray(res.data)?res.data:[];
    const seen=new Set(original.map(x=>x.id));
    const rows=raw.filter(x=>!seen.has(x.id)).map(x=>batch ? {...x,active:x.status==='active',statusText:({active:'有效',expired:'已过期',disabled:'已禁用'})[x.status]||x.status} : {...x,maskedCode:mask(x.redeemCode),timeText:this.formatTime(x.redeemedAt)});
    this.setData({[key]:original.concat(rows),[key+'More']:raw.length===pageSize && rows.length>0});
  } catch(_) { /* request 已提示，保留重试入口 */ }
  finally { this.setData({[key+'Busy']:false}); }
}
module.exports={mask,loadNext};
