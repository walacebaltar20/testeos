// Formato da oficina e validação de importação. Não lê sessão, cobrança ou credenciais.
(function(root){
  const keys=['orders','technicians','inventory','expenses','sales','savedCustomers','deletedCustomerKeys'];
  const empty=()=>Object.fromEntries(keys.map(k=>[k,[]]));
  function unpack(record,metadata={}){
    const data=empty();
    if(record?.workshop==null || (typeof record.workshop==='object'&&!Array.isArray(record.workshop)&&Object.keys(record.workshop).length===0)){
      record={orders:record?.orders??[],technicians:record?.technicians??[],workshop:{
        inventory:metadata?.pontoos_inventory??[],sales:metadata?.pontoos_sales??[],expenses:metadata?.pontoos_expenses??[],
        savedCustomers:metadata?.pontoos_customers??[],deletedCustomerKeys:metadata?.pontoos_deleted_customers??[]
      }};
    }
    for(const k of keys){
      const field=(['orders','technicians'].includes(k)?record:record.workshop)?.[k];
      if(!Array.isArray(field))throw Error('Formato inesperado na nuvem. Dados não alterados.');
      data[k]=field;
    }
    return data;
  }
  function parseBackup(raw,current){
    let data;
    try{data=JSON.parse(raw,(key,value)=>{
      if(['__proto__','prototype','constructor'].includes(key))throw Error();
      return value;
    });}catch{throw Error('Arquivo JSON inválido.');}
    if(Array.isArray(data))data={orders:data};
    else if(data?.app!=='PontoOS'||(data.version!=null&&![1,2,3,4].includes(data.version)))throw Error('Versão de backup incompatível.');
    if(!Array.isArray(data.orders))throw Error('O arquivo não contém uma lista de ordens.');
    const next=empty();
    for(const key of keys){
      if(!Object.hasOwn(data,key)){
        if(data.version===4)throw Error('Arquivo incompleto. Falta '+key+'.');
        next[key]=current[key];
        continue;
      }
      const rows=data[key],ids=new Set();
      if(!Array.isArray(rows))throw Error('Lista inválida em '+key+'.');
      next[key]=rows.map((v,i)=>{
        const bad=()=>{throw Error('Registro inválido ou duplicado em '+key+' (linha '+(i+1)+').');};
        if(key==='deletedCustomerKeys'){if(typeof v!=='string')bad();return v;}
        if(key==='technicians'&&typeof v==='string')v={name:v,phone:'',specialty:''};
        if(!v||typeof v!=='object'||Array.isArray(v))bad();
        if(['orders','sales','expenses','inventory'].includes(key)){
          if(typeof v.id!=='string'||!/^[a-zA-Z0-9_.:-]{1,128}$/.test(v.id)||ids.has(v.id))bad();
          ids.add(v.id);
        }
        for(const k of ['customer','phone','name','document','customerDocument','brandModel','device','status','number','entryDate','photo']){
          if(v[k]!=null&&typeof v[k]!=='string')bad();
        }
        if(key==='orders'&&(!v.number||!v.customer||!v.status||!/^\d{4}-\d\d-\d\d$/.test(v.entryDate||'')))bad();
        if(['inventory','technicians','savedCustomers'].includes(key)&&!v.name?.trim()&&!v.phone?.trim())bad();
        if(v.photo&&!/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v.photo))bad();
        for(const k of ['total','paid','quantity','price','amount','cost','minimum','servicePrice','unitPrice'])
          if(v[k]!=null&&(!['string','number'].includes(typeof v[k])||!Number.isFinite(Number(v[k]))))bad();
        return v;
      });
    }
    return next;
  }
  async function commit(write,apply,data){
    const rev=await write(data);
    if(typeof rev!=='string'||!Number.isFinite(Date.parse(rev)))throw Error('A nuvem não confirmou a gravação. Atualize antes de repetir.');
    apply(data,rev);
  }
  root.PontoOficina={keys,empty,unpack,parseBackup,commit};
})(globalThis);
