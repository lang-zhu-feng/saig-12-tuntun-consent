'use strict'
// Pixel bounds of the local Wuhan export. Coordinates remain in this page.
function siteMap(){
 const markers=Boundary.sites.map(({name,lat,lon},i)=>{
  const x=((lon-113.8197)*2260/1.052-785)/5
  const merc=d=>Math.asinh(Math.tan(d*Math.PI/180))
  const y=((merc(30.9364)-merc(lat))*1735/(merc(30.9364)-merc(30.2413))-730)/3
  return '<button type="button" data-site="'+i+'" aria-label="选择'+name+'" aria-pressed="false" style="left:'+x+'%;top:'+y+'%">'+(i+1)+'</button>'
 }).join('')
 return '<div id="meeting" hidden><h3>公开会面点 · 武汉</h3><p>点图上编号或从列表选择。只向主人提交站名，不共享设备位置。</p>'+
 '<div class="map"><img src="/wuhan-osm.png" alt="武汉城区地图">'+markers+'</div>'+
 '<small>底图局部 © OpenStreetMap contributors，2018 · <a rel="noreferrer" target="_blank" href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a> · 站点坐标据中文维基百科 · 仅供选点</small>'+
 '<label>会面地点<select name="place"><option value="">请选择公开地铁站</option>'+Boundary.sites.map((s,i)=>'<option value="'+i+'">'+(i+1)+' · '+s.name+'</option>').join('')+'</select></label>'+
 '<button type="button" class="soft" id="locate">用我的位置估算距离</button><p role="status" id="distance">可选。仅在本页计算到各站的直线距离，不代表步行路程。</p></div>'
}
document.addEventListener('click',e=>{
 const marker=e.target.closest('[data-site]')
 if(marker){
   const place=field('place')
   place.value=marker.dataset.site
   place.dispatchEvent(new Event('input',{bubbles:true}))
   return
 }
 if(e.target.id!=='locate')return
 const status=$('#distance'),button=e.target
 const fail=msg=>{status.textContent=msg+'。可手动选点，或稍后重试。';button.disabled=false}
 if(!window.isSecureContext)return fail('当前页面非安全上下文，无法定位，请通过本机地址打开')
 if(!navigator.onLine)return fail('网络已断开，定位暂不可用')
 if(!navigator.geolocation)return fail('浏览器不支持定位')
 status.textContent='正在请求一次定位…'
 button.disabled=true
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
  if(!status.isConnected||$('#meeting').hidden){fail('已取消距离估算');return}
  const rad=x=>x*Math.PI/180
  const d=Boundary.sites.map((s,i)=>{
   const a=Math.sin(rad(s.lat-c.latitude)/2)**2+Math.cos(rad(c.latitude))*Math.cos(rad(s.lat))*Math.sin(rad(s.lon-c.longitude)/2)**2
   const km=12742*Math.asin(Math.sqrt(Math.min(1,a)))
   return (i+1)+' 号约 '+km.toFixed(1)+' 公里'
  })
  status.textContent='本机估算直线距离（非路线）　'+d.join('，')+'。请手动选择。'
  button.disabled=false
 },e=>fail(e.code===1?'未获定位许可':e.code===3?'定位超时':'无法取得设备位置'),{timeout:9000,maximumAge:0,enableHighAccuracy:false})
})
document.addEventListener('error',e=>{
 if(e.target.matches?.('.map img'))$('.map').replaceChildren(document.createTextNode('底图暂时无法载入，请从列表选择公开会面点。'))
},true)

