'use strict'
const assert=require('node:assert/strict')
module.exports=async function matrix({page,shot,route,fill,mode,click,register,guest,api,state,card,event}){
 for(const width of [320,390,1280]){
  const o=await page(width),v=await page(width)
  await route(o,'注册建档')
  await fill(o,'hobby','版画')
  await mode(o,1,1);await mode(o,4,1)
  await register(o,'wave_'+width,'浮云')
  await o.locator('[data-a=invite]').waitFor()
  const code=(await api(o,'invite')).invite
  await guest(v,code)
  await v.locator('[data-a=ask]').waitFor()
  for(const theme of ['light','dark']){
   const label=width+'-'+theme
   for(const p of [o,v]){
    await p.setViewportSize({width,height:width>800?720:740})
    await p.emulateMedia({colorScheme:theme})
    assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),theme)
    assert.equal(await p.evaluate(()=>innerWidth),width)
   }
   await fill(v,'q','兴趣和见面')
   await click(v,'ask')
   assert.equal(await v.evaluate(()=>document.activeElement.name),'place')
   await shot(v,label+'-选点纠错')
   const marker=v.locator('[data-site="1"]')
   await marker.focus()
   await v.keyboard.press('Enter')
   assert.equal(await v.locator('[name=place]').inputValue(),'1')
   assert.equal(await v.locator('.error').count(),0)
   const visible=async loc=>{
    await loc.evaluate(x=>x.scrollIntoView({block:'center'}))
    assert(await loc.evaluate(x=>{
     const r=x.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
     return r.left>=0&&r.right<=innerWidth&&x.contains(top)
    }),label+' 控件被遮挡')
   }
   await visible(marker)
   const send=v.locator('[data-a=ask]')
   await visible(send);await send.focus();await v.keyboard.press('Enter')
   await v.locator('article.waiting').first().waitFor()
   const r=(await state(v)).requests[0]
   assert(!r.reply)
   const box=card(o,r.id);await box.waitFor()
   const yes=box.locator('[name=yes0]')
   await yes.focus();await o.keyboard.press('Space');await o.keyboard.press('Tab')
   assert.equal(await o.evaluate(()=>document.activeElement.name),'yes1')
   await o.keyboard.press('Space');await o.keyboard.press('Tab')
   assert.equal(await o.evaluate(()=>document.activeElement.dataset.a),'allow')
   await visible(box.locator('[data-a=allow]'))
   await shot(o,label+'-逐项审批')
   await o.keyboard.press('Enter')
   await card(v,r.id).locator('.answer').waitFor()
   await v.reload()
   assert.match(await card(v,r.id).locator('.answer').innerText(),/版画、约在司门口黄鹤楼地铁站/)
   await shot(v,label+'-重载答复')
   if(!await o.locator('#history[open]').count())await o.locator('#history summary').click()
   await click(o,'revoke',box)
   await card(v,r.id).getByText('授权已撤回',{exact:true}).waitFor()
   assert(!(await state(v)).requests[0].reply)
   event(label+' 选点纠错、键盘提交与逐项审批、答复刷新、撤回通过。')
  }
  await o.context().close();await v.context().close()
 }
}
