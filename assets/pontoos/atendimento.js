// Conversas privadas. O servidor decide quem pode ler e responder.
(function(root){
  const layout=`<div class="pt-head">
  <span class="pt-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 15v-3a9 9 0 0 1 18 0v4a5 5 0 0 1-5 5h-3M3 12h3a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2zm18 0h-3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2M11 21h2"/></svg></span>
  <div class="pt-heading"><h2 id="pt-title"></h2><div id="pt-caption"></div></div>
  <button type="button" id="pt-refresh" class="pt-icon" aria-label="Atualizar mensagens" title="Atualizar mensagens"><svg viewBox="0 0 24 24"><path d="M20 6v5h-5M4 18v-5h5M5 8a8 8 0 0 1 14-1l1 4M4 13l1 4a8 8 0 0 0 14-1"/></svg></button>
  <button type="button" id="pt-close" class="pt-icon" aria-label="Fechar conversa" title="Fechar"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
</div>
<div id="pt-network" role="status" hidden></div>
<div class="pt-work">
  <div id="pt-inbox">
    <div class="pt-search">
      <input id="pt-find" type="search" aria-label="Buscar oficina ou e-mail" maxlength="120" placeholder="Buscar oficina ou e-mail" autocomplete="off">
      <select id="pt-filter" aria-label="Filtrar conversas"><option value="all">Todas as conversas</option><option value="pending">Aguardando resposta</option><option value="unread">Não lidas</option><option value="resolved">Resolvidas</option></select>
    </div>
    <div id="pt-list" aria-label="Conversas"></div>
    <div id="pt-pages" hidden><button type="button" id="pt-prev">Anterior</button><span id="pt-page"></span><button type="button" id="pt-next">Próxima</button></div>
  </div>
  <div id="pt-choose" class="pt-center">
    <svg viewBox="0 0 24 24"><path d="M8 10h8M8 14h4M6 4h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9l-6 3V7a3 3 0 0 1 3-3Z"/></svg>
    <strong>Caixa de atendimento</strong>
    <span>Selecione uma conversa para ler e responder.</span>
  </div>
  <div id="pt-thread" hidden>
    <div id="pt-contact">
      <button id="pt-back" class="pt-icon" aria-label="Voltar às conversas" type="button"><svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
      <div class="pt-heading"><strong id="pt-name"></strong><span id="pt-address"></span></div>
      <button id="pt-account" type="button">Cadastro</button><button id="pt-finish" type="button" disabled>Resolver</button>
    </div>
    <div id="pt-status" hidden></div>
    <div id="pt-scroll" tabindex="0" aria-label="Histórico da conversa">
      <button type="button" id="pt-earlier" hidden>Mostrar mensagens anteriores</button>
      <div id="pt-empty" class="pt-center" hidden>
        <svg viewBox="0 0 24 24"><path d="M8 10h8M8 14h4M6 4h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9l-6 3V7a3 3 0 0 1 3-3Z"/></svg>
        <strong>Como podemos ajudar?</strong>
        <span>Conte o que aconteceu ou tire uma dúvida. A resposta da equipe aparecerá aqui, mesmo se você sair do PontoOS.</span>
      </div>
      <div id="pt-log" role="log" aria-label="Mensagens" aria-live="polite" aria-relevant="additions"></div>
    </div>
    <button type="button" id="pt-new" hidden>Ver mensagens novas ↓</button>
    <form id="pt-compose">
      <div id="pt-error" role="alert" hidden></div>
      <div class="pt-line">
        <textarea id="pt-text" aria-label="Mensagem" rows="2" placeholder="Escreva sua mensagem…" maxlength="2000" required></textarea>
        <button id="pt-send" type="submit" disabled><span>Enviar</span><svg viewBox="0 0 24 24"><path d="M3 3l18 9-18 9 3-9-3-9Zm3 9h15"/></svg></button>
      </div>
      <div class="pt-note"><span>Não compartilhe senhas, códigos ou dados de cartão.</span><span id="pt-length"></span></div>
    </form>
  </div>
</div>
`;
  const fmtClock=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const fmtDay=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short',year:'numeric'});
  const sameDay=(a,b)=>a.toDateString()===b.toDateString();
  const day=d=>sameDay(d,new Date())?'Hoje':fmtDay.format(d);
  const el=(tag,cls,text)=>{
    const item=document.createElement(tag);
    if(cls)item.className=cls;
    if(text!=null)item.textContent=text;
    return item;
  };
  const summary=row=>row.resolved?'Resolvida':row.staff?'Respondida':'Aguardando resposta';

  root.PontoAtendimento=function({staff,base,key,access,showProfile}){
    const $=id=>document.getElementById('pt-'+id);
    const dialog=el('dialog',staff?'pt-staff':'pt-client');
    dialog.id='pt-dialog';
    dialog.setAttribute('aria-labelledby','pt-title');
    dialog.innerHTML=layout;
    document.body.append(dialog);
    const trigger=$('launch'),box=$('text'),scroller=$('scroll'),log=$('log');
    const baseLabel=staff?'Atendimentos':'Suporte';
    const drafts=new Map();
    let active=false,epoch=0,serial=0,poll,debounce,selected=null,offset=0,listSignature='',fails=0;
    let busy=false,readPending=false,olderBusy=false,filtering=false;
    const visible=()=>!document.hidden&&active&&dialog.open;
    const nearBottom=()=>scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<=36;
    const notice=(id,message)=>{$(id).textContent=message||'';$(id).hidden=!message;};
    const target=ref=>staff?{owner:ref.key}:{};
    const ready=()=>access()&&active;
    function badge(n){
      $('badge').textContent=n>99?'99+':n?String(n):'';
      $('badge').hidden=!n;
      const label=baseLabel+(n?' · '+n+(staff?' conversa(s) não lida(s)':' mensagem(ns) não lida(s)'):'');
      trigger.setAttribute('aria-label',label);trigger.title=label;
    }
    function stale(){serial++;clearTimeout(poll);}
    async function call(body){
      const token=access();
      if(!token||!active)throw Error('Entre novamente para conversar com o suporte.');
      let r;
      try{
        r=await fetch(base+'/functions/v1/pontoos-atendimento',{
          method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),
          headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},
          body:JSON.stringify({...body,staff})
        });
      }catch{throw Error('Não foi possível confirmar a conexão. Verifique a internet e tente novamente.');}
      const data=await r.json().catch(()=>null);
      if(!r.ok||!data?.ok){
        const msg=r.status===401||r.status===403?'Acesso indisponível. Entre novamente.':data?.error||'Suporte indisponível. Tente novamente.';
        throw Object.assign(Error(msg),{status:r.status});
      }
      return data;
    }
    function schedule(delay){
      clearTimeout(poll);
      if(!ready()||document.hidden)return;
      const normal=dialog.open?6000:staff?20000:45000;
      poll=setTimeout(refresh,delay??Math.min(90000,normal*Math.pow(2,Math.min(fails,4))));
    }
    function renderInbox(data){
      badge(data.unread);
      const signature=JSON.stringify([data.items,data.more,offset,selected?.key]);
      if(signature===listSignature)return;
      listSignature=signature;
      const list=$('list'),top=list.scrollTop,focused=document.activeElement?.dataset?.conversation;
      const fragment=document.createDocumentFragment();
      let restore;
      for(const row of data.items){
        const button=el('button','pt-row');button.type='button';
        button.dataset.conversation=row.owner;
        button.setAttribute('aria-pressed',String(row.owner===selected?.key));
        const name=row.company||row.email||'Cliente',time=new Date(row.updated);
        const line=el('span','pt-rowtitle');
        line.append(el('strong','',name),el('time','',sameDay(time,new Date())?fmtClock.format(time):time.toLocaleDateString('pt-BR')));
        const foot=el('span','pt-rowtitle');
        foot.append(el('span',row.resolved?'pt-done':row.staff?'':'pt-wait',summary(row)));
        if(row.unread)foot.append(el('span','pt-count',row.unread));
        button.append(line,el('span','pt-snippet',(row.staff?'Equipe · ':'')+row.preview),foot);
        button.addEventListener('click',()=>select(row));
        fragment.append(button);
        if(focused===row.owner)restore=button;
      }
      if(!data.items.length)fragment.append(el('p','pt-none',offset||$('find').value||$('filter').value!=='all'?'Nenhuma conversa neste filtro.':'Nenhum atendimento ainda. As mensagens dos clientes aparecerão aqui.'));
      list.replaceChildren(fragment);
      list.scrollTop=top;
      restore?.focus({preventScroll:true});
      $('pages').hidden=!offset&&!data.more;
      $('prev').disabled=!offset;$('next').disabled=!data.more;$('page').textContent='Página '+(offset/30+1);
    }
    function inputState(){
      const draft=selected?.draft;
      box.disabled=!draft||draft.waiting;
      $('send').disabled=box.disabled||!box.value.trim();
      $('send').querySelector('span').textContent=draft?.waiting?'Enviando…':draft?.request?'Reenviar':'Enviar';
      $('length').textContent=box.value.length+'/2000';
      $('finish').disabled=!selected?.last||!!draft?.waiting||selected.last!==selected.displayed;
      notice('error',draft?.error);
    }
    function chatStatus(ref,data){
      ref.last=data.last;ref.unread=data.unread;ref.resolved=data.resolved;
      if(!staff)badge(data.unread);
      $('finish').hidden=!!data.resolved;
      const answered=data.messages.at(-1)?.staff;
      if(answered!=null)ref.answered=answered;
      notice('status',data.resolved?'Atendimento resolvido. Uma nova mensagem reabre a conversa.':
        !data.last?'':ref.answered?(staff?'Resposta enviada':'Resposta da equipe'):(staff?'Aguardando sua resposta':'Aguardando resposta do suporte'));
      $('status').classList.toggle('pt-ok',!!data.resolved);
      inputState();
    }
    function bubbles(rows,previous){
      const fragment=document.createDocumentFragment();
      for(const message of rows){
        const d=new Date(message.sent),mine=message.staff===staff;
        if(!previous||!sameDay(previous,d))fragment.append(el('div','pt-day',day(d)));
        const line=el('div','pt-bubble '+(mine?'pt-own':'pt-other'));
        const by=mine?'Você':staff?'Cliente':'Suporte PontoOS';
        line.append(el('strong','pt-by',by),el('div','pt-body',message.body),el('time','',fmtClock.format(d)));
        fragment.append(line);previous=d;
      }
      return fragment;
    }
    function renderThread(ref,data){
      const rows=data.messages.filter(m=>m.seq>ref.displayed);
      const bottom=ref.follow||!ref.displayed||nearBottom();
      if(rows.length){
        if(!ref.first){
          ref.first=rows[0];$('earlier').hidden=!data.older;
        }
        log.append(bubbles(rows,ref.lastTime));
        ref.lastTime=new Date(rows.at(-1).sent);
        ref.displayed=rows.at(-1).seq;
      }
      $('empty').hidden=staff||!!data.last;
      chatStatus(ref,data);
      if(rows.length){
        if(bottom){scroller.scrollTop=scroller.scrollHeight;$('new').hidden=true;}
        else $('new').hidden=false;
        ref.follow=false;
      }
      if(ref.displayed===data.last)void acknowledge();
    }
    async function acknowledge(){
      const ref=selected;
      if(readPending||!ref?.unread||!visible()||!document.hasFocus()||!nearBottom()||ref.displayed!==ref.last)return;
      const last=ref.last;readPending=true;
      try{
        const ack=await call({action:'read',...target(ref),last});
        if(selected!==ref||!visible()||last!==ref.last||!ack.read)return;
        ref.unread=0;
        if(staff){listSignature='';schedule(300);}
        else badge(0);
      }catch{/* A próxima atualização tentará novamente. */}
      finally{if(selected===ref)readPending=false;}
    }
    async function earlier(){
      const ref=selected;
      if(olderBusy||!ref?.first)return;
      olderBusy=true;$('earlier').disabled=true;
      try{
        const data=await call({action:'thread',...target(ref),before:ref.first.seq});
        if(selected!==ref||!visible())return;
        const rows=data.messages,oldHeight=scroller.scrollHeight,top=scroller.scrollTop;
        if(rows.length){
          if(sameDay(new Date(rows.at(-1).sent),new Date(ref.first.sent)))log.firstElementChild?.remove();
          log.prepend(bubbles(rows));ref.first=rows[0];
        }
        $('earlier').hidden=!data.older;
        scroller.scrollTop=top+scroller.scrollHeight-oldHeight;
      }catch(e){if(selected===ref)notice('network',e.message);}
      finally{if(selected===ref){olderBusy=false;$('earlier').disabled=false;}}
    }
    async function refresh(){
      if(!ready()||document.hidden||busy||filtering)return;
      stale();
      const run=serial,ref=selected,open=dialog.open;
      const requests=[];
      if(!open)requests.push(call({action:'badge'}));
      else{
        if(staff)requests.push(call({action:'inbox',filter:$('filter').value,search:$('find').value,offset}));
        if(ref)requests.push(call({action:'thread',...target(ref),after:ref.displayed}));
      }
      try{
        const responses=await Promise.all(requests);
        if(!ready()||run!==serial||open!==dialog.open||document.hidden)return;
        fails=0;notice('network','');trigger.classList.remove('pt-offline');
        if(!open)badge(responses[0].unread);
        else{
          if(staff)renderInbox(responses[0]);
          if(ref)renderThread(ref,responses.at(-1));
        }
      }catch(e){
        if(run!==serial||!active)return;
        fails++;trigger.classList.add('pt-offline');
        if(e.status===401||e.status===403||e.status===404&&ref&&staff){
          clearSelection();$('list').replaceChildren();listSignature='';
          if(!staff||e.status!==404){drafts.clear();badge(0);}
        }
        notice('network',e.message);
      }finally{
        if(run===serial)schedule(ref&&ref.displayed<ref.last&&!fails?200:undefined);
      }
    }
    function clearSelection(){
      stale();selected=null;readPending=false;olderBusy=false;
      dialog.classList.remove('pt-selected');
      $('thread').hidden=true;$('choose').hidden=!staff;
      box.value='';log.replaceChildren();$('name').textContent=$('address').textContent='';
      $('earlier').disabled=false;$('earlier').hidden=$('empty').hidden=$('new').hidden=true;
      notice('error','');notice('status','');inputState();
    }
    function select(row){
      if(busy)return;
      clearSelection();
      const id=staff?row.owner:'mine';
      const draft=drafts.get(id)||{value:'',waiting:false,error:'',request:null};
      drafts.set(id,draft);
      selected={key:id,draft,last:0,displayed:0,unread:0,follow:true};
      $('thread').hidden=false;$('choose').hidden=true;dialog.classList.add('pt-selected');
      if(staff){
        $('name').textContent=row.company||'Cliente';$('address').textContent=row.email;
        $('finish').hidden=false;
        $('list').querySelectorAll('[data-conversation]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.conversation===id)));
      }
      box.value=draft.value;inputState();
      notice('status','Carregando conversa…');
      if(window.matchMedia('(min-width: 761px)').matches)box.focus({preventScroll:true});
      void refresh();
    }
    async function perform(resolve){
      const ref=selected;
      if(!ref||busy||!ready()||!visible()||(!resolve&&!box.value.trim()))return;
      const draft=ref.draft,old=epoch;
      if(resolve&&(!staff||!ref.last||ref.last!==ref.displayed||ref.resolved))return;
      if(resolve&&box.value.trim()){notice('error','Envie ou apague seu rascunho antes de resolver.');return;}
      if(!resolve&&!draft.request)draft.request=crypto.randomUUID();
      const body=resolve?{action:'resolve',last:ref.last}:{action:'message',body:box.value.trim(),clientId:draft.request};
      busy=true;draft.waiting=true;draft.error='';stale();inputState();
      try{
        await call({...body,...target(ref)});
        if(old!==epoch)return;
        if(!resolve){draft.value='';draft.request=null;box.value='';ref.follow=true;}
      }catch(e){
        if(old===epoch)draft.error=e.message;
      }finally{
        if(old===epoch){
          busy=false;draft.waiting=false;inputState();
          if(visible()&&!resolve&&matchMedia('(min-width: 761px)').matches)box.focus({preventScroll:true});
          void refresh();
        }
      }
    }
    function open(){
      if(!ready()||dialog.open||busy)return;
      stale();notice('network','');dialog.showModal();
      if(staff){$('find').focus();void refresh();}
      else select(null);
    }
    function close(){
      if(!dialog.open)return;
      dialog.close();clearSelection();clearTimeout(debounce);filtering=false;
      listSignature='';offset=0;$('list').replaceChildren();$('find').value='';$('filter').value='all';$('pages').hidden=true;
      schedule(250);
    }
    function reset(){
      active=false;epoch++;busy=false;fails=0;close();clearTimeout(debounce);clearTimeout(poll);
      drafts.clear();clearSelection();badge(0);notice('network','');trigger.classList.remove('pt-offline');
    }
    function start(){reset();active=true;void refresh();}
    function search(){
      offset=0;filtering=true;stale();clearTimeout(debounce);
      debounce=setTimeout(()=>{filtering=false;$('list').scrollTop=0;void refresh();},230);
    }
    $('title').textContent=staff?'Atendimentos':'Suporte PontoOS';
    $('caption').textContent=staff?'Conversas com clientes':'Converse com a equipe de atendimento';
    $('inbox').hidden=$('contact').hidden=!staff;
    $('account').hidden=!showProfile;
    $('find').addEventListener('input',search);$('filter').addEventListener('change',search);
    for(const [id,step] of [['prev',-30],['next',30]])$(id).addEventListener('click',()=>{
      offset=Math.max(0,offset+step);$('list').scrollTop=0;void refresh();
    });
    trigger.addEventListener('click',open);
    $('close').addEventListener('click',close);
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    $('refresh').addEventListener('click',()=>{if(!staff&&!selected)select(null);else void refresh();});
    $('back').addEventListener('click',()=>{if(!busy){clearSelection();$('find').focus();void refresh();}});
    $('account').addEventListener('click',()=>{if(selected&&!busy&&staff&&showProfile){const id=selected.key;close();showProfile(id);}});
    $('finish').addEventListener('click',()=>void perform(true));
    $('compose').addEventListener('submit',event=>{event.preventDefault();void perform(false);});
    box.addEventListener('input',()=>{
      if(!selected)return;
      Object.assign(selected.draft,{value:box.value,request:null,error:''});inputState();
    });
    box.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&!matchMedia('(pointer: coarse)').matches){event.preventDefault();void perform(false);}
    });
    $('earlier').addEventListener('click',earlier);
    $('new').addEventListener('click',()=>{scroller.scrollTop=scroller.scrollHeight;$('new').hidden=true;void acknowledge();});
    scroller.addEventListener('scroll',()=>{if(nearBottom()){$('new').hidden=true;void acknowledge();}},{passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stale();else void refresh();});
    window.addEventListener('focus',()=>void acknowledge());
    window.addEventListener('online',()=>void refresh());
    window.addEventListener('pagehide',()=>{stale();if(dialog.open)close();clearTimeout(poll);drafts.clear();});
    window.addEventListener('pageshow',e=>{if(e.persisted)void refresh();});
    return {start,reset,open,refresh};
  };
})(globalThis);
