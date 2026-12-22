// A nova estrutura salva o texto e as medidas separadamente. Não substitui o
// HTML dos mascotes, dos ícones ou da demonstração por uma cópia anterior.
(() => {
  'use strict';
  const root = 'https://aupostgiomaomermcath.supabase.co';
  const headers = {apikey:'sb_publishable__-nw0FkKFzJHTq2pQvVuTQ_-SMxgu3t'};
  const key = 'pontoos_landing_visual_editor_v2';
  const blocks = [...document.querySelectorAll('[data-edit]')];
  const launch = document.getElementById('p2-editor-launch');
  const bar = document.createElement('div');
  bar.id='p2-editor-bar';
  bar.hidden=true;
  bar.innerHTML='<span role="status"></span><button data-action="save">Salvar</button><button data-action="exit">Concluir</button><button data-action="cancel">Cancelar</button>';
  const info = bar.querySelector('span');
  const ruleX=document.createElement('div'), ruleY=document.createElement('div');
  ruleX.className='guide guide-x';
  ruleY.className='guide guide-y';
  document.body.append(bar,ruleX,ruleY);
  let editing=false, changed=false, selected, drag;
  const elements = new Map();
  const props = ['x','y','w','h'];
  blocks.forEach(block=>{
    const fields=[];
    const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())) {
      if(!node.textContent.trim() || node.parentElement.closest('svg'))continue;
      fields.push(node);
    }
    elements.set(block,fields);
  });
  function apply(data) {
    if(editing || changed || data?.version!==2 || !data.blocks) return;
    blocks.forEach(block=>{
      const entry = data.blocks[block.dataset.edit];
      if(!entry) return;
      elements.get(block).forEach((node,i)=>{
        if(typeof entry.text?.[i]==='string') node.textContent=entry.text[i];
      });
      props.forEach(prop=>{
        const value=entry[prop];
        if(Number.isFinite(value) && Math.abs(value)<=2400 && ('xy'.includes(prop) || value>0))
          block.style.setProperty('--editor-'+prop, value+'px');
      });
    });
  }
  try { apply(JSON.parse(localStorage.getItem(key))); } catch {}
  fetch(root+'/rest/v1/pontoos_site_layout?id=eq.landing&select=layout',{headers})
    .then(res=>res.ok?res.json():[]).then(rows=>apply(rows[0]?.layout)).catch(()=>{});
  function choose(block) {
    selected?.classList.remove('selected');
    selected=block;
    selected?.classList.add('selected');
  }
  function start() {
    editing=true;
    bar.hidden=false;
    info.textContent=matchMedia('(min-width:991px)').matches?'Clique para editar. Arraste as alças para mover ou ajustar o tamanho.':'Toque em um texto para editar.';
    document.body.classList.add('p2-editing');
    blocks.forEach(block=>{
      const inputs=elements.get(block).map(node=>{
        const field=document.createElement('span');
        field.contentEditable='plaintext-only';
        node.replaceWith(field);
        field.append(node);
        return field;
      });
      elements.set(block,inputs);
      for(const [action,label] of Object.entries({move:'⠿',left:'↔',right:'↔',resize:'↘'})) {
        const grip=document.createElement('span');
        grip.className='edit-handle '+action;
        grip.dataset.grip=action;
        grip.textContent=label;
        block.append(grip);
      }
    });
  }
  function finish() {
    choose(null);
    blocks.forEach(block=>{
      block.querySelectorAll('.edit-handle').forEach(el=>el.remove());
      elements.set(block,elements.get(block).map(field=>{
        const node=document.createTextNode(field.textContent);
        field.replaceWith(node);
        return node;
      }));
    });
    editing=false;
    bar.hidden=true;
    document.body.classList.remove('p2-editing');
  }
  const measure=(block,k)=>parseFloat(block.style.getPropertyValue('--editor-'+k)) || 0;
  async function save() {
    const data={version:2,blocks:{}};
    blocks.forEach(block=>{
      const entry={text:elements.get(block).map(el=>el.textContent)};
      props.forEach(k=>{if(measure(block,k))entry[k]=measure(block,k)});
      data.blocks[block.dataset.edit]=entry;
    });
    changed=true;
    let session;
    try {
      localStorage.setItem(key,JSON.stringify(data));
      session=JSON.parse(localStorage.getItem('pontoos_auth_session_v1'));
    } catch { info.textContent='Não foi possível salvar neste dispositivo.'; return false; }
    const token=session?.access_token || session?.accessToken;
    if(!token) {
      info.textContent='Salvo neste dispositivo. Entre no PontoOS com a conta administradora para publicar.';
      return true;
    }
    info.textContent='Publicando…';
    try {
      const response=await fetch(root+'/functions/v1/pontoos-save-site-layout',{
        method:'POST',headers:{...headers,'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({layout:data})
      });
      if(!response.ok) throw new Error();
      info.textContent='Alterações publicadas.';
      return true;
    } catch { info.textContent='A publicação falhou. O rascunho ficou salvo neste dispositivo.'; return false; }
  }
  launch.addEventListener('click',start);
  bar.addEventListener('click',async event=>{
    const action=event.target.dataset.action;
    if(!action) return;
    if(action==='cancel') return location.reload();
    bar.querySelectorAll('button').forEach(b=>b.disabled=true);
    const ok=await save();
    bar.querySelectorAll('button').forEach(b=>b.disabled=false);
    if(ok && action==='exit') finish();
  });
  document.addEventListener('click',event=>{
    if(!editing) return;
    const block=event.target.closest('[data-edit]');
    if(block) {
      if(event.target.closest('a,[role=tab]')) event.preventDefault();
      choose(block);
    }
  },true);
  document.addEventListener('pointerdown',event=>{
    const grip=event.target.closest('[data-grip]');
    if(!editing || !grip) return;
    event.preventDefault();
    const block=grip.parentElement;
    const rect=block.getBoundingClientRect();
    drag={block,rect,type:grip.dataset.grip,x:event.clientX,y:event.clientY,tx:measure(block,'x'),ty:measure(block,'y')};
    choose(block);
    grip.setPointerCapture(event.pointerId);
  });
  function snap(value,targets,rule,prop) {
    let best=7,match=value;
    for(const t of targets) if(Math.abs(t-value)<best) { best=Math.abs(t-value);match=t; }
    rule.style[prop]=match+'px';
    rule.style.display=best<7?'block':'none';
    return match;
  }
  document.addEventListener('pointermove',event=>{
    if(!drag) return;
    const {block,rect,type,tx,ty}=drag;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    const set=(k,v)=>block.style.setProperty('--editor-'+k,Math.round(v)+'px');
    if(type==='move') { set('x',tx+dx);set('y',ty+dy);return; }
    const others=blocks.filter(el=>el!==block).map(el=>el.getBoundingClientRect());
    const xs=others.flatMap(r=>[r.left,r.right,r.left+r.width/2]);
    const end=snap((type==='left'?rect.left:rect.right)+dx,xs,ruleX,'left');
    const width=Math.max(120,type==='left'?rect.right-end:end-rect.left);
    set('w',width);
    if(type==='left') set('x',tx+rect.width-width);
    if(type==='resize') {
      const ys=others.flatMap(r=>[r.top,r.bottom,r.top+r.height/2]);
      set('h',Math.max(60,snap(rect.bottom+dy,ys,ruleY,'top')-rect.top));
    }
  });
  const endDrag=()=>{drag=null;ruleX.style.display=ruleY.style.display='none'};
  document.addEventListener('pointerup',endDrag);
  document.addEventListener('pointercancel',endDrag);
})();
