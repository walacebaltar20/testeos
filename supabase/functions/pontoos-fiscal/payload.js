// Regras compartilhadas pela revisão da tela e pela função. O servidor sempre
// recompõe a nota com o cadastro salvo da sessão, sem aceitar um JSON arbitrário.
export const models = Object.freeze({nfe:'NF-e',nfce:'NFC-e',nfse:'NFS-e municipal',nfsen:'NFS-e nacional'});
export const ufCodes = Object.freeze({AC:'12',AL:'27',AM:'13',AP:'16',BA:'29',CE:'23',DF:'53',ES:'32',GO:'52',MA:'21',MG:'31',MS:'50',MT:'51',PA:'15',PB:'25',PE:'26',PI:'22',PR:'41',RJ:'33',RN:'24',RO:'11',RR:'14',RS:'43',SC:'42',SE:'28',SP:'35',TO:'17'});
export class InputError extends Error {}
export function check(ok,msg){ if(!ok)throw new InputError(msg); }
export function environment(v){
  check(v==='homologacao'||v==='producao','Selecione o ambiente de emissão.');
  return v;
}
export const str=x=>typeof x==='string'||typeof x==='number'?String(x).trim():'';
const clean=x=>str(x).toUpperCase().replace(/[.\s/-]/g,'');
function field(x,label,max=60,optional=false){
  const v=str(x);
  check((optional||v)&&v.length<=max&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v),'Confira o campo '+label+' (até '+max+' caracteres).');
  return v;
}
function code(x,re,label){
  const v=str(x);
  check(re.test(v),'Confira '+label+'.');
  return v;
}
function decimal(x,label,max=100,scale=4,strict=false){
  const s=str(x).replace(',','.'),n=Number(s);
  check(/^\d+(\.\d+)?$/.test(s)&&(s.split('.')[1]?.length||0)<=scale&&n<=max&&(strict?n>0:n>=0),'Confira '+label+'.');
  return n;
}
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const cents=x=>decimal(x,'o valor unitário',99999999.99,2,true);
function idNumber(x,companyOnly=false){
  const v=clean(x),cnpj=v.length===14;
  const label=companyOnly?'o CNPJ da empresa':'o CPF ou CNPJ do cliente';
  check(cnpj||!companyOnly,'Confira '+label+'.');
  code(v,cnpj?/^[0-9A-Z]{12}\d{2}$/:/^\d{11}$/,label);
  check(!/^(.)\1+$/.test(v),'Confira '+label+'.');
  for(let end=v.length-2;end<v.length;end++){
    let sum=0;
    for(let i=0;i<end;i++)sum+=(v.charCodeAt(i)-48)*(cnpj?2+(end-i-1)%8:end+1-i);
    check((sum%11<2?0:11-sum%11)===Number(v[end]),'Dígitos verificadores incorretos. Confira '+label+'.');
  }
  return v;
}
function address(a){
  const uf=str(a.uf);
  check(Object.hasOwn(ufCodes,uf),'Selecione a UF.');
  const ibge=code(a.ibge,/^\d{7}$/,'o código IBGE de 7 dígitos');
  check(ibge.startsWith(ufCodes[uf]),'O código do município não corresponde à UF selecionada.');
  return {uf,ibge,city:field(a.city,'município'),zip:code(clean(a.zip),/^\d{8}$/,'o CEP'),
    street:field(a.street,'logradouro'),number:field(a.number,'número',20),district:field(a.district,'bairro')};
}
export function company(a){
  check(a && typeof a==='object','Cadastre a empresa.');
  return {cnpj:idNumber(a.cnpj,true),name:field(a.name,'razão social'),...address(a),
    ie:field(clean(a.ie),'inscrição estadual',20,true),im:field(a.im,'inscrição municipal',30,true),
    crt:code(a.crt,/^[1234]$/,'o CRT'),zone:code(a.zone,/^-(02|03|04|05)$/,'o fuso horário')};
}
export function source(value,label,service){
  const key=code(value,/^(os|sale|manual):[A-Za-z0-9._-]{1,96}$/,'a referência da venda ou OS');
  check(key.startsWith('manual:')||key.startsWith(service?'os:':'sale:'),'Origem incompatível com o modelo.');
  return {sourceKey:key.toLowerCase(),sourceLabel:field(label,'identificação da origem',130)};
}
function recipient(a,optional){
  if(optional && !str(a.doc)&&!str(a.name))return {};
  const doc=idNumber(a.doc),name=field(a.name,'nome do cliente');
  const email=field(a.email,'e-mail',80,true);
  if(email) code(email,/^[^\s@]+@[^\s@]+\.[^\s@]+$/,'o e-mail do cliente');
  return {doc,name,email,...(optional?{}:address(a)),ie:field(clean(a.ie),'IE do cliente',20,true)};
}
function goodsItem(it,n,p,interstate){
  const qty=decimal(it.qty,'a quantidade',999999,4,true),unitPrice=cents(it.price);
  const value=round(qty*unitPrice),unit=field(it.unit,'unidade',6);
  check(value>0,'O total de cada produto precisa ser de pelo menos um centavo.');
  const cfop=code(it.cfop,interstate?/^6\d{3}$/:/^5\d{3}$/,'o CFOP da venda '+(interstate?'interestadual':'interna'));
  const simple=['1','4'].includes(p.crt);
  const tax=code(it.icms,simple?/^(102|103|300|400|500)$/:/^(00|40|41|60)$/,'o código de ICMS para o regime da empresa');
  const out={numero_item:n,descricao:field(it.description,'produto',120),codigo_produto:field(it.sku,'código do produto'),
    unidade_comercial:unit,unidade_tributavel:unit,quantidade_comercial:qty,quantidade_tributavel:qty,
    valor_unitario_comercial:unitPrice,valor_unitario_tributavel:unitPrice,valor_bruto:value,
    codigo_ncm:code(it.ncm,/^\d{8}$/,'o NCM de 8 dígitos'),cfop,icms_origem:code(it.origin,/^[0-8]$/,'a origem do produto'),icms_situacao_tributaria:tax};
  if(str(it.cest))out.cest=code(it.cest,/^\d{7}$/,'o CEST');
  if(tax==='00'){
    out.icms_modalidade_base_calculo=3;
    out.icms_base_calculo=value;
    out.icms_aliquota=decimal(it.icmsRate,'a alíquota de ICMS');
    out.icms_valor=round(value*out.icms_aliquota/100);
  }
  for(const k of ['pis','cofins']){
    const cst=code(it[k],/^(0[12456789]|49|99)$/,'o CST de '+k.toUpperCase());
    out[k+'_situacao_tributaria']=cst;
    if(['01','02','49','99'].includes(cst)){
      const rate=decimal(it[k+'Rate'],'a alíquota de '+k.toUpperCase());
      out[k+'_base_calculo']=value;
      out[k+'_aliquota_porcentual']=rate;
      out[k+'_valor']=round(value*rate/100);
    }
  }
  if([it.cst,it.classification,it.base,it.cbs,it.ibsUF,it.ibsCity].some(v=>str(v))){
    out.ibs_cbs_situacao_tributaria=code(it.cst,/^\d{3}$/,'o CST de IBS/CBS');
    out.ibs_cbs_classificacao_tributaria=code(it.classification,/^\d{6}$/,'a classificação de IBS/CBS');
    const base=decimal(it.base,'a base de IBS/CBS',999999999,2);
    out.ibs_cbs_base_calculo=base;
    for(const [name,key] of [['cbs','cbs'],['ibs_uf','ibsUF'],['ibs_mun','ibsCity']]){
      const rate=decimal(it[key],'a alíquota de '+name.replace('_',' ').toUpperCase());
      out[name+'_aliquota']=rate;
      out[name+'_valor']=round(base*rate/100);
    }
    out.ibs_valor_total=round(out.ibs_uf_valor+out.ibs_mun_valor);
    out.valor_total_item=value;
  }
  return out;
}
function goods(d,p,r,env,time){
  const retail=d.model==='nfce',interstate=!retail&&r.uf!==p.uf;
  check(p.ie,'Informe a inscrição estadual da empresa em Configurar empresa.');
  check(Array.isArray(d.items)&&d.items.length>0&&d.items.length<=50,'Informe de 1 a 50 produtos.');
  const items=d.items.map((it,i)=>goodsItem(it,i+1,p,interstate));
  const sum=k=>round(items.reduce((s,it)=>s+(it[k]||0),0));
  const total=sum('valor_bruto');
  check(total>0 && total<=999999999,'Confira o total da nota.');
  const pay=code(d.payment,/^(01|03|04|17|20)$/,'o meio de pagamento');
  const payment={forma_pagamento:pay,valor_pagamento:total};
  if(['03','04'].includes(pay))payment.tipo_integracao=2;
  const body={data_emissao:time,natureza_operacao:field(d.nature,'natureza da operação'),tipo_documento:1,
    presenca_comprador:1,finalidade_emissao:1,consumidor_final:retail?1:Number(code(d.consumer,/^[01]$/,'a finalidade da compra')),
    local_destino:interstate?2:1,cnpj_emitente:p.cnpj,nome_emitente:p.name,inscricao_estadual_emitente:p.ie,
    regime_tributario_emitente:p.crt,logradouro_emitente:p.street,numero_emitente:p.number,bairro_emitente:p.district,
    municipio_emitente:p.city,uf_emitente:p.uf,cep_emitente:p.zip,modalidade_frete:9,valor_frete:0,valor_desconto:0,valor_seguro:0,
    indicador_inscricao_estadual_destinatario:retail?9:Number(code(d.indIE,/^[129]$/,'o indicador de IE')),
    items,valor_produtos:total,valor_total:total,icms_base_calculo:sum('icms_base_calculo'),
    icms_valor_total:sum('icms_valor'),pis_valor_total:sum('pis_valor'),cofins_valor_total:sum('cofins_valor'),
    formas_pagamento:[payment]};
  if(r.doc){
    body[r.doc.length===14?'cnpj_destinatario':'cpf_destinatario']=r.doc;
    body.nome_destinatario=env==='homologacao'?'NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL':r.name;
    if(r.email)body.email_destinatario=r.email;
  }
  if(!retail){
    Object.assign(body,{logradouro_destinatario:r.street,numero_destinatario:r.number,bairro_destinatario:r.district,
      municipio_destinatario:r.city,uf_destinatario:r.uf,cep_destinatario:r.zip,pais_destinatario:'Brasil'});
    if(body.indicador_inscricao_estadual_destinatario===1)body.inscricao_estadual_destinatario=field(r.ie,'inscrição estadual do destinatário',20);
  }else if(env==='homologacao')items[0].descricao='NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
  if(items.some(i=>'ibs_cbs_base_calculo' in i)){
    Object.assign(body,{cbs_valor_total:sum('cbs_valor'),ibs_uf_valor_total:sum('ibs_uf_valor'),ibs_mun_valor_total:sum('ibs_mun_valor'),
      ibs_valor_total:sum('ibs_valor_total'),ibs_cbs_is_valor_total:round(sum('cbs_valor')+sum('ibs_valor_total')),ibs_cbs_base_calculo:sum('ibs_cbs_base_calculo')});
  }
  return {body,total};
}
function services(d,p,r,time){
  const total=cents(d.price),text=field(d.description,'descrição do serviço',1500);
  const rate=decimal(d.iss,'a alíquota de ISS'),retained=code(d.retained,/^[12]$/,'a retenção de ISS');
  const city=code(d.location,/^\d{7}$/,'o código IBGE do local de prestação');
  const doc=r.doc.length===14?'cnpj':'cpf';
  const competence=code(d.competence,/^\d{4}-\d{2}-\d{2}$/,'a competência');
  const dt=new Date(competence+'T00:00Z');
  check(Number.isFinite(dt.valueOf())&&dt.toISOString().slice(0,10)===competence&&competence<=time.slice(0,10),'A competência deve ser válida e não pode estar no futuro.');
  if(d.model==='nfse'){
    check(p.im,'Informe a inscrição municipal em Configurar empresa.');
    const servico={aliquota:rate,discriminacao:text,iss_retido:retained==='2',valor_servicos:total,
      item_lista_servico:field(d.list,'item da lista de serviços',10),codigo_municipio:city};
    if(str(d.localTax))servico.codigo_tributario_municipio=field(d.localTax,'código tributário municipal',25);
    if(str(d.cnae))servico.codigo_cnae=code(d.cnae,/^\d{7}$/,'o CNAE');
    const body={data_emissao:time,data_competencia:competence,prestador:{cnpj:p.cnpj,inscricao_municipal:p.im,codigo_municipio:p.ibge},
      tomador:{[doc]:r.doc,razao_social:r.name,...(r.email?{email:r.email}:{}),
        endereco:{logradouro:r.street,numero:r.number,bairro:r.district,codigo_municipio:r.ibge,uf:r.uf,cep:r.zip}},servico};
    return {body,total};
  }
  const body={data_emissao:time,data_competencia:competence,codigo_municipio_emissora:Number(p.ibge),cnpj_prestador:p.cnpj,
    codigo_opcao_simples_nacional:p.crt==='4'?2:['1','2'].includes(p.crt)?3:1,
    regime_especial_tributacao:Number(code(d.special,/^[0-6]$/,'o regime especial de tributação')),
    [doc+'_tomador']:r.doc,razao_social_tomador:r.name,codigo_municipio_tomador:Number(r.ibge),
    cep_tomador:r.zip,logradouro_tomador:r.street,numero_tomador:r.number,bairro_tomador:r.district,
    codigo_municipio_prestacao:Number(city),codigo_tributacao_nacional_iss:code(d.national,/^\d{6}$/,'o código nacional de ISS'),
    descricao_servico:text,valor_servico:total,valor_iss:round(total*rate/100),tributacao_iss:1,tipo_retencao_iss:Number(retained)};
  if(r.email)body.email_tomador=r.email;
  if(str(d.nbs))body.codigo_nbs=code(d.nbs,/^\d{9}$/,'o código NBS');
  if(str(d.localTax))body.codigo_tributacao_municipal_iss=code(d.localTax,/^\d{3}$/,'o código municipal de ISS');
  if(body.codigo_opcao_simples_nacional===3)body.regime_tributario_simples_nacional=Number(code(d.simple,/^[123]$/,'o regime de apuração do Simples'));
  if(str(d.pisCofins))body.situacao_tributaria_pis_cofins=code(d.pisCofins,/^\d{2}$/,'o CST de PIS/COFINS');
  if([d.federal,d.stateTax,d.localRate].some(v=>str(v))){
    body.percentual_total_tributos_federais=decimal(d.federal,'os tributos federais');
    body.percentual_total_tributos_estaduais=decimal(d.stateTax,'os tributos estaduais');
    body.percentual_total_tributos_municipais=decimal(d.localRate,'os tributos municipais');
  }
  return {body,total};
}
export function localTime(zone,now=Date.now()){
  return new Date(now+Number(zone)*3600000).toISOString().slice(0,19)+zone+':00';
}
export function build(data,profile,env,now=Date.now()){
  const p=company(profile);
  environment(env);
  check(typeof data?.model==='string'&&Object.hasOwn(models,data.model),'Escolha o modelo da nota.');
  const service=['nfse','nfsen'].includes(data.model);
  const time=localTime(p.zone,now),r=recipient(data.customer||{},data.model==='nfce');
  const result=service?services(data,p,r,time):goods(data,p,r,env,time);
  return {...result,...source(data.sourceKey,data.sourceLabel,service),model:data.model};
}
