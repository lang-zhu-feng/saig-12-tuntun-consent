'use strict'
// Shared by the local HTTP server and the form. Never accept client-supplied field lists.
const Boundary=(()=>{
 const buildings=['不填写','虚拟松苑','虚拟竹苑','虚拟云苑','虚拟星苑']
 const sites=[
  {name:'汉口火车站地铁站',lat:30.618056,lon:114.249722},
  {name:'司门口黄鹤楼地铁站',lat:30.549311,lon:114.29675},
  {name:'省博湖北日报地铁站',lat:30.567111,lon:114.359761}
 ]
 const purposes=['图书互助','带饭互助','活动协助']
 const normalize=q=>String(q||'').normalize('NFKC').replace(/[\s，、。？！,?！!]/g,'')
 const account=x=>typeof x==='string'?x.trim().toLowerCase():''
 const validName=(v,max)=>typeof v==='string'&&v.length<=max&&/^[\u4e00-\u9fa5]{2,}$/.test(v)&&
  !/[零〇一二三四五六七八九十百千万两幺栋楼苑号室层路街区村]/.test(v)&&!/电话|宿舍|手机|寝室|课表|地址|微信|上课|位置|联系|密码/.test(v)
 function validate(op,p){
  const e={}
  if(['register','login'].includes(op)){
   if(!/^[a-z][a-z0-9_-]{3,19}$/.test(account(p.account))||/\d{7}/.test(p.account)){
    if(!(op==='login'&&/^(主人[一二三]|访客[甲乙丙丁])$/.test(p.account)))e.account='用字母开头的 4–20 位账号，可含数字、_ 和 -，不要连续输入 7 位数字'
   }
   if(typeof p.password!=='string'||!p.password)e.password='请输入密码'
   else if(op==='register'&&(!/^(?=.*[a-zA-Z])(?=.*\d)\S{8,64}$/.test(p.password)))e.password='用 8–64 位字符，包含字母和数字，不含空格'
   if(op==='register'&&(!p.confirm||p.password!==p.confirm))e.confirm='请再次输入相同的密码'
  }
  if(op==='guest'&&!(typeof p.invite==='string'&&/^[a-f0-9]{16}$/i.test(p.invite.trim())))e.invite='请输入主人给你的 16 位邀请码'
  if(['register','set'].includes(op)){
   if(!validName(p.nick,6))e.nick='请用 2–6 个汉字作代称，避免数字、地名或联系方式'
   if((p.hobby||p.mode1!=='2')&&!validName(p.hobby,8))e.hobby='请填 2–8 个汉字的兴趣，不含数字或地址。留空时请选不允许'
   if(!/^[0-4]$/.test(p.building)||typeof p.building!=='string'||(p.mode2==='1'&&p.building==='0'))e.building='请选楼栋代号，或关闭楼栋授权'
   for(let i=0;i<5;i++)if(!(i<2?['0','1','2']:['1','2']).includes(p['mode'+i]))e['mode'+i]='请选择有效规则，位置、积分与见面不能直接同意'
  }
  if(op==='ask'){
   const q=normalize(p.q)
   if(typeof p.q!=='string'||!q||p.q.length>200)e.q='请输入 1–200 字的申请'
   else if(/\d{7}/.test(q))e.q='请删除长串数字，不要提供联系方式'
   if(!['0','1','2'].includes(p.purpose))e.purpose='请选择互助用途'
   if(/花钱|支付|积分/.test(q)){
    const ns=q.match(/[\d.]+/g)||[]
    if(typeof p.points!=='string'||!/^\d{1,2}(\.\d{1,2})?$/.test(p.points)||Number(p.points)<0.01||Number(p.points)>50)e.points='请输入 0.01–50 虚拟积分，最多两位小数'
    else if(ns.length>1||ns.length&&Number(ns[0])!==Number(p.points))e.points='请让申请中的数字与积分一致，只写一个数'
   }
   if(/见面|碰面/.test(q)&&!['0','1','2'].includes(p.place))e.place='请在地图或下方列表中选一个公开会面点'
  }
  return e
 }
 return {buildings,sites,purposes,account,normalize,validate}
})()
if(typeof module!=='undefined')module.exports=Boundary
