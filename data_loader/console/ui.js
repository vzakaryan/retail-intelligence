'use strict';
const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const titles={normalized:['North Market','Relational tables · prices in cents'],ledger:['Market Foods','Flat journal · partitioned issues'],documents:['Express Grocer','Nested JSON · event stream']};
const title=k=>titles[k]?.[0]||k, pretty=k=>k.replaceAll('_',' ').replace(/^./,x=>x.toUpperCase());
const tabs=['Discover','Map fields','Preview','Reconcile','Schedule'];
let list,source,profile,schema,report,tab=0,target,preview,dirty=false,waiting=false;
const entries=Object.entries,keys=Object.keys;
const button=(label,op,cls='',disabled=false)=>`<button type="button" data-op="${esc(op)}" class="${cls}" ${disabled?'disabled':''}>${esc(label)}</button>`;
const options=(items,selected)=>items.map(i=>`<option ${i===selected?'selected':''} value="${esc(i)}">${esc(i)}</option>`).join('');
const select=(label,items,val,id)=>`<label>${esc(label)}<select id="${id}">${options(items,val)}</select></label>`;
const input=(label,val,id)=>`<label>${esc(label)}<input id="${id}" value="${esc(val)}"></label>`;
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+esc(pretty(h))+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const tiles=obj=>'<div class="tiles">'+entries(obj).map(([k,v])=>`<div class="card"><h3>${esc(pretty(k))}</h3><strong>${esc(v)}</strong></div>`).join('')+'</div>';
function note(text='',err=false){$('#note').textContent=text;$('#note').className=err?'error':''}
async function api(op,body={}){
 const r=await fetch('/api/'+(op?source.name+'/'+op:'sources'),{headers:{'X-Console':'local','Content-Type':'application/json'},...(op?{method:'POST',body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw Error(data.detail||'Request failed');return data;
}
async function work(fn){
 if(waiting)return; waiting=true;document.body.classList.add('busy');note('Working…');
 try{await fn()}catch(e){note(e.message,true)}finally{waiting=false;document.body.classList.remove('busy')}
}
function nav(){
 $('nav').innerHTML=list.sources.map(s=>button(title(s.name),'source:'+s.name,source.name===s.name?'sel':'')).join('');
 document.querySelectorAll('nav button').forEach((el,i)=>{el.innerHTML='<i>'+esc(el.textContent[0])+'</i>'+el.innerHTML+(list.sources[i].active?'<em>●</em>':'')});
 $('#badge').textContent=source.active?'●  Sync enabled · '+source.interval+'s':dirty?'Unsaved changes':'Sync paused';
}
async function openSource(name){
 if(dirty&&!confirm('Discard unsaved changes?'))return;
 const previous=source;source=list.sources.find(s=>s.name===name);
 try{
 const data=await api('discover');profile=data.profile;schema=data.schema;target=keys(profile.entities)[0];report=null;dirty=false;
 $('#title').textContent=title(name);$('#sub').textContent=(titles[name]?.[1]||'Registered reporting database')+'  ·  '+profile.source.tenant_id+' / '+profile.source.source_id;
 show(0)
 }catch(e){source=previous||source;nav();throw e}
}
function show(i){
 tab=i;note();nav();
 $('#steps').innerHTML=tabs.map((t,j)=>button((j+1)+'  '+t,'tab:'+j,i===j?'sel':'')).join('');
 $('#action').innerHTML=source.active?button('Pause sync','stop'):tab===0?button('Map fields →','tab:1','primary'):tab===1?button('Save draft','save')+' '+button('Run preview →','review','primary'):tab===2?button('Reconcile →','tab:3','primary'):tab===3?button('Schedule →','tab:4','primary',!report?.ready):'';
 $('article').innerHTML=[discover,mapper,previewPage,checks,schedule][i]();
 if(source.active)document.querySelectorAll('article input,article select,article button').forEach(b=>b.disabled=true)
}
function discover(){
 return tiles({tables:keys(schema).length,columns:Object.values(schema).reduce((a,v)=>a+keys(v).length,0),mapped_entities:keys(profile.entities).length})+
 '<div class="row"><h2>Source schema</h2>'+button('Refresh schema','refresh')+'</div><div class="grid">'+entries(schema).map(([t,cols])=>`<div class="card"><h3>${esc(t)} <span>${keys(cols).length} fields</span></h3>${entries(cols).map(([f,type])=>`<div>${esc(f)}<span>${esc(type)}</span></div>`).join('')}</div>`).join('')+'</div>'
}
const chosen=()=>profile.entities[target];
const split=v=>v.split(',').map(s=>s.trim()).filter(Boolean);
function changed(){dirty=true;report=null;nav();note('Draft changed. Save or run preview to review it again.')}
function mapping(obj,n,line=false){
 const cols=keys(schema[line&&obj.table?obj.table:chosen().entity]||{}),available=list.fields[n].filter(k=>!(k in obj.mapping)&&!(line&&['id',target.slice(0,-1)].includes(k)));
 const prefix=line?'line':'head';
 return `<div class="panel"><h2>${pretty(n)}</h2><p>Choose a column or enter a nested path. Required fields are marked *.</p>
 <datalist id="${prefix}cols">${options(cols)}</datalist>`+table(['Destination','Source field','Transformation',''],entries(obj.mapping).map(([key,r])=>[
 esc(key)+(list.required[n].includes(key)?' *':''),
 `<input aria-label="${prefix} ${key}" data-bind="${prefix}:${key}" list="${prefix}cols" value="${esc(typeof r==='string'?r:r.path||'')}" placeholder="Column or rule">`,
 button(typeof r=='string'?'Direct':keys(r).filter(x=>x!=='path').join(' · ')||'Direct','rule:'+prefix+':'+key),button('Remove','remove:'+prefix+':'+key)]))+
 `<div class="tools"><select aria-label="Add destination" id="${prefix}add">${options(available)}</select>${button('+ Field','add:'+prefix,'',!available.length)}</div></div>`
}
function mapper(){
 const e=chosen(),existing=keys(profile.entities),remaining=keys(list.fields).filter(n=>!existing.includes(n)&&!['receipt_items','invoice_items'].includes(n));
 let out='<div class="tools">'+existing.map(n=>button(pretty(n),'entity:'+n,n===target?'sel':'')).join('')+`<select aria-label="New entity" id="newentity">${options(remaining)}</select>`+button('+ Entity','new','',!remaining.length)+'</div>';
 if(!e)return out+'<p>Add a destination entity to start mapping.</p>';
 const fields=(obj,names)=>names.map(n=>input(pretty(n),obj[n]||'',n)).join('');
 return out+'<div class="panel"><div class="row"><h2>Source settings</h2>'+button('Remove entity','drop')+'</div><div class="form">'+select('Source table',[...new Set([e.entity,...keys(schema)])],e.entity,'entity')+fields(e,['order','cursor'])+'</div>'+
 (e.items?'<div class="form">'+fields(e.items,['section','table','parent'])+input('Line order',e.items.order,'lineorder')+'</div>':'')+
 '<details><summary>Grouping, partitions and lookups</summary><div class="form">'+fields(e,['group_by','consistent','union','json_fields'])+input('Sales recorder',profile.sales_recorder,'sales_recorder')+input('Purchase recorder',profile.purchase_recorder,'purchase_recorder')+'</div><p>Use comma-separated names for lists. Enter filters and lookup definitions as JSON.</p><div class="form">'+input('Equality filters',JSON.stringify(e.filters||{}),'filters')+input('Lookup joins',JSON.stringify(e.lookups||[]),'lookups')+'</div></details></div>'+
 mapping(e,target)+(e.items?mapping(e.items,target.slice(0,-1)+'_items',true):'')
}
function reviewPrompt(){return '<div class="panel"><h2>Review this draft</h2><p>Run a full import, replay and reconciliation in a temporary database. This reads the source three times.</p><br>'+button('Run preview','review','primary')+'</div>'}
function previewPage(){
 if(!report)return reviewPrompt();
 const sample=report.preview[preview]||[],fields=[...new Set(sample.flatMap(keys))];
 return tiles(report.counts)+'<div class="tools">'+keys(report.preview).map(n=>button(pretty(n),'sample:'+n,n===preview?'sel':'')).join('')+'</div><div class="panel"><h2>Transformed records</h2><p>Up to 20 rows per entity · temporary destination</p>'+table(fields,sample.map(r=>fields.map(k=>esc(r[k]))))+'</div>'+button('Run again','review')
}
function checks(){
 if(!report)return reviewPrompt();
 const stages=['baseline','replay','reconciliation'].filter(k=>report[k]);
 return `<div class="${report.ready?'good':'bad'}">${report.ready?'All checks passed · ready for approval':esc(report.issues.join(', '))}</div>`+
 '<div class="panel"><h2>Validation results</h2>'+table(['Stage','Inserted','Updated','Unchanged','Failed'],stages.map(k=>[pretty(k),...['inserted','updated','duplicates','failed'].map(x=>report[k][x])]))+
 stages.map(k=>entries(report[k].errors).map(([x,n])=>'<p>'+esc(x)+' · '+n+'</p>').join('')).join('')+'</div>'+
 entries(report.checks||{}).map(([name,v])=>'<h2>'+pretty(name)+'</h2>'+tiles(Object.fromEntries(entries(v).filter(([k,x])=>typeof x!=='object')))+(v.differences?.length?'<div class="bad">'+esc(JSON.stringify(v.differences))+'</div>':'')).join('')+button('Run again','review')
}
function schedule(){
 const last=source.last||{};
 return '<div class="panel"><h2>Incremental synchronization</h2><p>Runs immediately and repeats while the local server is running. Active schedules resume after restart.</p>'+
 input('Interval in seconds · 1–86400',source.interval,'seconds')+(source.active?'<div class="good">Schedule active</div>':report?.ready?button('Approve & start','start','primary'):'<p>Pass validation before starting.</p>')+
 '</div>'+(last.finished?'<div class="panel"><h2>Latest run</h2><p>'+esc(last.finished)+'</p>'+tiles({inserted:last.inserted??'—',updated:last.updated??'—',unchanged:last.duplicates??'—',failed:last.failed})+esc(last.error||'')+'</div>':'')+(!source.active&&!report?.ready?reviewPrompt():'')
}
const obj=prefix=>prefix==='line'?chosen().items:chosen();
const jsonKeys=['values','signs','constant','default'];
const ruleKeys=['path','factor','multiply_by','subtract','text','format','fallback','parts','direction',...jsonKeys];
function editRule(prefix,key){
 const current=obj(prefix).mapping[key],r=typeof current==='string'?{path:current}:current;
 $('#options').innerHTML='<p>'+esc(key)+' · JSON for constants, defaults, values and signs. Use commas for fallback and parts.</p><div class="form">'+ruleKeys.map(n=>n==='text'?select('Text',['','strip','lower','upper'],r.text,'rtext'):input(pretty(n),jsonKeys.includes(n)?JSON.stringify(r[n]):r[n],'r'+n)).join('')+'</div>'+['decimal_comma','required','guid'].map(n=>`<label><span><input type="checkbox" id="r${n}" ${r[n]?'checked':''}> ${pretty(n)}</span></label>`).join('');
 $('dialog').showModal();
 $('#rule').onsubmit=event=>{
 event.preventDefault();const rule={};
 try{for(const n of ruleKeys){const value=$('#r'+n).value;if(value)rule[n]=jsonKeys.includes(n)?JSON.parse(value):['fallback','parts'].includes(n)?split(value):value}
 for(const n of ['decimal_comma','required','guid'])if($('#r'+n).checked)rule[n]=true;
 obj(prefix).mapping[key]=rule;$('dialog').close();show(1);changed()
 }catch{alert('Check the JSON values in this rule.')}
 }
}
$('#cancel').onclick=()=>$('dialog').close();
$('article').addEventListener('input',event=>{
 const el=event.target,n=el.id,v=el.value,e=chosen();
 if(el.dataset.bind){
 const [prefix,key]=el.dataset.bind.split(':'),m=obj(prefix).mapping;
 if(typeof m[key]==='string')m[key]=v;else m[key].path=v
 }else if(['order','cursor','entity'].includes(n))e[n]=v;
 else if(['group_by','consistent','union','json_fields'].includes(n))e[n]=split(v);
 else if(['sales_recorder','purchase_recorder'].includes(n))profile[n]=v;
 else if(['section','table','parent','lineorder'].includes(n))e.items[n==='lineorder'?'order':n]=v;
 else if(['filters','lookups'].includes(n)){
 try{e[n]=JSON.parse(v);el.setCustomValidity('')}catch{el.setCustomValidity('Enter valid JSON');note('Invalid '+n,true);return}}
 else return;
 changed()
});
async function save(){await api('save',{profile});dirty=false;report=null;nav();note('Draft saved')}
async function refresh(){
 list=await api();source=list.sources.find(s=>s.name===source.name);profile.source.interval=source.interval;nav()
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-op]');if(!b)return;
 const invalid=$('article :invalid');if(invalid){invalid.reportValidity();return}
 const [op,arg,k]=b.dataset.op.split(':');
 work(async()=>{
 note();
 if(op==='source')return openSource(arg);
 if(op==='tab')return show(Number(arg));
 if(op==='refresh')return openSource(source.name);
 if(op==='entity'){target=arg;return show(1)}
 if(op==='sample'){preview=arg;return show(2)}
 if(op==='rule')return editRule(arg,k);
 if(op==='save')return save();
 if(op==='review'){
 if(dirty)await save();
 note('Importing and checking the draft…');
 report=await api('review');preview=keys(report.preview)[0];return show(report.ready?2:3)
 }
 if(op==='start'||op==='stop'){
 await api(op,op==='start'?{revision:report.revision,seconds:Number($('#seconds').value)}:{});
 await refresh();report=null;return show(4)
 }
 if(op==='new'){
 target=$('#newentity').value;
 const e=profile.entities[target]={entity:keys(schema)[0],mapping:Object.fromEntries(list.required[target].map(x=>[x,x]))};
 if(['receipts','invoices'].includes(target))e.items={section:'lines',mapping:{product:'product',quantity:'quantity',unit_price:'unit_price',amount:'amount'}}
 }
 if(op==='drop'){
 if(!confirm('Remove this entity from the draft?'))return;
 delete profile.entities[target];delete profile.minimum_rows?.[target];delete profile.minimum_rows?.[target.slice(0,-1)+'_items'];target=keys(profile.entities)[0]
 }
 if(op==='add'){const key=$('#'+arg+'add').value;obj(arg).mapping[key]=key}
 if(op==='remove')delete obj(arg).mapping[k];
 show(1);changed()
 })
});
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
setInterval(async()=>{if(waiting||!source?.active||tab!==4)return;const name=source.name;try{const data=await api();if(tab===4&&!waiting&&source.name===name&&source.active){list=data;source=list.sources.find(s=>s.name===name);show(4)}}catch{note('Server unavailable',true)}},2000);
work(async()=>{list=await api();await openSource(list.sources.find(s=>s.name==='normalized')?.name||list.sources[0].name)})
