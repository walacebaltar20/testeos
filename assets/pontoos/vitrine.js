// A vitrine monta cópias inertes da interface pública. As telas usam apenas os dados deste arquivo.
(()=>{
  'use strict';
  const preview=document.getElementById('osPreview'),tour=document.getElementById('osTour');
  const UI=window.PontoUI;
  const titles={dashboard:'Painel geral',form:'Nova OS',orders:'Ordens de serviço',stock:'Estoque',profile:'Configurações',customers:'Clientes',team:'Equipe técnica',finance:'Financeiro',checklist:'Checklist e QR Code',documents:'Documentos',cloud:'Dados na nuvem'};
  const panels=[...preview.querySelectorAll('[data-demo]')],choices=[...tour.querySelectorAll('[data-screen]')];
  const expanded=tour.querySelector('iframe'),error=preview.querySelector('.demo-error');
  const active=()=>panels.find(panel=>!panel.hidden);
  let dark=true,view='dashboard',source,loading;
  const now=new Date(2026,5,18,15);
  const orders=[
    ['Marina Lopes','Celular','Galaxy A54','Em andamento',380,0,'18T14:40'],
    ['André Lima','Notebook','IdeaPad 3','Pronto',260,260,'18T11:05'],
    ['Ana Rocha','Tablet','iPad Air','Aguardando peça',490,0,'18T10:30'],
    ['Rafael Melo','Celular','iPhone 13','Aberta',240,0,'18T09:20'],
    ['Luísa Martins','Notebook','Dell Inspiron','Entregue',650,650,'17T16:15']
  ].map(([customer,device,brandModel,status,total,paid,time],i)=>({
    customer,device,brandModel,status,total,paid,id:String(i),number:String(1048-i),
    phone:'(11) 90000-000'+i,createdAt:'2026-06-'+time+':00',deliveredAt:status==='Entregue'?'2026-06-18T13:50:00':''
  }));
  const inventory=[
    ['Tela Galaxy A54','Telas',7,3,165,260,120],
    ['Bateria iPhone 13','Baterias',2,4,85,160,80],
    ['Cabo USB-C','Acessórios',26,8,12,39,0],
    ['Conector de carga','Conectores',0,5,25,68,95],
    ['Display iPad Air','Telas',0,2,235,350,140],
    ['Bateria IdeaPad 3','Baterias',6,3,126,195,65],
    ['Câmera frontal','Câmeras',3,4,75,140,90],
    ['Tela Moto G54','Telas',9,3,115,210,120]
  ].map(([name,category,quantity,minimum,cost,price,servicePrice],i)=>({
    name,category,quantity,minimum,cost,price,servicePrice,code:'PC-10'+(i+10),id:String(i)
  }));
  const monthly=(values,k)=>values.map((n,i)=>({[k]:n,date:'2026-0'+(i+1)+'-12'}));
  const data={now,displayName:'Empresa Horizonte',orders,inventory,customerCount:5,
    sales:monthly([3220,5610,4480,7240,6040,7850],'total'),
    expenses:monthly([1730,1200,2100,1720,2530,1950],'amount')};

  // O template só inclui marcação anterior aos scripts da área autenticada.
  function prepare(html){
    const template=document.createElement('template');
    const body=html.split('<body>')[1]?.split('<script')[0];
    if(!body||!body.includes('id="stockSort"'))throw Error('Interface indisponível');
    template.innerHTML=body;
    const styles=new DOMParser().parseFromString(html.split('</head>')[0]+'</head></html>','text/html');
    const links=[...styles.querySelectorAll('link[rel=stylesheet]')].map(link=>link.outerHTML).join('');
    const shell=template.content.querySelector('#appShell'),form=template.content.querySelector('#formModal');
    const $=id=>template.content.querySelector('#'+id);
    shell.style.display='';
    $('cloudIndicator').textContent='Nuvem conectada';
    $('todayLabel').textContent='qui., 18 de jun. de 2026';
    UI.dashboard($,data);
    UI.renderStats($,orders);
    $('dashboardTable').innerHTML=$('ordersTable').innerHTML=UI.orderRows(orders);
    UI.stock($,inventory,true);
    UI.identity($,data.displayName,'oficina@exemplo.invalid','');
    form.classList.remove('hidden');
    const first=orders[0];
    for(const [key,val] of Object.entries({customer:first.customer,phone:first.phone,device:first.device,brandModel:first.brandModel,
      accessories:'Capa',entryDate:'2026-06-18',total:'380.00'}))$(key).setAttribute('value',val);
    $('problem').textContent='Tela trincada após queda. O toque falha no canto superior.';
    $('technician').innerHTML='<option selected>Carla Dias</option>';
    const modals={customers:$('manualCustomerModal'),team:$('technicianModal')};
    for(const modal of Object.values(modals))modal.classList.remove('hidden');
    modals.customers.querySelector('#manualCustomerName').setAttribute('value','Marina Lopes');
    modals.customers.querySelector('#manualCustomerPhone').setAttribute('value','(11) 90000-0000');
    modals.team.querySelector('#newTechnician').setAttribute('value','Carla Dias');
    modals.team.querySelector('#newTechnicianSpecialty').setAttribute('value','Celulares');
    const movements=[['in','OS 1048 · Marina Lopes','Pix','380,00'],['out','Compra de tela Galaxy A54','Pix','165,00'],['in','Venda · Cabo USB-C','Cartão','39,00'],['out','Material de bancada','Dinheiro','25,00'],['in','OS 1047 · André Lima','Cartão','260,00']];
    $('financeIncome').textContent='R$ 679,00';$('financeExpenses').textContent='R$ 190,00';$('financeProfit').textContent='R$ 489,00';
    $('financeHistory').innerHTML='<div class="finance-history-list">'+movements.map(([type,label,method,amount])=>'<div class="finance-history-row"><div class="finance-history-kind '+type+'">'+(type==='in'?'↑':'↓')+'</div><div class="finance-history-info"><strong>'+label+'</strong><small>18/06/2026 · '+method+'</small></div><strong class="finance-history-value '+type+'">'+(type==='in'?'+':'−')+'R$ '+amount+'</strong></div>').join('')+'</div>';
    return {shell,form,links,modals};
  }
  function render(frame,key){
    if(!source)return;
    const signature=key+':'+dark;
    if(frame.dataset.render===signature){fit(frame);return;}
    const page=source.shell.cloneNode(true),section=({form:'orders',checklist:'orders',documents:'orders',team:'profile',cloud:'profile'})[key]||key;
    page.querySelectorAll('main>section').forEach(el=>{
      if(el.id===section+'View')el.classList.remove('hidden');else el.remove();
    });
    page.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===section));
    page.querySelector('#pageTitle').textContent=titles[section];
    page.querySelector('#themeToggleText').textContent=dark?'Tema escuro':'Tema claro';
    page.querySelector('#themeSunIcon').classList.toggle('active',!dark);
    page.querySelector('#themeMoonIcon').classList.toggle('active',dark);
    const root=document.createElement('div');
    root.append(page);
    if(key==='form'||key==='checklist'){
      const f=source.form.cloneNode(true);
      if(key==='checklist'){const c=f.querySelector('#orderChecklist');c.open=true;c.querySelector('#onlineSessionStatus').textContent='Nuvem conectada • demonstração';c.querySelector('#checklistSummary').textContent='4 testes realizados de 6';c.querySelector('#hardwareChecklist').innerHTML='<div class="checklist-group"><div class="checklist-group-title">Testes manuais de hardware</div><div class="checklist-items">'+[['Tela','Danificada'],['Toque','Funcionando'],['Câmera frontal','Funcionando'],['Bateria','Funcionando'],['Microfone','Não testado'],['Alto-falante','Não testado']].map(([name,status])=>'<div class="check-item"><div class="check-item-copy"><strong class="check-item-name">'+name+'</strong></div><select class="check-select"><option>'+status+'</option></select></div>').join('')+'</div></div>';const m=f.querySelector('.modal');if(m){m.replaceChildren(c);m.style.padding='24px';}}
      root.append(f);
    }
    if(source.modals[key])root.append(source.modals[key].cloneNode(true));
    root.querySelectorAll('script,object,embed,iframe,video,audio').forEach(el=>el.remove());
    root.querySelectorAll('*').forEach(el=>{
      for(const attr of [...el.attributes])if(/^on/i.test(attr.name))el.removeAttribute(attr.name);
    });
    const base=new URL('./',location.href).href;
    frame.title=titles[key]+' do PontoOS';
    frame.classList.remove('ready');
    frame.dataset.render=signature;
    const previewStyle=`<style>
      *,*::before,*::after{animation:none!important;transition:none!important}
      html,body{margin:0;overflow:hidden}
      .app,.sidebar{min-height:0;height:auto}
      .sidebar{position:relative;align-self:stretch;top:0}
      .main{min-height:716px}
      .modal-backdrop{position:absolute}
      .modal-backdrop .modal{max-height:none}
      @media(max-width:760px){
        .main{min-height:0}
        body:has(#formModal) .app{display:none}
        #formModal{position:static}
      }
    </style>`;
    frame.srcdoc=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'self' 'unsafe-inline';img-src 'self' data:;font-src 'self';form-action 'none'">
      <base href="${UI.escapeHTML(base)}">${source.links}${previewStyle}</head>
      <body class="${dark?'dark-theme':''}" inert>${root.innerHTML}</body></html>`;
    fit(frame);
  }
  function fit(frame){
    const holder=frame.parentElement,width=holder.clientWidth;
    if(!width)return;
    const full=frame===expanded;
    const mobile=full&&width<=760;
    const ratio=mobile?1:width/1200;
    frame.style.width=mobile?width+'px':'1200px';
    const height=full&&frame.classList.contains('ready')?Math.max(mobile?200:716,frame.contentDocument.body.offsetHeight):716;
    frame.style.height=height+'px';
    frame.style.transform='scale('+ratio+')';
    if(full)holder.style.height=Math.ceil(height*ratio)+'px';
  }
  const sizes=new ResizeObserver(entries=>entries.forEach(({target})=>fit(target.querySelector('iframe'))));
  for(const frame of [...preview.querySelectorAll('iframe'),expanded]){
    sizes.observe(frame.parentElement);
    frame.addEventListener('load',()=>{
      if(!frame.contentDocument?.querySelector('#appShell'))return;
      frame.classList.add('ready');
      fit(frame);
      frame.contentDocument.fonts.ready.then(()=>fit(frame));
    });
  }
  function draw(){
    const panel=active();
    if(!panel)return;
    document.getElementById('demoHeading').textContent=titles[panel.dataset.demo];
    render(panel.querySelector('iframe'),panel.dataset.demo);
  }
  function load(){
    if(loading)return loading;
    error.hidden=true;
    loading=fetch('./index.html?auth=login&v=compact2',{credentials:'omit'}).then(response=>{
      if(!response.ok)throw Error('Tela indisponível');
      return response.text();
    }).then(html=>{
      source=prepare(html);
      draw();return true;
    }).catch(()=>{
      error.hidden=false;
      loading=null;return false;
    });
    return loading;
  }
  function display(key){
    view=key;
    for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.screen===view));
    document.getElementById('tourTitle').textContent=titles[key];
    render(expanded,key);
    tour.querySelector('.tour-body').scrollTop=0;
  }
  async function enlarge(){
    if(!await load())return;
    if(!tour.open)tour.showModal();
    display(active().dataset.demo);
    document.getElementById('tourClose').focus({preventScroll:true});
  }
  function syncTheme(){
    document.querySelectorAll('[data-demo-theme]').forEach(b=>{
      b.title=dark?'Ver tema claro':'Ver tema escuro';
      b.setAttribute('aria-label',b.title);
      b.querySelector('use').setAttribute('href','assets/pontoos/icones.svg?v=2#i-'+(dark?'sun':'moon'));
    });
    draw();
    if(tour.open)display(view);
  }
  const observer=new MutationObserver(draw);
  for(const panel of panels){
    observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
    panel.querySelector('button').addEventListener('click',enlarge);
  }
  document.getElementById('demoExpand').addEventListener('click',enlarge);
  error.querySelector('button').addEventListener('click',load);
  choices.forEach(b=>b.addEventListener('click',()=>display(b.dataset.screen)));
  document.querySelectorAll('[data-demo-theme]').forEach(b=>b.addEventListener('click',()=>{dark=!dark;syncTheme();}));
  document.getElementById('tourClose').addEventListener('click',()=>tour.close());
  tour.addEventListener('click',event=>{if(event.target===tour)tour.close();});
  tour.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const i=choices.findIndex(b=>b.dataset.screen===view);
    const next=choices[(i+(e.key==='ArrowLeft'?-1:1)+choices.length)%choices.length];
    next.click();next.focus();
  });
  const hover=document.createElement('dialog');
  hover.className='feature-preview';
  hover.innerHTML='<button class="feature-close" type="button" aria-label="Fechar">×</button><strong></strong><div class="demo-frame"><iframe sandbox="allow-same-origin" inert tabindex="-1" title="Prévia do PontoOS"></iframe></div><p></p><small>Interface do PontoOS • dados fictícios</small>';
  document.body.append(hover);
  const hf=hover.querySelector('iframe');
  sizes.observe(hf.parentElement);
  hf.addEventListener('load',()=>{if(hf.contentDocument?.querySelector('#appShell')){hf.classList.add('ready');fit(hf);}});
  const features=[
    ['form','Cadastro de uma ordem de serviço com cliente, aparelho e defeito.'],
    ['customers','Cadastro de um cliente com nome e telefone.'],
    ['team','Cadastro de um técnico e sua especialidade.'],
    ['stock','Consulta de peças, quantidades e preços no estoque.'],
    ['finance','Consulta dos totais de entradas, despesas e saldo do caixa.'],
    ['checklist','Área de checklist da ordem de serviço e compartilhamento por QR Code.'],
    ['documents','Lista de ordens de serviço que dá acesso aos documentos de cada atendimento.'],
    ['cloud','Configurações da conta e recursos de dados e backup.']
  ];
  let current=null;
  function hideFeature(){current=null;hover.close();}
  async function showFeature(card,i){
    current=card;const [key,desc]=features[i];
    hover.querySelector('strong').textContent=card.querySelector('h3').textContent;
    hover.querySelector('p').textContent=desc;
    if(!hover.open)hover.showModal();
    if(await load()&&current===card)render(hf,key);
  }
  document.querySelectorAll('.p2-feature-grid article').forEach((card,i)=>{
    if(!features[i])return;
    const button=document.createElement('button');button.type='button';button.className='feature-eye';button.title='Ver prévia';button.setAttribute('aria-label','Ver prévia de '+card.querySelector('h3').textContent);button.innerHTML=UI.icon('eye');card.append(button);button.addEventListener('click',()=>showFeature(card,i));
  });
  hover.querySelector('.feature-close').addEventListener('click',hideFeature);
  hover.addEventListener('close',()=>{current=null;});
  hover.addEventListener('click',e=>{if(e.target===hover)hideFeature();});
  if('IntersectionObserver' in window){
    const visible=new IntersectionObserver(entries=>{
      if(entries.some(item=>item.isIntersecting)){visible.disconnect();load();}
    },{rootMargin:'700px'});
    visible.observe(preview);
  }else load();
})();
