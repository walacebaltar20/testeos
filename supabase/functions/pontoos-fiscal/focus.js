import {check,environment,models,str} from './payload.js';

export function origin(env) {
  return environment(env)==='homologacao'?'https://homologacao.focusnfe.com.br':'https://api.focusnfe.com.br';
}
export function documentURL(value,env) {
  if(typeof value!=='string'||!value||value.length>2048)return;
  try{
    const u=new URL(value,origin(env));
    if(u.protocol!=='https:'||u.username||u.password||u.port||
      !/(^|\.)focusnfe\.com\.br$|\.gov\.br$/.test(u.hostname))return;
    return u.href;
  }catch{return;}
}
const statuses=new Map([
  ['autorizado','autorizado'],['autorizada','autorizado'],['cancelado','cancelado'],['cancelada','cancelado'],
  ['processando_autorizacao','processando'],['processando_cancelamento','processando'],
  ['erro_autorizacao','rejeitado'],['denegado','denegado'],['denegada','denegado']
]);
export async function focus({env,model,ref,token,body},send=fetch) {
  check(Object.hasOwn(models,model)&&/^[0-9a-f-]{36}$/i.test(ref),'Referência inválida.');
  check(/^[\x21-\x39\x3b-\x7e]{8,256}$/.test(token||''),'Configure o token da Focus NFe neste ambiente.');
  const url=origin(env)+'/v2/'+model+(body?'?ref=':'/')+ref;
  const auth=btoa(token+':');
  const uncertain={state:'pendente',result:{message:'Retorno ainda não confirmado. Consulte a referência antes de qualquer novo envio.'}};
  try {
    const res=await send(url,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(14500),
      headers:{Authorization:'Basic '+auth,Accept:'application/json','Content-Type':'application/json'},
      ...(body?{body:JSON.stringify(body)}:{})});
    const d=await res.json().catch(()=>null);
    if(res.status>=500||!d||typeof d!=='object')return uncertain;
    if(d.ref&&d.ref!==ref)return uncertain;
    const safe=value=>str(value).replaceAll(token,'[oculto]').replaceAll(auth,'[oculto]').slice(0,600);
    const errors=Array.isArray(d.erros)?d.erros.slice(0,5).map(e=>[safe(e.codigo),safe(e.mensagem),safe(e.correcao)].filter(Boolean).join(' ')).join(' · '):'';
    const message=safe(errors||d.mensagem_sefaz||d.mensagem||d.mensagem_erro);
    if(!res.ok){
      const credential=[401,403].includes(res.status);
      const badRequest=body && (credential||([400,422].includes(res.status)&&!!d.codigo&&!/process|duplic|referenc|ja_emit/i.test(d.codigo)));
      return {state:badRequest?'rejeitado':'pendente',result:{
        message:credential?'O emissor recusou o acesso. Confira a empresa, o ambiente e o token.':
          res.status===429?'Limite de consultas atingido. Consulte mais tarde.':
          message||uncertain.result.message,
        ...(res.status===404&&!body&&d.codigo==='nao_encontrado'?{notFound:true}:{})}};
    }
    const state=statuses.get(d.status)||'pendente';
    const result={message:message||(state==='pendente'?uncertain.result.message:''),
      number:safe(d.numero||d.numero_nota_fiscal),series:safe(d.serie),key:safe(d.chave_nfe||d.chave_nfce||d.chave_nfse||d.codigo_verificacao),
      protocol:safe(d.protocolo||d.protocolo_autorizacao)};
    if(state==='autorizado'){
      const xml=documentURL(d.caminho_xml_nota_fiscal||d.url_xml||d.caminho_xml,env);
      const pdf=documentURL(d.caminho_danfe||d.caminho_danfce||d.caminho_danfse||d.url_danfse||d.url,env);
      if(xml&&safe(xml)===xml)result.xml=xml;
      if(pdf&&safe(pdf)===pdf)result.pdf=pdf;
    }
    return {state,result};
  }catch{return uncertain;}
}
