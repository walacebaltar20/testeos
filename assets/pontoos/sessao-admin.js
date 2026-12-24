// A autorização do painel é conferida no servidor. Este módulo só coordena a navegação.
const PontoAdminSession = (() => {
  const savedKey='pontoos_auth_session_v1';
  const transferKey='pontoos_admin_transfer_v1';
  const exitKey='pontoos_admin_logout_v1';
  const isAdmin=user=>user?.app_metadata?.pontoos_admin===true ||
    String(user?.email||'').trim().toLowerCase()==='baltarimportsbr@gmail.com';

  function clearOld(confirmedToken){
    try{
      const saved=JSON.parse(localStorage.getItem(savedKey)||'null');
      if(isAdmin(saved?.user)||(confirmedToken && saved?.access_token===confirmedToken)){
        localStorage.removeItem(savedKey);
        return true;
      }
    }catch{}
    return false;
  }
  function exitVersion(){
    try{return localStorage.getItem(exitKey)||'';}catch{return '';}
  }
  function forgetTransfer(){
    try{sessionStorage.removeItem(transferKey);}catch{}
  }
  function broadcastExit(){
    forgetTransfer();
    clearOld();
    try{localStorage.setItem(exitKey,crypto.randomUUID());}catch{}
  }
  function openPanel(access,version){
    if(!access||version!==exitVersion())throw Error('Sessão encerrada. Entre novamente.');
    const id=crypto.randomUUID();
    // Uso único, só nesta aba. O endereço nunca recebe senha nem token de acesso.
    try{
      sessionStorage.setItem(transferKey,JSON.stringify({access,id,version,until:Date.now()+30000}));
      location.replace('admin.html?v=suporte1#acesso='+id);
    }catch{
      forgetTransfer();
      throw Error('Abra o painel administrativo e entre novamente.');
    }
  }
  function takeTransfer(){
    const id=new URLSearchParams(location.hash.slice(1)).get('acesso');
    if(id)history.replaceState(null,'',location.pathname+location.search);
    try{
      const item=JSON.parse(sessionStorage.getItem(transferKey)||'null');
      if(id&&item?.id===id&&item.version===exitVersion()&&item.until>Date.now()&&typeof item.access==='string')return item.access;
    }catch{}finally{forgetTransfer();}
    return '';
  }
  return {exitKey,isAdmin,clearOld,exitVersion,forgetTransfer,broadcastExit,openPanel,takeTransfer};
})();
