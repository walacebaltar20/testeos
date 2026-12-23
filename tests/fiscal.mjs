// node --test tests/fiscal.mjs — nenhuma requisição externa.
import test from 'node:test';
import assert from 'node:assert/strict';
import {company,build,ufCodes,localTime,InputError} from '../supabase/functions/pontoos-fiscal/payload.js';
import {focus,documentURL} from '../supabase/functions/pontoos-fiscal/focus.js';

const addr={uf:'SP',ibge:'3550308',city:'São Paulo',zip:'01001-000',street:'Praça da Sé',number:'1',district:'Sé'};
const p={name:'EMPRESA DE TESTE',cnpj:'11.222.333/0001-81',crt:'1',ie:'12345',im:'56789',zone:'-03',...addr};
const customer={doc:'529.982.247-25',name:'CLIENTE DE TESTE',...addr};
const item={qty:3,price:'3,35',sku:'P1',unit:'UN',ncm:'84713012',icms:'102',pis:'49',pisRate:'0',cofins:'49',cofinsRate:'0',origin:'0',cfop:'5102',description:'Peça de teste'};
const sale={model:'nfe',items:[item],nature:'VENDA',consumer:'1',payment:'01',indIE:'9',customer,sourceKey:'sale:id-1',sourceLabel:'Venda'};
const os={model:'nfse',customer,price:'115.25',list:'1401',description:'Reparo',iss:'2',retained:'1',location:addr.ibge,competence:'2026-01-02',sourceKey:'os:ordem-1',sourceLabel:'OS 1'};
const env='homologacao',now=Date.parse('2026-05-01T01:00Z');
const ref='cf9df736-7b04-4f17-a3c9-3ee763ab1cf1',token='teste-nao-valido';
const issue=d=>build(d,p,env,now);
const mock=(d,status=200)=>async()=>Response.json(d,{status});
test('Empresa, 27 UFs, município, fuso e proteção contra dados extras',()=>{
  assert.equal(Object.keys(ufCodes).length,27);
  assert.equal(localTime(p.zone,now),'2026-04-30T22:00:00-03:00');
  assert.equal(company({...p,token}).token,undefined);
  assert.equal(company(p).cnpj,'11222333000181');
  for(const changes of [{cnpj:'12345678901234'},{cnpj:'11111111111111'},{uf:'RJ'},{ibge:'123'},{zone:'-14'},{uf:'__proto__'}])
    assert.throws(()=>company({...p,...changes}),InputError);
});
test('NF-e, dois produtos, arredondamento, destinatário e tributos',()=>{
  const d=issue({...sale,items:[item,{...item,price:'0,10',qty:'2',cst:'000',classification:'000001',base:'0.20',cbs:'0.9',ibsCity:'0',ibsUF:'0.1'}]});
  assert.equal(d.total,10.25);
  assert.equal(d.body.formas_pagamento[0].valor_pagamento,10.25);
  assert.match(d.body.nome_destinatario,/SEM VALOR/);
  assert.equal(d.body.cpf_destinatario,'52998224725');
  assert.equal(d.body.items[1].numero_item,2);
  assert.equal(d.body.ibs_cbs_base_calculo,0.2);
  assert.equal(build(sale,p,'producao').body.nome_destinatario,customer.name);
});
test('NFC-e sem consumidor identificado e ambiente de teste',()=>{
  const d=issue({...sale,model:'nfce',customer:{}});
  assert.equal(d.total,10.05);
  assert.match(d.body.items[0].descricao,/HOMOLOGACAO/);
  assert.ok(!d.body.cpf_destinatario);
});
test('NFS-e municipal e DPS nacional usam contratos separados',()=>{
  const m=issue(os).body;
  assert.equal(m.servico.valor_servicos,115.25);
  assert.equal(m.prestador.codigo_municipio,p.ibge);
  assert.equal(m.servico.iss_retido,false);
  const n=issue({...os,model:'nfsen',national:'140101',special:'0',simple:'1'}).body;
  assert.equal(n.codigo_municipio_emissora,3550308);
  assert.equal(n.valor_iss,2.31);
  assert.equal(n.codigo_opcao_simples_nacional,3);
  assert.equal(n.servico,undefined);
});
test('Bloqueia dados incoerentes antes do envio',()=>{
  for(const bad of [{...sale,items:[]},{...sale,model:'toString'},{...sale,customer:{...customer,doc:'000.000.000-00'}},
    {...os,competence:'2028-01-01'},{...os,sourceKey:'sale:x'},{...os,price:'-1'},{...os,price:'0'},{...os,iss:'NaN'},
    {...os,model:'nfsen'},...['qty','price','ncm','cfop','pis','icms','description'].map(k=>({...sale,items:[{...item,[k]:''}]}))])
    assert.throws(()=>issue(bad),InputError);
  assert.throws(()=>build(sale,p,'prod'),InputError);
});
test('As quatro rotas usam a referência e o ambiente exatos. Consulta não faz POST.',async()=>{
  for(const model of ['nfe','nfce','nfse','nfsen']){
    for(const env of ['homologacao','producao']){
      for(const body of [{test:true},null]){
        let call;
        const response=await focus({model,ref,env,body,token},async(url,opts)=>{call={url,opts};return Response.json({status:'processando_autorizacao'});});
        assert.equal(call.url,'https://'+(env==='producao'?'api':'homologacao')+'.focusnfe.com.br/v2/'+model+(body?'?ref=':'/')+ref);
        assert.equal(call.opts.method,body?'POST':'GET');
        assert.equal(call.opts.redirect,'error');
        assert.equal(response.state,'processando');
      }
    }
  }
});
test('Retorno do emissor, incerteza, falhas de validação e links',async()=>{
  const ctx={env,ref,token,model:'nfe',body:{}};
  const result=await focus(ctx,mock({status:'autorizado',numero:'43',ref,caminho_xml_nota_fiscal:'/xml/1.xml',caminho_danfe:'https://api.focusnfe.com.br/arquivo.pdf'}));
  assert.equal(result.state,'autorizado');
  assert.equal(result.result.number,'43');
  assert.equal(result.result.xml,'https://homologacao.focusnfe.com.br/xml/1.xml');
  for(const str of ['javascript:alert()','https://falso.test','//focusnfe.com.br.falso.test','http://focusnfe.com.br'])assert.equal(documentURL(str,env),undefined);
  for(const fn of [mock({status:'autorizado',ref:'outra'}),mock({status:'autorizado'},503),mock({codigo:'duplicidade'},422),async()=>{throw Error('timeout');}])
    assert.equal((await focus(ctx,fn)).state,'pendente');
  const bad=await focus(ctx,mock({codigo:'erro_validacao',mensagem:token},422));
  assert.equal(bad.state,'rejeitado');assert.ok(!JSON.stringify(bad).includes(token));
  assert.equal((await focus({...ctx,body:null},mock({codigo:'nao_encontrado'},404))).state,'pendente');
  assert.equal((await focus(ctx,mock({status:'erro_autorizacao'}))).state,'rejeitado');
  assert.equal((await focus(ctx,mock({status:'cancelado'}))).state,'cancelado');
});
