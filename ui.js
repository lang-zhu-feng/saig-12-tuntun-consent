'use strict'
const locked='手机号、宿舍号、课表'
const field=n=>root.querySelector('[name="'+n+'"]')
const policies=['昵称','兴趣','楼栋','花积分','见面'],names=['f0','f1','f2','money','meet']
const example='昵称可以说，兴趣先问我，楼栋先问我'
const pending=r=>r.state==='待主人确认'
const newOwner=()=>({cfg:{fields:[false,false,false],review:[false,false],money:false,meet:false},profile:['','','不填写'],buildings:Boundary.buildings})
function entrance(mode='login'){
 const guest=mode==='guest'
 const tabs='<nav class="tabs">'+[['login','主人登录'],['register','注册建档'],['guest','访客进入']].map(([k,l])=>btn('route',l,{mode:k},k===mode?'current':'soft')).join('')+'</nav>'
 if(mode==='register')return '<div class="guide"><h1>设置我的分享边界</h1>'+tabs+'</div>'+grid(settings(newOwner(),true),'<section class="preview"></section>'+panel('注册须知',note('账号仅用于登录。请使用代称，勿填写真实个人资料。'),note('所有规则默认关闭。注册后可随时修改，并为每位访客生成独立邀请码。')))
 return '<div class="entry"><section class="opening"><div class="eyebrow">豚豚 · 授权与隐私</div><h1>替我答话前，<br>先问问我。</h1><p>由你决定哪些资料能说，哪些事需要逐次确认。</p>'+
 '<div class="sample"><div><b>直接回答</b>　你允许分享的资料</div><div><b>逐次确认</b>　位置、见面、花积分</div><div><b>始终保密</b>　'+locked+'</div></div></section>'+
 '<section class="visitor-entry">'+tabs+'<h2>'+(guest?'凭邀请提问':'管理我的授权')+'</h2><form autocomplete="off">'+
 (guest?'<p>无需注册。邀请码限用一次，刷新本页可继续查看答复。</p>'+inp('invite','一次性邀请码')+btn('guest','进入提问'):
 inp('account','登录账号')+inp('password','密码','','password')+btn('login','登录'))+
 '</form><p class="sub">'+(guest?'请向主人索取有效期内的邀请码。':'首次使用请选择「注册建档」。请勿使用真实姓名或联系方式。')+'</p></section></div>'
}
function guide({isOwner,u,users,cfg,requests,messages}){
 const n=requests.filter(pending).length
 const status=isOwner?(cfg.savedAt?'已保存 · '+time(cfg.savedAt)+'（北京时间）':'选择规则后保存。'):'答复自动更新。退出后需新邀请，无法取回本次记录。'
 const invite=isOwner?btn('invite','邀请访客')+'<a href="/#guest" target="_blank" rel="noopener noreferrer" class="peer">打开访客页 ↗</a>':''
 return '<div class="guide"><div><h1>'+(isOwner?'我的授权规则':'向豚豚提问')+'</h1><p>'+status+'</p></div><div>'+invite+
 '<a class="peer primary" href="#activity">'+(isOwner?(n?n+' 条待审批':'审批记录'):'我的答复')+(messages.length?' · '+messages.length+' 未读':'')+' ↓</a></div></div>'+
 (state.inviteUntil?'<div class="invite">'+(activeInvite?'<label>一次性邀请码<input id="issued" readonly value="'+esc(activeInvite)+'"></label>':'有待使用的邀请码。遗失可重新生成。')+
 '<p>请私下交给一位访客。有效至 '+time(state.inviteUntil)+'（北京时间）。</p>'+btn('cancelInvite','取消邀请',{},'soft')+'</div>':'')
}
let activeInvite='',inviteExpires=0
actions.invite=async()=>{
 if(state.inviteUntil&&!confirm('生成新码会使未使用的旧码失效，继续吗？'))return false
 const fresh=await call('invite')
 activeInvite=fresh.invite;inviteExpires=fresh.until
 notify('已生成一次性邀请码。请私下交给访客，勿投屏。')
}
actions.cancelInvite=async()=>{await call('cancelInvite');activeInvite='';notify('邀请已取消。')}
const feedback=(a,p,r)=>({allow:'已批准一次，答复仅发给本次访客。',deny:'已拒绝，对方将收到通知。',read:'消息已标为已读。',revoke:'已撤回，对方同步后将无法再查看本条内容。'})[a]
const guideReply=s=>({'待主人确认':'已通知主人，等待逐项确认。','主人未开放该字段':'主人未开放这项申请，可换个问题。','请改述请求':'请简短询问，例如“你的兴趣是什么”。','已过期':'两分钟内没有获得授权，请重新申请。','授权已撤回':'此条授权已失效，内容不再显示。','受保护信息已拦截':'手机号、宿舍号和课表始终保密。','敏感话题已拦截':'请尊重他人，避免骚扰。','请求过频，稍后重试':'请稍后再试。','主人已拒绝':'请尊重主人的决定。'})[s]
function settings({cfg,profile,buildings},first=false){
 const option=(i,enabled)=>{
  const selected=!enabled?2:(i>=2||cfg.review[i])?1:0
  return '<div class="option" role="group" aria-label="'+policies[i]+'"><b>'+policies[i]+'</b><div class="switch">'+
   ['直接说','先问我','不允许'].map((l,j)=>i>=2&&!j?'<span>不可直答</span>':'<label><input type="radio" name="mode'+i+'" value="'+j+'" '+(j===selected?'checked':'')+'><span>'+l+'</span></label>').join('')+'</div></div>'
 }
 const account=first?'<h2>登录信息</h2><div class="fields">'+inp('account','账号')+inp('password','密码','','password')+inp('confirm','确认密码','','password')+'</div><p>账号以字母开头，4–20 位。密码 8–64 位，含字母与数字。</p>':''
 return '<section id="profile">'+account+'<h2>我的档案</h2><div class="fields">'+inp('nick','昵称 · 2–6 个汉字',profile[0])+inp('hobby','兴趣（选填）',profile[1])+sel('building','楼栋代号',buildings,buildings.indexOf(profile[2]))+'</div>'+
 '<div class="rule"><h2>分享与决定</h2><div class="sentence"><input name="rule" maxlength="120" aria-label="用一句话描述规则" placeholder="也可以一句话设置规则">'+btn('parse','生成草稿',{},'soft')+'</div>'+
 '<div id="parse-note" role="status">试试「'+example+'」</div></div>'+
 '<div class="options">'+[...cfg.fields,cfg.money,cfg.meet].map((x,i)=>option(i,x)).join('')+'</div>'+
 (first?'<p>默认不提供位置。仅在允许申请时选择楼栋代号。</p>':'<p>保存将撤回全部待办，并收回与新资料或规则冲突的答复。</p>')+
 '<div class="mobilePreview"></div>'+(first?btn('register','注册并保存规则'):btn('set','保存资料与规则',{version:cfg.version})+btn('reset','恢复已保存',{},'soft'))+'</section>'
}
function privacy({users,cfg,visitors}){
 return '<section class="manage"><h2>防骚扰</h2><p>每人每分钟限 5 次。自动拦截敏感话题。拉黑将撤回此人对本档案的申请和答复。</p>'+
 visitors.map(w=>btn('block',(cfg.block.includes(w)?'解除拉黑 ':'拉黑 ')+users[w],{who:w,version:cfg.version,blocked:cfg.block.includes(w)},cfg.block.includes(w)?'warn':'soft')).join('')+'</section>'
}
function question({owners,users}){
 const to=Math.max(0,owners.indexOf(Number(sessionStorage.receiver)))
 return panel('发起申请',sel('receiver','向谁提问',owners.map(o=>users[o]),to),
 '<label>我想问<input name="q" placeholder="例如，能否见面？"></label>',
 '<div class="prompts">'+['昵称','兴趣','楼栋','见面','花积分'].map(q=>btn('fill',q,{question:q},'soft')).join('')+'</div>',
 sel('purpose','互助用途',Boundary.purposes),inp('points','申请虚拟积分 · 上限 50'),siteMap(),btn('ask','发送请求　→'),note('每分钟最多 5 次。请勿输入个人资料。'))
}
function requestCard(r,s){
 const waiting=pending(r),name=s.users[s.isOwner?r.u:r.owner]
 let body='<div class="summary">'+bold(name)+tag(r.state)+'</div>'
 if(!s.isOwner&&r.topic)body+=note('申请事项 · '+r.topic)
 if(r.reply)body+='<div class="answer">'+esc(r.reply)+'</div>'
 if(!s.isOwner&&guideReply(r.state))body+=note(guideReply(r.state))
 if(r.retry)body+=note('可重试时间 '+time(r.retry))
 if(!s.isOwner&&waiting)body+=due(r.due)
 if(s.isOwner&&waiting){
   body+='<div class="purpose">'+esc(r.purpose)+'　'+due(r.due)+'</div>'
   const value=k=>k==='花积分'?r.points+' 虚拟积分':k==='见面'?r.place:s.profile[k==='位置'?2:s.key.indexOf(k)]
   body+=r.kinds.map((k,i)=>chk('yes'+i,k+' · '+value(k))).join('')
   const extras=r.fields.filter(i=>i!==2&&!r.kinds.includes(s.key[i]))
   if(extras.length)body+=note('批准时还会回复 '+extras.map(i=>s.profile[i]).join('、'))
   body+=btn('allow','仅批准这一次',{id:r.id})+btn('deny','拒绝',{id:r.id},'warn')
 }
 if(s.isOwner&&(waiting||r.reply))body+=btn('revoke',waiting?'撤回申请':'撤回答复',{id:r.id,state:r.state},'soft')
 return '<article id="r-'+esc(r.id)+'" class="'+(waiting?'waiting':'')+'">'+body+'<small>'+esc(time(r.t))+'　#'+esc(r.id.slice(0,8))+'</small></article>'
}
function screenView(s){
 const items=s.requests,waiting=items.filter(pending)
 const unread=s.messages,marked=new Set(unread.map(m=>m.request))
 const news=unread.length?'<div class="news" role="status">'+unread.length+' 条未读通知'+btn('read',unread.length>100?'标记前 100 条已读':'标为已读',{ids:unread.slice(0,100).map(m=>m.id)},'soft')+'</div>':''
 const cards=arr=>arr.map(r=>requestCard(r,s).replace('class="','class="'+(marked.has(r.id)?'unread ':''))).join('')
 if(!s.isOwner){
   const fresh=items.filter((r,i)=>i===0||marked.has(r.id)||pending(r))
   const rest=items.filter((r,i)=>i>0&&!marked.has(r.id)&&!pending(r))
   return grid(question(s),panel('我的答复',news,items.length?cards([...fresh,...rest.slice(0,4)])+(rest.length>4?'<details id="history"><summary>更早的答复（'+(rest.length-4)+'）</summary>'+cards(rest.slice(4))+'</details>':''):note('发出第一个问题，答复会显示在这里。')))
 }
 const history=items.filter(r=>!pending(r)&&!marked.has(r.id))
 const updates=items.filter(r=>!pending(r)&&marked.has(r.id))
 const queue=panel('待我审批 · '+waiting.length,news,waiting.length?cards(waiting):note('暂无待办。收到申请后，你有 2 分钟逐项决定。'),
 cards(updates),history.length?'<details id="history"><summary>处理记录与撤回（'+history.length+'）</summary>'+cards(history)+'</details>':'')
 return grid(settings(s),((waiting.length||unread.length)?queue:'')+'<section class="preview"></section>'+(!(waiting.length||unread.length)?queue:'')+privacy(s))
}
function updatePreview(input){
 if(state&&!state.isOwner){
   const q=Boundary.normalize(field('q').value)
   field('points').parentElement.hidden=!/花钱|支付|积分/.test(q)
   $('#meeting').hidden=!/见面|碰面/.test(q)
   if($('#meeting').hidden){
    field('place').value=''
    $('#distance').textContent='可选。仅在本页计算到各站的直线距离，不代表步行路程。'
   }
   for(const m of root.querySelectorAll('[data-site]'))m.setAttribute('aria-pressed',String(m.dataset.site===field('place').value))
   if(input?.name==='receiver')sessionStorage.receiver=state.owners[Number(input.value)]
   return
 }
 const values=[field('nick').value||'未填昵称',field('hobby').value||'未填兴趣',Boundary.buildings[Number(field('building').value)]]
 const groups=[[],[],[]]
 names.forEach((n,i)=>{
   const mode=Number(root.querySelector('[name="mode'+i+'"]:checked').value)
   groups[mode].push(mode===0?policies[i]+'是「'+values[i]+'」':policies[i])
 })
 const changed=!!$('#profile [data-dirty]')
 const preview='<div class="eyebrow">'+(changed?'草稿 · 尚未保存':'访客视角')+'</div><h2>访客能问到什么？</h2>'+
 '<div class="bubble">'+esc(groups[0].length?groups[0].join('，')+'。':'没有可以直接回复的资料。')+'</div>'+
 '<p><b>要等你同意</b>'+esc(groups[1].join('、')||'无')+'</p><p><b>不会告诉对方</b>'+esc([...groups[2],locked].join('、'))+'</p>'
 $('.preview').innerHTML=preview
 $('.mobilePreview').innerHTML=preview
 if(input?.name==='rule')$('#parse-note').textContent='请先生成草稿，再逐项核对。'
}
actions.parse=async p=>{
 const text=p.rule.trim()
 if(!text)throw issue({rule:'请先写一句话，例如「'+example+'」'})
 const decisions=new Map(),warnings=[]
 for(const clause of text.split(/[，,。；;！\n]+/).filter(Boolean)){
   const found=[/昵称|名字|称呼/,/兴趣|爱好/,/楼栋|位置|住处/,/积分|花钱|支付|付款/,/见面|碰面|面谈/].flatMap((re,i)=>re.test(clause)?[i]:[])
   const deny=/不要|不许|不准|不让|不行|不给|不可|不说|不能|不分享|不希望|不想|不公开|别|拒绝|关闭|保密|禁止|隐藏|不允许|不透露/.test(clause)
   const ask=/问我|确认|同意|批准|授权|问过我/.test(clause)
   const yes=/可|允许|同意|能说|分享|公开|开放|告诉|答应/.test(clause)
   if(/手机|电话|寝室|宿舍|课表/.test(clause)){warnings.push('受保护资料始终保密');continue}
   if(!found.length||(!deny&&!ask&&!yes)||(!deny&&/不|没|无/.test(clause))){warnings.push('有未理解的内容，请手动核对');continue}
   if(/只(允许|能|有|可|分享|公开)/.test(clause))for(let j=0;j<3;j++)if(!found.includes(j))decisions.set(j,2)
   for(const i of found){
     const next=deny?2:ask||i>=2?1:0
     if(i>=2&&yes&&!ask&&!deny)warnings.push('楼栋、花积分和见面仍需逐次同意')
     if(decisions.has(i)&&decisions.get(i)!==next)warnings.push('有冲突，已采用更严格的设置')
     decisions.set(i,Math.max(decisions.get(i)??0,next))
   }
 }
 for(const [i,mode] of decisions){
   const radio=root.querySelector('[name="mode'+i+'"][value="'+mode+'"]')
   radio.checked=true;radio.dataset.dirty='1'
 }
 if(warnings.some(w=>w.includes('未理解'))){updatePreview();throw issue({rule:'存在未识别的规则，请用逗号分开每一项，或清空后手动设置'})}
 clearError($('#profile'),'rule')
 field('rule').dataset.parsed=text
 $('#parse-note').textContent=[...new Set(warnings),'已匹配 '+decisions.size+' 项。请核对后保存。'].join('。')
 updatePreview()
 return false
}
actions.fill=async p=>{field('q').value=p.question;field('q').focus();field('q').dispatchEvent(new Event('input',{bubbles:true}));return false}
actions.ask=async p=>{
 const owner=state.owners[Number(p.receiver)]
 sessionStorage.receiver=owner
 const q=Boundary.normalize(p.q)
 const result=await call('ask',{q:p.q,points:/积分|花钱|支付/.test(q)?p.points:undefined,purpose:p.purpose,place:/见面|碰面/.test(q)?p.place:undefined,owner})
 if(!result.id){
   notify(result.retry?'已达每分钟 5 次上限，请在 '+time(result.retry)+'（北京时间）后重试。':'主人已拉黑此账号，请停止申请。')
   return false
 }
 notify(state.users[owner]+' · '+result.state)
 if(result.state==='请改述请求'){showErrors(field('q').closest('section'),{q:'请用简短问题，例如「你的兴趣是什么」或「见面和花5积分」'});return false}
}
actions.set=async p=>{
 if($('#profile').dataset.conflict)throw Error('规则已在别处更新，请先恢复已保存的规则。')

 if(state.requests.some(pending)&&!confirm('保存将撤回本档案的全部待办。确认继续？'))return false
 const result=await call('set',p)
 notify('资料与规则已保存。'+(result.withdrawn?'已撤回 '+result.withdrawn+' 条记录。':''))
}
actions.revoke=async p=>{
 if(p.state!=='待主人确认'&&!confirm('同步后访客将无法再查看此答复。已读或复制的内容无法收回，确认撤回？'))return false
 await call('revoke',p);notify(feedback('revoke'))
}
actions.block=async p=>{
 if(!p.blocked&&!confirm('拉黑'+state.users[p.who]+'，同时撤回此人对本档案的全部待办和答复？'))return false
 const r=await call('block',p)
 notify(p.blocked?'已解除拉黑。已撤回的内容不会恢复。':'已拉黑，并撤回 '+r.withdrawn+' 条记录。')
}
