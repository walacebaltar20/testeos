import { build,company,models,ufCodes,localTime } from '../../supabase/functions/pontoos-fiscal/payload.js';

const escape=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const day=d=>new Date(d).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const states={pendente:'A confirmar',processando:'Processando',autorizado:'Autorizada',rejeitado:'Rejeitada',cancelado:'Cancelada',denegado:'Denegada'};
const palettes={pendente:'wait',processando:'wait',autorizado:'ok',rejeitado:'bad',cancelado:'bad',denegado:'bad'};
const glyphs={add:'plus',refresh:'refresh',note:'doc',company:'company',back:'back',check:'check'};
const icon=k=>glyphs[k]?`<svg class="os-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><use href="assets/pontoos/icones.svg?v=2#i-${glyphs[k]}"/></svg>`:'';
const btn=(id,label,glyph='',primary=false,disabled=false)=>`<button type="button" class="btn${primary?' btn-primary':''}" data-fx="${escape(id)}" ${disabled?'disabled':''}>${icon(glyph)}${escape(label)}</button>`;
const submit=(label,glyph='')=>`<button class="btn btn-primary" type="submit">${icon(glyph)}${escape(label)}</button>`;
const options=(list,value)=>Object.entries(list).map(([v,l])=>`<option value="${escape(v)}" ${String(value??'')===v?'selected':''}>${escape(l)}</option>`).join('');
const textField=(key,label,value='',span=1,attrs='')=>`<div class="field fx-col-${span}"><label for="fx-${key}">${escape(label)}</label><input name="${key}" id="fx-${key}" value="${escape(value)}" ${attrs}></div>`;
const sel=(key,label,value,opts,span=1,attrs='')=>`<div class="field fx-col-${span}"><label for="fx-${key}">${escape(label)}</label><select name="${key}" id="fx-${key}" ${attrs}>${options(opts,value)}</select></div>`;
const req='required',digits='inputmode="numeric"',num='inputmode="decimal"';
const block=(name,inside,extra='')=>`<section class="fx-block"><div class="fx-top"><h4>${escape(name)}</h4>${extra}</div><div class="fx-grid">${inside}</div></section>`;
const okMessage=t=>`<div class="fx-info">${escape(t)}</div>`;
const asDict=keys=>Object.fromEntries(keys.map(x=>[x,x]));
const ufOptions={'':'Selecionar',...asDict(Object.keys(ufCodes))};
const services=m=>['nfse','nfsen'].includes(m);
function address(a={}){
  return sel('uf','UF',a.uf,ufOptions,1,req)+
    textField('city','Município',a.city,2,'required list="fx-cities" autocomplete="off"')+
    '<datalist id="fx-cities"></datalist>'+textField('ibge','IBGE do município',a.ibge,1,req+' '+digits+' maxlength="7"')+
    textField('zip','CEP',a.zip,1,req+' '+digits+' maxlength="9"')+textField('street','Logradouro',a.street,2,req)+
    textField('number','Número',a.number,1,req)+textField('district','Bairro',a.district,2,req);
}
const choices=new Map();
function cities(form,companyForm){
  const uf=form.elements.namedItem('uf');
  if(!uf)return;
  const field=k=>form.elements.namedItem(k);
  async function update(reset){
    const state=uf.value;
    if(reset){
      field('city').value=field('ibge').value='';
      if(companyForm)field('zone').value=state==='AC'?'-05':['AM','MT','MS','RO','RR'].includes(state)?'-04':'-03';
    }
    const list=form.querySelector('#fx-cities');
    list.replaceChildren();
    if(!Object.hasOwn(ufCodes,state))return;
    try{
      if(!choices.has(state)){
        const r=await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados/'+state+'/municipios?orderBy=nome',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
        if(r.ok)choices.set(state,(await r.json()).map(x=>({name:x.nome,code:String(x.id)})));
      }
      if(!form.isConnected||uf.value!==state)return;
      const rows=choices.get(state)||[];
      list.innerHTML=rows.map(x=>`<option value="${escape(x.name)}">${escape(x.code)}</option>`).join('');
      sync('city');
    }catch{ /* Digitação manual também funciona sem o diretório do IBGE. */ }
  }
  function sync(key){
    const rows=choices.get(uf.value)||[];
    const found=rows.find(x=>key==='city'?x.name.localeCompare(field('city').value.trim(),'pt-BR',{sensitivity:'base'})===0:x.code===field('ibge').value);
    if(found){field('ibge').value=found.code;field('city').value=found.name;}
    else if(key==='city'&&rows.length)field('ibge').value='';
  }
  uf.addEventListener('change',()=>update(true));
  for(const k of ['city','ibge'])field(k).addEventListener('change',()=>sync(k));
  update(false);
}
function product(item,i,crt,count){
  const k='i'+i+'.',simple=['1','4'].includes(crt);
  const input=(name,label,size=1,attrs='',fallback='')=>textField(k+name,label,item[name]??fallback,size,attrs);
  const taxCodes=simple?['102','103','300','400','500']:['00','40','41','60'];
  const contributions=['01','02','04','05','06','07','08','09','49','99'];
  const rate=name=>input(name+'Rate',name.toUpperCase()+' (%)',1,num);
  return block('Produto '+(i+1),
    input('description','Descrição',2,req)+input('sku','Código interno',1,req)+input('unit','Unidade',1,req,'UN')+
    input('qty','Quantidade',1,req+' '+num,'1')+input('price','Preço unitário (R$)',1,req+' '+num)+
    input('ncm','NCM',1,req+' '+digits)+input('cfop','CFOP',1,req+' '+digits)+
    input('cest','CEST, se aplicável',1,digits)+input('origin','Origem ICMS (0–8)',1,req+' '+digits)+
    sel(k+'icms',simple?'CSOSN':'CST de ICMS',item.icms,{'':'Selecionar',...asDict(taxCodes)},1,req)+rate('icms')+
    ['pis','cofins'].map(n=>sel(k+n,'CST de '+n.toUpperCase(),item[n],{'':'Selecionar',...asDict(contributions)},1,req)+rate(n)).join('')+
    `<details class="fx-col-4" ${item.cst?'open':''}><summary>IBS e CBS, quando aplicáveis</summary><div class="fx-grid">${
       input('cst','CST',1,digits)+input('classification','Classificação',1,digits)+input('base','Base (R$)',2,num)+
       input('cbs','CBS (%)',1,num)+input('ibsUF','IBS estadual (%)',1,num)+input('ibsCity','IBS municipal (%)',1,num)
    }</div></details>`,count>1?btn('remove:'+i,'Remover'):'');
}
function serviceFields(d,p){
  const national=d.model==='nfsen';
  return block('Serviço',
    `<div class="field fx-col-4"><label for="fx-description">Descrição do serviço prestado</label><textarea id="fx-description" name="description" maxlength="1500" required>${escape(d.description)}</textarea></div>`+
    textField('price','Valor do serviço (R$)',d.price,1,req+' '+num)+textField('competence','Competência',d.competence||localTime(p.zone).slice(0,10),1,'type="date" required')+
    textField('location','IBGE da prestação',d.location??p.ibge,1,req+' '+digits)+textField('iss','ISS (%)',d.iss,1,req+' '+num)+
    sel('retained','ISS retido',d.retained,{'':'Selecionar','1':'Não','2':'Pelo tomador'},1,req)+
    (national?textField('national','Código nacional ISS',d.national,1,req+' '+digits)+textField('nbs','NBS',d.nbs,1,digits):
      textField('list','Item da lista de serviços',d.list,1,req)+textField('cnae','CNAE',d.cnae,1,digits))+
    textField('localTax','Cód. tributário municipal',d.localTax)+
    (national?textField('special','Regime especial (0–6)',d.special,1,req+' '+digits)+
      (['1','2'].includes(p.crt)?sel('simple','Apuração do Simples',d.simple,{'':'Selecionar','1':'Federal e municipal no Simples','2':'Só federal no Simples','3':'Fora do Simples'},2,req):'')+
      textField('pisCofins','CST PIS/COFINS',d.pisCofins,1,digits)+
      `<details class="fx-col-4" ${d.federal?'open':''}><summary>Percentual total de tributos</summary><div class="fx-grid">${
       textField('federal','Federais (%)',d.federal,1,num)+textField('stateTax','Estaduais (%)',d.stateTax,1,num)+textField('localRate','Municipais (%)',d.localRate,1,num)
      }</div></details>`:''));
}
function customerFields(d,customers){
  const c=d.customer||{},retail=d.model==='nfce';
  return block(retail?'Consumidor (opcional)':'Cliente',
    sel('client','Clientes cadastrados',d.client,{'':'Preencher manualmente',...Object.fromEntries(customers.map((x,i)=>['c'+i,x.name+' · '+(x.document||x.phone)]))},2)+
    textField('name','Nome ou razão social',c.name,2,retail?'':req)+textField('doc','CPF ou CNPJ',c.doc,2,retail?'':req)+textField('email','E-mail (opcional)',c.email,2,'type="email"')+
    (retail?'':address(c))+(d.model==='nfe'?sel('indIE','Inscrição estadual',d.indIE,{'':'Selecionar','1':'Contribuinte','2':'Isento','9':'Não contribuinte'},1,req)+textField('ie','IE do cliente',c.ie):''));
}
function documents(rows){
  if(!rows.length)return `<div class="fx-empty">${icon('note')}<strong>Nenhuma nota neste ambiente</strong><span>O histórico vai aparecer aqui após o primeiro envio.</span></div>`;
  return rows.map((r,i)=>`<article class="fx-row">
    <div><strong>${models[r.model]} ${r.result.number?'nº '+escape(r.result.number):''}</strong><small>${escape(day(r.created_at))} · ${r.provider==='wlg'?'WLG Sistemas':'Histórico anterior'}</small></div>
    <div><strong>${escape(r.source_label)}</strong><small>${escape(money(r.total))}</small></div>
    <span class="fx-tag ${palettes[r.state]}">${states[r.state]}</span>
    <div class="fx-actions">${['pendente','processando','autorizado'].includes(r.state)?btn('consult:'+i,'Consultar','refresh'):''}
      ${['pdf','xml'].map(k=>r.result[k]&&/^https:\/\//.test(r.result[k])?`<a class="btn" target="_blank" rel="noopener noreferrer" href="${escape(r.result[k])}">${k.toUpperCase()}</a>`:'').join('')}
    </div>
    <details><summary>${escape(r.result.message||'Ver referência e detalhes')}</summary>
      <small>Referência ${escape(r.ref)}</small>
      ${[['key','Chave'],['series','Série'],['protocol','Protocolo']].map(([k,l])=>r.result[k]?`<small>${l} ${escape(r.result[k])}</small>`:'').join('')}
    </details></article>`).join('');
}
export function mount(root,{sources,request}){
  const env='homologacao';
  let profile=null,seed=null,rows=[],more=false,offset=0,view='home',draft=null;
  let busy=false,disposed=false,paused=false,timer,checks=0,cache;
  const lifecycle=new AbortController();
  const get=s=>root.querySelector(s);

  const available=()=>Boolean(profile?.wlg);
  const viaWlg=model=>model==='nfe'&&profile?.wlg;
  const enabled=model=>viaWlg(model);
  const cnpj=()=>profile?.company?.cnpj;
  const api=(action,fields={})=>request({action,env,...fields},lifecycle.signal);
  function message(msg,error=false){
    const el=get('#fx-message');
    if(!el||disposed)return;
    el.className=error?'fx-info bad':'fx-info';el.textContent=msg||'';el.hidden=!msg;
    if(error&&!paused)el.scrollIntoView({block:'nearest'});
  }
  function busyUI(value){
    busy=value;
    root.setAttribute('aria-busy',String(value));
    root.querySelectorAll('button:not(:disabled),fieldset:not(:disabled),select[name=environment]:not(:disabled)').forEach(el=>{
      if(value){el.disabled=true;el.dataset.fxBusy='1';}
    });
    if(!value)root.querySelectorAll('[data-fx-busy]').forEach(el=>{el.disabled=false;delete el.dataset.fxBusy;});
  }
  async function run(fn){
    if(busy||disposed)return;
    clearTimeout(timer);
    busyUI(true);
    try{await fn();}catch(e){
      if(!disposed)message(e instanceof TypeError?'Falha de conexão. Atualize o histórico antes de reenviar.':e.message,true);
    }finally{
      if(!disposed){busyUI(false);schedule();}
    }
  }
  function frame(title,content,buttons=''){
    if(disposed)return;
    root.innerHTML=`<div class="fx-wrap">
      <div class="fx-top"><div><h3>${escape(title)}</h3><small>Homologação · sem valor fiscal</small></div>
      <div class="fx-actions">${buttons}</div></div>
      <div id="fx-message" role="status" aria-live="polite" hidden></div>${content}</div>`;
    if(busy)busyUI(true);
  }
  function schedule(){
    clearTimeout(timer);
    if(disposed||paused||view!=='home'||checks>=8||document.hidden)return;
    const pending=rows.filter(r=>['pendente','processando'].includes(r.state)&&!r.result.notFound);
    if(!pending.length||!available())return;
    timer=setTimeout(()=>{if(!document.hidden)run(()=>consult(pending[checks++%pending.length].ref,false));},12000);
  }
  function home(){
    view='home';draft=null;
    const p=profile?.company;
    frame('Notas fiscais · WLG Sistemas',`<div class="fx-company">
      ${icon('note')}<div><strong>Emissor gratuito da WLG</strong><small>Para NF-e, NFC-e e NFS-e, acesse o portal da WLG. Aqui você pode testar a NF-e sem valor fiscal.</small></div>
      <a class="btn btn-primary" href="https://app.wlgsistemas.com.br/" rel="noopener noreferrer" target="_blank">Abrir emissor WLG ↗</a></div>
      <div class="fx-company">
      ${icon('company')}<div><strong>${escape(p?.name||'Configure sua empresa')}</strong>
      <small>${p?escape(p.cnpj+' · '+p.city+' / '+p.uf)+' · '+(available()?'WLG conectada':'WLG não conectada'):'Informe CNPJ, município e UF para começar.'}</small></div>
      ${btn('settings',p?'Editar empresa':'Configurar empresa','',!p)}</div>
      ${profile?.wlg?okMessage('WLG conectada para NF-e de homologação. As demais notas podem ser preparadas como rascunhos.'):''}
      ${p&&!available()?okMessage('Você já pode revisar uma nota. Para testar o envio, conecte a WLG em Editar empresa.') : ''}
      <div class="fx-top"><h4>Histórico de emissões</h4>${btn('reload','Atualizar','refresh')}</div>
      <div class="fx-history">${documents(rows)}</div>
      ${offset||more?`<div class="fx-actions">${btn('prev','Anteriores','',false,!offset)}${btn('next','Próximas','',false,!more)}</div>`:''}`,
      btn('new','Nova prévia','add',true,!p));
  }
  async function load(alert=''){
    const data=await api('list',{offset});
    if(disposed)return;
    profile=data.profile;rows=data.documents;more=data.more;home();
    if(alert)message(alert);
  }
  async function reload(){
    view='loading';checks=0;
    frame('Notas fiscais','<div class="fx-empty">Consultando o histórico…</div>',btn('reload','Tentar novamente','refresh'));
    try{await load();}catch(e){
      frame('Notas fiscais','',''+btn('reload','Tentar novamente','refresh'));
      throw e;
    }
  }
  function settings(){
    view='settings';clearTimeout(timer);
    const account=sources().account;
    const p=profile?.company||seed||{name:account.company_name||account.razao_social,cnpj:account.document_number};
    frame('Empresa emitente · WLG Sistemas',`<form autocomplete="off"><fieldset>${
      block('Dados da empresa',
        textField('cnpj','CNPJ',p.cnpj,2,req+' maxlength="18"')+textField('name','Razão social',p.name,2,req)+
        sel('crt','Regime tributário (CRT)',p.crt,{'':'Selecionar','1':'Simples Nacional','2':'Simples Nacional • excesso de sublimite','3':'Regime normal','4':'MEI'},2,req)+
        textField('ie','Inscrição estadual',p.ie)+textField('im','Inscrição municipal',p.im))+
      block('Endereço fiscal',address(p)+sel('zone','Fuso horário',p.zone||'-03',{'-02':'UTC−02','-03':'UTC−03','-04':'UTC−04','-05':'UTC−05'},2))+
      block('WLG Sistemas · integração gratuita',
        `<div class="fx-col-4"><p>Cadastre a empresa e o certificado A1 no <a href="https://app.wlgsistemas.com.br/" target="_blank" rel="noopener noreferrer">emissor da WLG</a>. Gere as credenciais de API e conecte o mesmo CNPJ aqui.</p>
        <small>O PontoOS testa NF-e sem valor fiscal. As credenciais ficam no cofre do servidor. Você também pode salvar sem conectar para preparar rascunhos.</small></div>`+
        (profile?.wlg&&!profile?.canDisconnect?'<small class="fx-col-4">Conexão gerenciada pelo administrador.</small>':
        textField('clientId',profile?.wlg?'Novo Client ID (opcional)':'Client ID da WLG','',2,'autocomplete="off" spellcheck="false" maxlength="256"')+
        textField('clientSecret',profile?.wlg?'Novo Client Secret (opcional)':'Client Secret da WLG','',2,'type="password" autocomplete="new-password" maxlength="1024" spellcheck="false"')+
        textField('serie','Série de teste',profile?.serie||1,2,'type="number" min="1" max="999"')+
        textField('inicio','Número inicial de teste',profile?.inicio||1,2,'type="number" min="1" max="999999999"')+
        (profile?.canDisconnect?'<label class="fx-confirm fx-col-4"><input name="disconnect" type="checkbox">Desconectar esta empresa da WLG</label>':'')))
    }<div class="fx-footer">${btn('home','Voltar','back')}${submit('Salvar empresa','check')}</div></fieldset></form>`);
    cities(get('form'),true);
  }
  function editor(){
    view='editor';clearTimeout(timer);
    const p=profile.company,d=draft,m=d.model,service=services(m);
    const origins=service?cache.orders:cache.sales;
    const sourceOptions=Object.fromEntries(origins.map((x,i)=>['x'+i,service?`OS ${x.number} · ${x.customer} · ${money(x.total)}`:`${x.date} · ${x.productName} · ${money(x.total)}`]));
    frame('Nova prévia',`<form autocomplete="off"><fieldset>${
      block('Documento',
        sel('model','Modelo',m,{nfe:'NF-e · homologação (55)',nfce:'NFC-e · prévia (65)',nfse:'NFS-e municipal · prévia',nfsen:'NFS-e nacional · prévia'},2)+
        sel('from',service?'Ordem de serviço':'Venda do Caixa',d.from,{'':'Preenchimento manual',...sourceOptions},2)+
        (!d.from?textField('manual','Referência única da operação',d.manual,2,'required placeholder="Ex. PED-158" maxlength="60" pattern="[A-Za-z0-9._\\-]+"'):'')+
        (service?`<small class="fx-col-4">Confira o padrão aceito pela prefeitura. Use apenas o valor dos serviços da OS. Separe peças e produtos.</small>`:
        textField('nature','Natureza da operação',d.nature??'Venda de mercadoria',2,req)+
        sel('payment','Pagamento',d.payment,{'':'Selecionar','01':'Dinheiro','03':'Crédito • POS avulso','04':'Débito • POS avulso','17':'Pix dinâmico','20':'Pix estático'},2,req)+
        (m==='nfe'?sel('consumer','Consumidor final',d.consumer,{'':'Selecionar','1':'Sim','0':'Não'},2,req):'')+
        '<small class="fx-col-4">Teste de NF-e na WLG para venda interna com Pix dinâmico, Simples Nacional, destinatário CNPJ não contribuinte e tributação compatível. Para outros casos, use o portal da WLG.</small>'))+
      customerFields(d,cache.customers)+
      (service?serviceFields(d,p):d.items.map((it,i)=>product(it,i,p.crt,d.items.length)).join('')+btn('add','Adicionar produto','add',false,d.items.length>=50))
    }<div class="fx-footer">${btn('home','Voltar','back')}<strong id="fx-total"></strong>${submit('Revisar nota','note')}</div></fieldset></form>`);
    cities(get('form'),false);updateTotal();
  }
  function read(){
    const fields=Object.fromEntries(new FormData(get('form')));
    const customer={},items=draft.items.map(()=>({}));
    for(const k of Object.keys(fields)){
      const m=/^i(\d+)\.(.+)$/.exec(k);
      if(m){items[m[1]][m[2]]=fields[k];delete fields[k];}
      else if(['name','doc','email','street','number','district','zip','uf','ibge','city','ie'].includes(k)){
        customer[k]=fields[k];delete fields[k];
      }
    }
    const service=services(fields.model);
    const row=(service?cache.orders:cache.sales)[fields.from?.slice(1)];
    return {...fields,customer,items,
      sourceKey:row?(service?'os:':'sale:')+row.id:'manual:'+String(fields.manual||'').trim(),
      sourceLabel:row?(service?'OS '+row.number:'Venda · '+row.productName).slice(0,125):fields.manual};
  }
  function updateTotal(){
    if(view!=='editor')return;
    const d=read(),n=v=>Number(String(v||'').replace(',','.'))||0;
    get('#fx-total').textContent=money(services(d.model)?n(d.price):d.items.reduce((s,it)=>s+Math.round(n(it.qty)*n(it.price)*100)/100,0));
  }
  function review(){
    const d=read(),{body,total,model}=build(d,profile.company,env);
    draft=d;view='review';
    const label=services(model)?d.description:d.items.map(i=>i.qty+' × '+i.description+' · '+money(String(i.price).replace(',','.'))).join(' / ');
    const values=[['Empresa',profile.company.name+' · '+cnpj()],['Documento',models[model]+' · '+d.sourceLabel],['Cliente',d.customer.name||'Consumidor sem identificação'],['Itens',label],['Total',money(total)]];
    frame('Revisar nota',`<div class="fx-review">${values.map(([k,v])=>`<div><small>${k}</small><strong>${escape(v)}</strong></div>`).join('')}</div>
      <details><summary>Conferir dados fiscais da nota</summary><pre>${escape(JSON.stringify(body,null,2))}</pre></details>
      ${enabled(model)?`<form autocomplete="off"><fieldset>
        <label class="fx-confirm"><input name="test" type="checkbox" required>Confirmo o envio de teste à WLG, sem valor fiscal.</label>
        <div class="fx-footer">${btn('edit','Editar nota','back')}${submit('Testar NF-e na WLG','check')}</div></fieldset></form>`:
        okMessage(model==='nfe'?'Para enviar esta NF-e em homologação, conecte sua empresa à WLG.':'Este modelo está disponível para prévia. Use o emissor da WLG para emitir.')+
        `<div class="fx-actions">${btn('edit','Editar nota','back')}<a class="btn btn-primary" href="https://app.wlgsistemas.com.br/" target="_blank" rel="noopener noreferrer">Abrir emissor WLG ↗</a></div>`}`,btn('home','Fechar'));
    root.scrollIntoView({block:'start'});
  }
  async function consult(ref,manual=true){
    const result=await api('consult',{ref});
    if(disposed)return;
    await load(result.warning||(manual?'Consulta concluída.':''));
  }
  async function saveProfile(data){
    const {clientId,clientSecret,serie,inicio,disconnect,...fields}=data;
    const needsKeys=clientId?.trim()||clientSecret?.trim();
    if(needsKeys&&(!clientId?.trim()||!clientSecret?.trim()))throw Error('Preencha as duas credenciais da WLG.');
    const wlg=needsKeys?{clientId,clientSecret,serie,inicio}:null;
    const c=company(fields);
    const resp=await api('save',{company:c,wlg,disconnect:!!disconnect,revision:profile?.revision});
    if(disposed)return;
    profile=resp.profile;seed=c;
    home();message(wlg?'Empresa validada e conectada à WLG.':disconnect?'Empresa desconectada da WLG.':'Empresa salva para homologação.');
    root.scrollIntoView({block:'start'});
  }
  async function send(data){
    if(!enabled(draft.model)||!data.test)throw Error('Confirme a emissão.');
    const {total}=build(draft,profile.company,env);
    const payload={draft,provider:'wlg',revision:profile.revision,total,confirm:'TESTAR'};
    let res;
    try{res=await api('issue',payload);}
    catch(e){
      if(disposed)return;
      if(e instanceof TypeError)throw Error('Conexão interrompida. Feche a revisão e consulte o histórico antes de reenviar.');
      throw e;
    }
    if(disposed)return;
    const doc=res.document;
    checks=0;offset=0;view='home';draft=null;
    const info=doc.state?states[doc.state]+' · '+(doc.result?.message||doc.ref):'Consulte a referência '+doc.ref;
    frame('Notas fiscais',okMessage(info),btn('reload','Atualizar histórico','refresh'));
    await load(info);
    root.scrollIntoView({block:'start'});
  }
  const signal=lifecycle.signal;
  root.addEventListener('submit',e=>{
    e.preventDefault();if(busy)return;
    const data=Object.fromEntries(new FormData(e.target));
    if(view==='editor'){try{review();}catch(err){message(err.message,true);}return;}
    if(view==='settings'){for(const key of ['clientId','clientSecret']){const field=e.target.elements.namedItem(key);if(field)field.value='';}run(()=>saveProfile(data));}
    else if(view==='review')run(()=>send(data));
  },{signal});
  root.addEventListener('input',updateTotal,{signal});
  root.addEventListener('change',e=>{
    if(busy)return;
    const {name,value}=e.target;
    if(view!=='editor')return;
    if(name==='model'){
      const previous=draft.model;draft=read();
      if(services(previous)!==services(value))draft={model:value,customer:draft.customer,items:[{}]};
      editor();
    }
    if(name==='from'){
      const service=services(draft.model);
      const row=(service?cache.orders:cache.sales)[value.slice(1)];
      draft={model:draft.model,from:value,items:[{}]};
      if(row&&service)Object.assign(draft,{price:row.total,description:row.service||row.problem,customer:{name:row.customer,doc:row.customerDocument}});
      if(row&&!service)Object.assign(draft,{payment:row.paymentMethod==='cash'?'01':'',items:[{description:row.productName,sku:row.productId,price:row.unitPrice,qty:row.quantity}]});
      editor();
    }
    if(name==='client'){
      const c=cache.customers[value.slice(1)];
      draft=read();draft.customer=c?{name:c.name,doc:c.document,email:c.email}:{};editor();
    }
  },{signal});
  root.addEventListener('click',e=>{
    const control=e.target.closest('[data-fx]');
    if(!control||busy)return;
    const [id,index]=control.dataset.fx.split(':');
    switch(id){
      case 'home':home();schedule();break;
      case 'settings':settings();break;
      case 'new':
        cache=sources();draft={model:'nfe',items:[{}]};editor();break;
      case 'edit':editor();break;
      case 'add':draft=read();draft.items.push({});editor();break;
      case 'remove':draft=read();draft.items.splice(+index,1);editor();break;
      case 'consult':run(()=>consult(rows[index].ref));break;
      case 'prev':offset=Math.max(0,offset-20);run(reload);break;
      case 'next':offset+=20;run(reload);break;
      case 'reload':run(reload);break;
    }
  },{signal});
  document.addEventListener('visibilitychange',schedule,{signal});
  run(reload);
  return {
    resume(){paused=false;if(view==='home')run(()=>load());},
    pause(){paused=true;clearTimeout(timer);for(const field of root.querySelectorAll('#fx-clientId,#fx-clientSecret'))field.value='';},
    destroy(){disposed=true;clearTimeout(timer);lifecycle.abort();profile=cache=draft=seed=null;rows=[];root.replaceChildren();}
  };
}
