// Componentes visuais compartilhados pela área da oficina e pela demonstração pública.
// Recebem os dados e o escopo de renderização, sem sessão, rede ou armazenamento.
window.PontoUI=(()=>{
  'use strict';
  const icon=(name,extra='')=>`<svg class="os-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}><use href="assets/pontoos/icones.svg?v=2#i-${name}"/></svg>`;
  const count=v=>Number(v||0).toLocaleString('pt-BR');
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
  const monthKey=v=>String(v||'').slice(0,7);
  const displayOrderNumber = n => String(n||'').match(/(\d+)$/)?.[1] || String(n||'');
  const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const dateBR = (value) => {
    if (!value) return '—';
    const parts = String(value).slice(0,10).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
  };
  const dateTimeBR = (value, fallbackDate='') => {
    if (!value) return {date:dateBR(fallbackDate),time:''};
    const raw=String(value),date=raw.slice(0,10);
    let time='';
    if(raw.includes('T')){const parsed=new Date(raw);if(!Number.isNaN(parsed.getTime()))time=parsed.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}
    return {date:dateBR(date||fallbackDate),time};
  };
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const statusClass = (status) => ({'Aberta':'s-aberta','Em andamento':'s-andamento','Aguardando peça':'s-aguardando','Aguardando aprovação':'s-aguardando','Pronto':'s-concluida','Concluída':'s-concluida','Devolvido':'s-rejected','Não aprovado/devolução':'s-rejected','Entregue':'s-entregue','Cancelada':'s-cancelada'}[status] || 's-entregue');
  const statusHTML = (status) => `<span class="status ${statusClass(status)}">${escapeHTML(status)}</span>`;

  const userPhoto=(url,label='Perfil')=>url?`<img alt="${escapeHTML(label)}" src="${escapeHTML(url)}">`:icon('user');
  function action(key,kind,id,caption,tone=''){
    const label=escapeHTML(caption);
    return `<button type="button" class="os-action ${tone}" data-${key}="${escapeHTML(id)}" aria-label="${label}" title="${label}">${icon(kind)}</button>`;
  }
  const empty=(kind,title,description,cta="")=>`<div class="empty"><div class="empty-icon">${icon(kind)}</div><strong>${escapeHTML(title)}</strong><span>${escapeHTML(description)}</span>${cta}</div>`;
  function orderRows(list,searching=false){
    if(!list.length)return empty('clipboard',searching?'Nenhuma ordem encontrada':'Nenhuma ordem por aqui',searching?'Revise a pesquisa ou o status selecionado.':'Cadastre o primeiro atendimento da oficina.',searching?'':`<div style="margin-top:12px"><button class="btn btn-primary btn-small" type="button" data-create-order>${icon('plus')}Criar primeira OS</button></div>`);
    const both=(main,sub)=>`<div class="cell-main">${escapeHTML(main)}</div>${sub?`<div class="cell-sub">${escapeHTML(sub)}</div>`:''}`;
    return `<div class="table-wrap os-orders"><table>
      <thead><tr><th>OS</th><th>Cliente</th><th>Equipamento</th><th>Entrada</th><th>Saída</th><th>Status</th><th>Valor</th><th>Ações</th></tr></thead>
      <tbody>${list.map(o=>{
        const entry=dateTimeBR(o.createdAt||o.entryAt,o.entryDate);
        const exit=o.status==='Entregue'&&o.deliveredAt?dateTimeBR(o.deliveredAt,o.deliveredDate):null;
        const number=escapeHTML(displayOrderNumber(o.number));
        return `<tr>
          <td><button type="button" class="os-number" data-order-view="${escapeHTML(o.id)}" aria-label="Abrir OS ${number}">#${number}</button></td>
          <td>${both(o.customer,o.phone)}</td><td>${both(o.device,o.brandModel)}</td>
          <td>${both(entry.date,entry.time)}</td><td>${exit?both(exit.date,exit.time):'—'}</td>
          <td>${statusHTML(o.status)}</td><td>${both(money(o.total),'Pago '+money(o.paid))}</td>
          <td><div class="os-actions">${action('order-view','eye',o.id,'Ver OS '+number)}
            ${action('order-message','chat',o.id,'Avisar cliente pelo WhatsApp','success')}
            ${action('order-delete','trash',o.id,'Excluir OS '+number,'danger')}</div></td>
        </tr>`;
      }).join('')}</tbody></table></div>
      <div class="table-footer"><span>${list.length} ${list.length===1?'ordem':'ordens'}</span></div>`;
  }
    function renderStats($,orders) {
    $('statOpen').textContent = orders.filter(o => o.status === 'Aberta').length;
    $('statProgress').textContent = orders.filter(o => o.status === 'Em andamento').length;
    $('statWaiting').textContent = orders.filter(o => o.status === 'Aguardando peça').length;
    $('statDone').textContent = orders.filter(o => ['Pronto','Concluída','Entregue'].includes(o.status)).length;
    $('statRejected').textContent = orders.filter(o => {
      const status = String(o.status || '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
      return status.includes('nao aprovado') || status.includes('devolu') || status === 'reprovado' || status === 'reprovada';
    }).length;
  }

  function dashboard($,{orders,inventory,sales,expenses,customerCount,displayName,now=new Date()}){
    const six=Array.from({length:6},(_,i)=>{
      const date=new Date(now.getFullYear(),now.getMonth()+i-5,1);
      return {key:date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0'),label:date.toLocaleDateString('pt-BR',{month:'short'}),in:0,out:0};
    });
    const lookup=new Map(six.map(v=>[v.key,v]));
    const add=(field,value,date)=>{const month=lookup.get(monthKey(date));if(month)month[field]+=Number(value||0);};
    orders.forEach(o=>add('in',o.paid,o.paymentAt||o.paymentDate||o.entryAt||o.createdAt||o.entryDate));
    sales.forEach(s=>add('in',s.total,s.createdAt||s.date));
    expenses.forEach(e=>add('out',e.amount,e.createdAt||e.date));
    $('dashboardGreeting').textContent=displayName?'Olá, '+displayName+'!':'Olá!';
    const units=inventory.reduce((n,p)=>n+Number(p.quantity||0),0);
    $('dashStockCount').textContent=count(inventory.length)+(inventory.length===1?' item':' itens')+' · '+count(units)+' un.';
    $('dashCustomers').textContent=count(customerCount)+(customerCount===1?' cliente':' clientes');
    $('dashOrderCount').textContent=count(orders.length)+' OS';
    for(const [key,kind] of [['Entry','in'],['Exit','out']]){
      const limit=Math.max(1,...six.map(m=>m[kind]));
      $('dash'+key).textContent=money(six[5][kind]);
      $('dash'+key+'Chart').innerHTML=six.map(m=>`<span title="${m.label} · ${money(m[kind])}" style="height:${Math.max(5,m[kind]*100/limit)}%"></span>`).join('');
    }
  }
  const levels={all:'Todos os itens',normal:'Em estoque',low:'Estoque baixo',zero:'Sem estoque'};
  function stockLevel(p){
    const q=Number(p.quantity||0);
    return q<=0?'zero':q<Number(p.minimum||0)?'low':'normal';
  }
  function stockQuery(inventory,{search='',filter='all',category='all',sort='default'}={}){
    const query=normalize(search);
    const counts={all:0,zero:0,low:0,normal:0};
    const rows=[];
    for(const p of inventory){
      if(category!=='all'&&String(p.category||'').trim()!==category)continue;
      if(query&&!normalize([p.name,p.code,p.category,p.quantity,p.minimum,p.cost,p.price,p.servicePrice].join(' ')).includes(query))continue;
      const level=stockLevel(p);counts.all++;counts[level]++;
      if(filter==='all'||level===filter)rows.push(p);
    }
    if(sort==='name')rows.sort((a,b)=>String(a.name).localeCompare(String(b.name),'pt-BR',{numeric:true}));
    if(sort==='quantity')rows.sort((a,b)=>Number(a.quantity||0)-Number(b.quantity||0));
    if(sort==='price')rows.sort((a,b)=>Number(b.price||0)-Number(a.price||0));
    return {rows,counts};
  }
  function categoryIcon(p){
    const text=normalize(p.category+' '+p.name);
    if(/bateria|pilha/.test(text))return 'battery';
    if(/cabo|conector|carregador|usb/.test(text))return 'cable';
    if(/tela|display|vidro|celular/.test(text))return 'phone';
    if(/camera/.test(text))return 'camera';
    if(/notebook|monitor/.test(text))return 'monitor';
    return 'box';
  }
  function product(p,visible){
    const level=stockLevel(p),cost=Number(p.cost||0),price=Number(p.price||0);
    const profit=price-cost;
    const rate=cost>0?(profit*100/cost).toLocaleString('pt-BR',{maximumFractionDigits:1})+'% sobre o custo':'';
    const thumb=visible?`<span class="sku-thumb">${p.photo?`<img src="${escapeHTML(p.photo)}" alt="" loading="lazy">`:icon(categoryIcon(p))}</span>`:'';
    const details=[p.code,p.category].filter(Boolean).map(escapeHTML).join(' · ');
    const amount=(label,val,kind='',subtitle='')=>`<div class="sku-value ${kind}"><small>${label}</small><b>${money(val)}</b>${subtitle?`<span>${subtitle}</span>`:''}</div>`;
    return `<article class="sku-row" data-id="${escapeHTML(p.id)}">
      <div class="sku-product">${thumb}<div><button type="button" data-stock-edit="${escapeHTML(p.id)}">${escapeHTML(p.name)}</button><span>${details||'Sem categoria'}</span></div></div>
      <div class="sku-count"><b>${count(p.quantity)} un.</b><span>Mín. ${count(p.minimum)}</span></div>
      ${amount('Custo',cost)}${amount('Venda',price)}${amount('Serviço',p.servicePrice)}
      ${amount('Lucro un.',profit,profit<0?'loss':'gain',rate)}
      <span class="sku-level ${level}">${levels[level]}</span>
      <div class="os-actions">${action('stock-edit','edit',p.id,'Editar '+p.name)}${action('stock-delete','trash',p.id,'Excluir '+p.name,'danger')}</div>
    </article>`;
  }
  function stock($,inventory,showPhotos){
    const selector=$('stockCategoryFilter'),selected=selector.value;
    const cats=[...new Set(inventory.map(p=>String(p.category||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    const opts=cats.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
    selector.innerHTML='<option value="all">Categorias</option>'+opts;
    selector.value=cats.includes(selected)?selected:'all';
    $('stockCategoryOptions').innerHTML=opts;
    const filter=$('stockFilter').value||'all',search=$('stockSearch').value,sort=$('stockSort').value;
    const {rows,counts}=stockQuery(inventory,{search,filter,category:selector.value,sort});
    for(const key of Object.keys(levels)){
      $('stockCount-'+key).textContent=count(counts[key]);
      $('stockTab-'+key).setAttribute('aria-pressed',String(key===filter));
    }
    $('stockResults').textContent=count(rows.length)+(rows.length===1?' peça':' peças')+' · '+count(rows.reduce((a,p)=>a+Number(p.quantity||0),0))+' un.';
    $('resetStockFilters').hidden=!search&&filter==='all'&&selector.value==='all'&&(!sort||sort==='default');
    $('stockList').innerHTML=rows.length?`<div class="sku-list">
      <div class="sku-head"><span>Peça</span><span>Quantidade</span><span>Custo</span><span>Venda</span><span>Serviço</span><span>Lucro un.</span><span>Situação</span><span>Ações</span></div>
      ${rows.map(p=>product(p,showPhotos)).join('')}</div>`:
      (inventory.length?empty('search','Nenhum resultado','Ajuste a busca ou limpe os filtros.'):empty('box','Cadastre a primeira peça','Use Nova peça para informar quantidade, custo e preço de venda.'));
  }
  function identity($,company,email,logo){
    $('settingsCompany').textContent=company||'Minha oficina';
    $('settingsEmail').textContent=email||'';
    $('settingsAvatar').innerHTML=userPhoto(logo);
  }
  return {icon,action,empty,orderRows,dashboard,renderStats,stock,stockLevel,stockQuery,identity,userPhoto,
    escapeHTML,money,dateBR,dateTimeBR,displayOrderNumber,statusHTML,statusClass};
})();
