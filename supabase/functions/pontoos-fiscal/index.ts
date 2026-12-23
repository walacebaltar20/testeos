import postgres from 'npm:postgres@3.4.7';
import { InputError,build,check,company,environment,str } from './payload.js';
import { focus } from './focus.js';

const web='https://walacebaltar20.github.io';
const cors={'Access-Control-Allow-Origin':web,'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
const json=(data:unknown,status=200)=>Response.json(data,{headers:cors,status});
const sql=postgres(Deno.env.get('SUPABASE_DB_URL')!,{prepare:false,max:2,idle_timeout:15,connect_timeout:8,onnotice:()=>{}});
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

async function session(req:Request) {
  const bearer=req.headers.get('Authorization')||'';
  if(!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(bearer))return;
  const user=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/user',{
    headers:{Authorization:bearer,apikey:Deno.env.get('SUPABASE_ANON_KEY')!},signal:AbortSignal.timeout(8000)
  });
  if(!user.ok)return;
  const {id,is_anonymous}=await user.json();
  if(!uuid.test(id)||is_anonymous)return;
  // A identidade vem do Auth. A sessão específica também deve continuar ativa.
  const parts=bearer.split('.')[1].replaceAll('-','+').replaceAll('_','/');
  const sid=JSON.parse(atob(parts)).session_id;
  if(!uuid.test(sid))return;
  const [active]=await sql`select 1 from auth.sessions where id=${sid} and user_id=${id}
    and (not_after is null or not_after>now())`;
  if(active)return id as string;
}

