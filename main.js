'use strict'
const $=s=>document.querySelector(s),root=$('#root')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(a,s,p={},alt='')=>'<button class="'+alt+'" data-a="'+a+'" data-p="'+esc(JSON.stringify(p))+'">'+esc(s)+'</button>'
const inp=(k,l,v='',type='text')=>'<label>'+esc(l)+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'"></label>'
const sel=(k,l,opts,v)=>'<label>'+esc(l)+'<select name="'+k+'">'+opts.map((s,i)=>'<option value="'+i+'" '+(i===Number(v)?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
const chk=(k,l,v=false)=>'<label class="check"><input name="'+k+'" type="checkbox" '+(v?'checked':'')+'>'+esc(l)+'</label>'
const row=(...xs)=>'<div class="row">'+xs.join('')+'</div>',panel=(s,...xs)=>'<section><h2>'+esc(s)+'</h2>'+xs.join('')+'</section>'
const tag=s=>'<em>'+esc(s)+'</em>',block=(...xs)=>'<article>'+xs.join('')+'</article>',note=s=>'<p>'+esc(s)+'</p>',bold=s=>'<strong>'+esc(s)+'</strong>'
const grid=(l,r)=>'<div class="grid"><div>'+l+'</div><div>'+r+'</div></div>'
const fold=(s,b)=>'<details><summary>'+esc(s)+'</summary>'+b+'</details>',time=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})
let state,busy=false,last='',token=sessionStorage.tuntun||'',actions={},ready=false
let offline=false
const jumpTo=(node,focus=false)=>{
 if(!node)return
 if(focus){node.tabIndex=-1;node.focus({preventScroll:true})}
 node.scrollIntoView({block:'start'})
}
function notify(s){$('#notice').textContent=s}
const due=t=>'<time data-until="'+t+'"></time>'
function countdown(){for(const x of document.querySelectorAll('time[data-until]')){
 const s=Math.ceil((Number(x.dataset.until)-Date.now())/1000)
 x.textContent=s>0?'剩余 '+(s>=60?Math.floor(s/60)+' 分 ':'')+s%60+' 秒':'时间已到，请同步进度'
}}
setInterval(countdown,1000)

