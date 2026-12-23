// node --test tests/interface.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const window={};
runInNewContext(read('assets/pontoos/interface.js'),{window});
const UI=window.PontoUI;
const inventory=[
  {id:'a',name:'Câmera',category:'Peças',code:'CM',quantity:1,minimum:2,cost:30,price:80},
  {id:'b',name:'Tela',category:'Peças',code:'TL',quantity:0,minimum:0,price:240},
  {id:'c',name:'Cabo',category:'USB',code:'CB',quantity:3,minimum:3,price:30}
];
test('Estoque separa situações, combina busca e categoria e preserva a lista original',()=>{
  const keys=opts=>UI.stockQuery(inventory,opts).rows.map(p=>p.id).join(',');
  assert.equal(keys({filter:'zero'}),'b');
  assert.equal(keys({filter:'normal'}),'c');
  assert.equal(keys({filter:'low'}),'a');
  assert.equal(keys({category:'Peças',search:'camera'}),'a');
  assert.equal(keys({category:'Peças',filter:'normal'}),'');
  assert.equal(keys({search:'cb'}),'c');
  assert.equal(keys({sort:'quantity'}),'b,a,c');
  assert.equal(keys({sort:'price'}),'b,a,c');
  assert.equal(keys({sort:'name'}),'c,a,b');
  assert.equal(keys({}),'a,b,c');
});
function elements(){
  const nodes={};
  return key=>nodes[key]??={value:'',setAttribute(k,v){this[k]=v;}};
}
test('Contadores e valores respeitam o filtro, visibilidade das imagens e caracteres especiais',()=>{
  const $=elements();
  $('stockFilter').value='low';
  UI.stock($,inventory,true);
  assert.equal($('stockCount-all').textContent,'3');
  assert.equal($('stockCount-low').textContent,'1');
  assert.equal($('stockTab-low')['aria-pressed'],'true');
  assert.match($('stockList').innerHTML,/sku-thumb/);
  assert.match($('stockList').innerHTML,/50,00/);
  assert.doesNotMatch($('stockList').innerHTML,/Tela|Cabo/);
  UI.stock($,[{...inventory[0],name:'<b>Peça</b>',id:'"peça'}],false);
  assert.match($('stockList').innerHTML,/&lt;b&gt;Peça/);
  assert.doesNotMatch($('stockList').innerHTML,/sku-thumb|<b>Peça/);
});
test('Painel soma o mês correto e conserva as ações da OS',()=>{
  const $=elements();
  const orders=[{number:'OS-419',customer:'Rosa & Ana',paid:150,entryDate:'2025-12-29',id:'id1'},
    {number:'OS-420',paid:20,entryDate:'2026-01-02',id:'id2'}];
  UI.dashboard($,{inventory,orders,now:new Date(2026,0,12),displayName:'Oficina',customerCount:2,
    sales:[{date:'2026-01-01',total:30}],expenses:[{createdAt:'2026-01-01',amount:15}]});
  assert.match($('dashEntry').textContent,/50,00/);
  assert.match($('dashExit').textContent,/15,00/);
  assert.equal($('dashEntryChart').innerHTML.match(/<span/g).length,6);
  const rows=UI.orderRows(orders);
  for(const pattern of [/#419/,/Rosa &amp; Ana/,/data-order-view="id1"/,/data-order-message="id2"/,/data-order-delete="id2"/])assert.match(rows,pattern);
  assert.match(UI.orderRows([]),/data-create-order/);
  assert.doesNotMatch(UI.orderRows([],true),/data-create-order/);
});
test('Ícones, prévias e links públicos apontam para os mesmos recursos',()=>{
  const symbols=read('assets/pontoos/icones.svg');
  const site=read('site.html'),app=read('index.html'),demo=read('assets/pontoos/vitrine.js');
  for(const [,name] of (site+app).matchAll(/icones\.svg[^"]*#i-([\w-]+)"/g))assert.ok(symbols.includes('id="i-'+name+'"'),name);
  const authLinks=[...site.matchAll(/index\.html\?auth=login&amp;v=([^"]+)/g)];
  assert.equal(authLinks.length,7);
  assert.ok(authLinks.every(([,v])=>demo.includes('index.html?auth=login&v='+v)));
  assert.equal((site.match(/data-screen="/g)||[]).length,5);
  assert.equal((app.match(/class="modal-icon"/g)||[]).length,18);
  assert.doesNotMatch(demo,/localStorage|sessionStorage|supabase|allow-scripts/);
});