async function profile(owner:string,env:string) {
  const [row]=await sql`select company,revision,secret_id is not null as connected
    from pontoos_fiscal.profiles where owner=${owner} and environment=${env}`;
  return row||null;
}
async function save(owner:string,env:string,data:any){
  const c=company(data.company),token=str(data.token);
  check(!token||/^[\x21-\x39\x3b-\x7e]{8,256}$/.test(token),'Confira o token da empresa, sem espaços.');
  check(!(token && data.disconnect),'Escolha entre substituir e remover o token.');
  await sql.begin(async tx=>{
    await tx`select pg_advisory_xact_lock(hashtext(${owner}),hashtext(${env}))`;
    const [old]=await tx`select secret_id,company,revision from pontoos_fiscal.profiles
      where owner=${owner} and environment=${env} for update`;
    check((old?.revision||'')===str(data.revision),'Cadastro atualizado em outra janela. Recarregue as notas fiscais.');
    const changed=old&&old.company.cnpj!==c.cnpj;
    if(changed){
      const [existing]=await tx`select 1 from pontoos_fiscal.documents where owner=${owner} and environment=${env} limit 1`;
      check(!existing,'Este cadastro já tem histórico. Para emitir por outro CNPJ, use uma conta própria.');
    }
    let secret=changed||data.disconnect?null:old?.secret_id||null;
    if(token){
      const [v]=await tx`select vault.create_secret(${token}) as id`;
      secret=v.id;
    }
    await tx`insert into pontoos_fiscal.profiles(owner,environment,company,secret_id)
      values(${owner},${env},${tx.json(c)},${secret})
      on conflict(owner,environment) do update set company=excluded.company,secret_id=excluded.secret_id,
      revision=gen_random_uuid(),updated_at=now()`;
  });
  return {profile:await profile(owner,env)};
}
async function list(owner:string,env:string,data:any){
  const offset=Number(data.offset||0);
  check(Number.isSafeInteger(offset)&&offset>=0&&offset<=1000000,'Página inválida.');
  const rows=await sql`select ref,model,source_label,source_key,total,state,result,created_at
    from pontoos_fiscal.documents where owner=${owner} and environment=${env}
    order by created_at desc,ref desc limit 21 offset ${offset}`;
  return {profile:await profile(owner,env),documents:rows.slice(0,20),more:rows.length>20};
}
async function issue(owner:string,env:string,data:any){
  check(data.confirm===(env==='producao'?'EMITIR':'TESTAR'),'Confirme o ambiente da nota.');
  // Commit da reserva antes de qualquer I/O externo. O índice único decide a corrida.
  const order=await sql.begin(async tx=>{
    const [p]=await tx`select p.company,p.revision,v.decrypted_secret as token
      from pontoos_fiscal.profiles p left join vault.decrypted_secrets v on p.secret_id=v.id
      where p.owner=${owner} and p.environment=${env} for update of p`;
    check(p?.token,'Configure o token da Focus NFe para esta empresa e ambiente.');
    check(p.revision===data.revision,'O cadastro mudou. Reabra a nota e revise os dados.');
    const d=build(data.draft,p.company,env);
    check(d.total===data.total,'O total mudou. Revise a nota novamente.');
    const [row]=await tx`insert into pontoos_fiscal.documents(owner,environment,model,source_key,source_label,total,request)
      values(${owner},${env},${d.model},${d.sourceKey},${d.sourceLabel},${d.total},${tx.json(d.body)})
      on conflict do nothing returning ref`;
    check(row,'Esta origem já tem uma nota reservada. Atualize o histórico e consulte a situação.');
    return {ref:row.ref,model:d.model,token:p.token,body:d.body};
  });
  const reply=await focus({env,...order});
  return await record(owner,env,order.ref,reply);
}
async function record(owner:string,env:string,ref:string,reply:any){
  // Uma consulta atrasada não rebaixa o estado de uma autorização já confirmada.
  const [row]=await sql`update pontoos_fiscal.documents set state=${reply.state},result=${sql.json(reply.result)},checked_at=now()
    where ref=${ref} and owner=${owner} and environment=${env}
    and (state in ('pendente','processando') or
      (state='autorizado' and ${reply.state} in ('autorizado','cancelado')))
    returning ref,state,result`;
  return {document:row||{ref}};
}
async function consult(owner:string,env:string,data:any){
  const ref=str(data.ref);
  check(uuid.test(ref),'Referência inválida.');
  const [d]=await sql`select d.model,d.state,v.decrypted_secret as token from pontoos_fiscal.documents d
    join pontoos_fiscal.profiles p using(owner,environment)
    left join vault.decrypted_secrets v on p.secret_id=v.id
    where d.ref=${ref} and d.owner=${owner} and d.environment=${env}`;
  check(d,'Nota não encontrada nesta conta.');
  check(d.token,'Configure o token da empresa para consultar.');
  const reply=await focus({env,ref,model:d.model,token:d.token,body:null});
  if(d.state==='autorizado'&&!['autorizado','cancelado'].includes(reply.state))
    return {document:{ref,state:d.state},warning:'Consulta sem confirmação. Mantida a última autorização conhecida.'};
  return await record(owner,env,ref,reply);
}
Deno.serve(async req=>{
  if(req.headers.get('origin')&&req.headers.get('origin')!==web)return json({error:'Origem inválida.'},403);
  if(req.method==='OPTIONS')return new Response(null,{headers:cors,status:204});
  if(req.method!=='POST')return json({error:'Método inválido.'},405);
  try{
    const owner=await session(req);
    if(!owner)return json({error:'Entre novamente na sua conta.'},401);
    if(Number(req.headers.get('content-length')||0)>96000)return json({error:'Nota muito extensa.'},413);
    const raw=await req.text();
    check(raw.length<=96000,'Nota muito extensa.');
    const data=JSON.parse(raw),env=environment(data?.env);
    switch(data.action){
      case 'list':return json(await list(owner,env,data));
      case 'save':return json(await save(owner,env,data));
      case 'issue':return json(await issue(owner,env,data));
      case 'consult':return json(await consult(owner,env,data));
      default:return json({error:'Ação inválida.'},400);
    }
  }catch(error){
    if(error instanceof InputError)return json({error:error.message},400);
    if(error instanceof SyntaxError)return json({error:'Confira os dados da requisição.'},400);
    // Não registrar dados, cabeçalhos, parâmetros de SQL ou erros do provedor.
    return json({error:'Serviço fiscal indisponível. Atualize o histórico antes de reenviar.'},503);
  }
});