const pendingKey='step-'+location.port
async function call(op,p={}){
 const mutation=!['login','register','guest','invite','cancelInvite','logout','parse','state'].includes(op)&&!p.mid
 const mid=crypto.randomUUID()
 let id=mid
 if(mutation){
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([token,op,p]))))).join('-')
  const previous=JSON.parse(sessionStorage.getItem(pendingKey)||'{}')
  id=previous[digest]||mid;previous[digest]=id
  sessionStorage.setItem(pendingKey,JSON.stringify(previous))
  try{return await request(op,p,id)}
  finally{if(!offline){delete previous[digest];sessionStorage.setItem(pendingKey,JSON.stringify(previous))}}
 }
 return request(op,p,id)
}
async function request(op,p,mid){
 const controller=new AbortController(),alarm=setTimeout(()=>controller.abort(),10000)
 let a
 try{
  const r=await fetch('/api',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json','X-Sandbox':token},body:JSON.stringify({op,mid,...p})})
  a=await r.json()
  if(offline){offline=false;notify('连接已恢复。请先核对进度，再决定是否重试。')}
 }catch{
  offline=true
  throw Error('连接中断。请保留此页，恢复后同步核对。同样内容再次提交会沿用原编号。')
 }finally{clearTimeout(alarm)}
 if(a.error)throw Object.assign(Error(a.error),{fields:a.fields});return a
}
function render(preserve=true){
 const {u,users}=state
 const oldForm=preserve&&root.querySelector('#edit-panel>section')
 const checks=new Set([...root.querySelectorAll('article input:checked')].map(x=>x.closest('article').id+'-'+x.name))
 const opened=root.querySelector('#history[open]')
 const focus=document.activeElement
 const articleId=focus?.closest('article')?.id
 const focusWithin=articleId&&focus.name?'[name="'+focus.name+'"]':focus?.dataset.a?'[data-a="'+focus.dataset.a+'"]':focus?.matches('summary')?'summary':null
 const range=focus?.selectionStart!=null?[focus.selectionStart,focus.selectionEnd]:null
 const y=scrollY
 $('#me').innerHTML=row(tag(users[u]),btn('sync','同步',{},'soft'),btn('logout','退出',{},'soft'))
 root.innerHTML=guide(state)+screenView(state)
 const cols=root.querySelectorAll('.grid>div')
 cols[0].id='edit-panel';cols[1].id='activity'
 if(oldForm){
   cols[0].firstElementChild.replaceWith(oldForm)
   if(focus&&oldForm.contains(focus)){
     focus.focus({preventScroll:true})
     if(range)focus.setSelectionRange(...range)
   }
   if(opened&&$('#history')){
     $('#history').open=true
     $('#history').scrollTop=opened.scrollTop
   }
   if(!focus.isConnected&&focusWithin){
     const area=articleId?document.getElementById(articleId):document
     area?.querySelector(focusWithin)?.focus({preventScroll:true})
   }
   for(const x of root.querySelectorAll('article input'))x.checked=checks.has(x.closest('article').id+'-'+x.name)
   window.scrollTo(0,y)
 }
 updatePreview();countdown();ready=true
}
async function load(force=false,reset=false){
 if(!token){
  const data=await (await fetch('/accounts',{cache:'no-store'})).json()
  $('#me').textContent='仅限本机'
  if(data.version!==8){root.innerHTML=panel('需要更新本机服务',note('请在当前服务停止后重新启动，再刷新此页。'));ready=true;return}
  openPage(location.hash==='#guest'?'guest':'login')
  return
 }
 const next=await call('state'),key=JSON.stringify(next)
 if(!next.messages){clearSession();return load()}
 if(force||key!==last){
  const conflict=state?.cfg&&next.cfg?.version!==state.cfg.version
  const editing=$('#profile [data-dirty]')
  const fresh=last&&next.messages?.find(m=>!state.messages.some(old=>old.id===m.id))
  const keep=!reset&&state?.u===next.u&&(!conflict||!!editing)
  if(!next.inviteUntil||activeInvite&&inviteExpires!==next.inviteUntil)activeInvite=''
  state=next;last=key;render(keep)
  if(conflict&&editing&&!reset){
    $('#profile').dataset.conflict='1'
    notify('规则已在别处更新。当前草稿已保留，请点「恢复已保存」核对新规则后再改。')
  }else if(fresh&&!force)notify(next.isOwner?'待办有更新，请查看审批消息。':'主人已更新申请状态，请查看我的答复。')
 }
}
function issue(fields){return Object.assign(Error('请修正标出的 '+Object.keys(fields).length+' 项后重试'),{fields})}
function clearError(box,name){
 const target=box.querySelector('[name="'+name+'"]')
 if(!target)return
 target.removeAttribute('aria-invalid');target.removeAttribute('aria-describedby')
 box.querySelector('[data-error="'+name+'"]')?.remove()
}
function showErrors(box,fields){
 let first
 for(const input of box.querySelectorAll('[name]')){
  const key=input.name
  clearError(box,key)
  if(!Object.hasOwn(fields,key))continue
  const error=document.createElement('small')
  error.dataset.error=key;error.className='error'
  error.id='err-'+(box.id||'entry')+'-'+key
  error.textContent=fields[key]
  input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',error.id)
  const label=input.closest('label')||input
  if(input.type==='checkbox'||input.type==='radio')label.after(error)
  else if(key==='rule')input.closest('.sentence').after(error)
  else label.append(error)
  if(!first)first=input
 }
 if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'center'})}
}
function collect(box){
 const p={}
 for(const x of box.querySelectorAll('[name]')){
  if(x.type==='radio'&&!x.checked)continue
  p[x.name]=x.type==='checkbox'?x.checked:x.value
 }
 return p
}
function openPage(mode){
 root.innerHTML=entrance(mode)
 if(mode==='register')updatePreview()
 ready=true
}
root.oninput=e=>{
 const x=e.target,box=x.closest('article,section')
 if(!box)return
 if(state||$('#profile')){x.dataset.dirty='1';updatePreview(x)}
 const op=box.querySelector('[data-a=register],[data-a=set],[data-a=ask],[data-a=guest],[data-a=login]')?.dataset.a
 const errors=Boundary.validate(op,collect(box))
 for(const msg of box.querySelectorAll('[data-error]')){
  const key=msg.dataset.error
  if(errors[key])msg.textContent=errors[key]
  else if(key===x.name||['confirm','points','place','hobby','building'].includes(key)||x.name==='account'&&key==='password')clearError(box,key)
 }
 const left=box.querySelectorAll('[data-error]').length
 if($('#notice').textContent.includes('修正')||$('#notice').textContent.includes('逐项确认'))notify(left?'请修正标出的 '+left+' 项后重试':'')
}
root.addEventListener('submit',e=>{e.preventDefault();e.target.querySelector('[data-a=login],[data-a=guest]')?.click()})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]');if(!b)return
 e.preventDefault()
 if(busy){if(window.polling){await window.polling;if(b.isConnected)b.click()}return}
 busy=true
 const a=b.dataset.a,p=JSON.parse(b.dataset.p)
 const box=b.closest('article,section')||root
 const enter=['login','register','guest'].includes(a)
 if(enter||['ask','set','parse','allow'].includes(a))Object.assign(p,collect(box))
 try{
  notify('')
  if(a==='route'){if(!b.classList.contains('current'))openPage(p.mode);return}
  if(enter||['ask','set'].includes(a)){
   const errors=Boundary.validate(a,p)
   if(a==='set'||a==='register'){
    if(p.rule.trim()&&field('rule').dataset.parsed!==p.rule.trim())errors.rule='请先生成草稿并核对，或清空后手动设置'
    delete p.rule
   }
   if(Object.keys(errors).length)throw issue(errors)
   showErrors(box,{})
  }
  if(enter){
   sessionStorage.tuntun=token=(await call(a,p)).token
   history.replaceState(null,'',location.pathname)
   ready=false;root.replaceChildren()
   notify(a==='register'?'注册成功，规则已保存。现在可邀请访客。':a==='guest'?'已接受邀请。请选择事项或输入问题。':'已登录，可编辑规则或查看消息。')
  }else if(a==='logout'){
   if(!state.isOwner&&state.u>=100&&!confirm('退出后无法重新查看本次答复，再次进入需要新邀请。确认退出？'))return
   await call('logout');clearSession()
  }else if(a==='reset'){
   if($('#profile [data-dirty]')&&!confirm('放弃未保存的草稿，读取已保存的资料与规则？'))return
  }else if(a!=='sync'){
   if(actions[a]){
     if(await actions[a](p,b)===false){
       if(a==='ask'&&!box.querySelector('.error'))jumpTo($('#notice'))
       return
     }
   }else{
     const r=await call(a,p)
     notify(feedback(a,p,r))
   }
  }
  await load(true,enter||['set','reset','ask'].includes(a))
  if(a==='sync'){if(!$('#profile[data-conflict]'))notify('已同步进度。');return}
  if(enter||['logout','reset','set','invite'].includes(a)){window.scrollTo(0,0);return}
  if(['allow','deny','revoke','ask'].includes(a))jumpTo($('#activity'),true)
 }catch(err){
  notify(err.message)
  if(err.fields)showErrors(box,err.fields)
  else jumpTo($('#notice'))
  if(err.message.includes('重新登录')){clearSession();await load()}
 }finally{busy=false}
})
function clearSession(){
 token='';state=null;last='';ready=false;activeInvite=''
 sessionStorage.removeItem('tuntun');sessionStorage.removeItem('receiver');sessionStorage.removeItem(pendingKey)
 root.replaceChildren();$('#me').replaceChildren();history.replaceState(null,'',location.pathname)
}
async function refresh(){
 if(busy)return
 busy=true
 try{if(token||!ready)await load(!ready)}
 catch(e){
  if(e.message.includes('重新登录')){
   clearSession();notify('会话已结束，请重新登录。')
  }else notify('连接中断，请检查本机服务。恢复后会自动同步。')
 }finally{busy=false}
}
window.addEventListener('load',()=>{
 refresh()
 setInterval(()=>{if((token||!ready)&&!busy)window.polling=refresh().finally(()=>window.polling=null)},1400)
})
window.addEventListener('hashchange',()=>{if(!token){ready=false;refresh()}})
