# Notas fiscais do PontoOS

O caminho é **Caixa → Notas fiscais**. Cada conta tem um cadastro por ambiente. A tela inicia em homologação e só muda para produção por escolha explícita. A opção de produção exige digitar **EMITIR** em cada revisão.

## Preparar a empresa

1. Em **Configurar empresa**, preencha CNPJ, razão social, regime tributário, inscrições, endereço, código IBGE e fuso. A UF filtra as sugestões de município. O código pode ser digitado se o diretório do IBGE estiver indisponível.
2. Habilite a empresa e os modelos necessários na [Focus NFe](https://doc.focusnfe.com.br/docs/como-cadastrar-uma-empresa). Configure certificado e autorizações no emissor. Confira credenciamento, CSC para NFC-e e, para serviços, o [padrão aceito pela prefeitura](https://focusnfe.com.br/guides/nfse/municipios-integrados/).
3. Em **Editar empresa**, insira o token individual da empresa para o ambiente selecionado. Use exclusivamente o token de homologação nos testes. Nunca publique credenciais ou certificados no GitHub. O cadastro sem token permite revisar o conteúdo da nota.
4. Em **Nova nota**, escolha o modelo e uma venda ou OS. Para preenchimento manual, use um identificador estável e exclusivo da operação. Confirme com a contabilidade a classificação fiscal e os valores. Separe as peças da mão de obra.
5. Confira a prévia, selecione a confirmação e envie para homologação. Consulte a situação, os valores e os arquivos retornados. Algumas prefeituras não oferecem [homologação](https://doc.focusnfe.com.br/reference/ambiente). O sistema não muda de ambiente sozinho.
6. Habilite a produção somente depois de validar o fluxo e o enquadramento da empresa. O token é separado do ambiente de testes. O PontoOS não contrata o serviço nem habilita a empresa automaticamente.

## Escopo

| Modelo | Operação preparada | Rota |
| --- | --- | --- |
| NF-e 55 | Venda presencial sem frete, um ou vários produtos | `/v2/nfe` |
| NFC-e 65 | Venda ao consumidor, identificação opcional na tela | `/v2/nfce` |
| NFS-e municipal | Serviço da OS ou manual, lista municipal | `/v2/nfse` |
| NFS-e nacional | Declaração de prestação de serviço com código nacional | `/v2/nfsen` |

São suportados os códigos e as operações expostos no formulário. A tela não determina o enquadramento fiscal, benefícios, regras especiais por UF ou exigências específicas de cada prefeitura. Casos de substituição tributária com cálculo próprio, devolução, notas complementares, contingência, cancelamento e correção devem ser tratados no emissor. A autorização depende do serviço fiscal da empresa. Uma prévia ou solicitação em processamento não tem o estado de nota autorizada.

## Acompanhar

A função reserva a origem antes da transmissão. Em caso de incerteza, use **Consultar** e confira a referência no painel da Focus. Não crie uma segunda referência para contornar a proteção. Uma rejeição confirmada permite corrigir os dados e enviar a mesma origem novamente. Guarde os documentos autorizados retornados pelo emissor. A disponibilidade de XML e PDF depende da resposta recebida.

## Manutenção

A função `pontoos-fiscal` requer JWT, verifica a identidade no Auth e confere a sessão no banco. O esquema privado `pontoos_fiscal` tem RLS e não é exposto ao navegador. Os tokens ficam no Vault. O histórico e os dados fiscais são vinculados à conta e ao ambiente. A exclusão da conta remove o cadastro, os tokens associados e o histórico local. Preserve os documentos conforme as obrigações da empresa.

A estrutura SQL em `supabase/sql/pontoos-fiscal.sql` já foi aplicada ao projeto do PontoOS. A publicação da página não atualiza a função no Supabase. Ao manter o módulo, publique juntos os três arquivos de `supabase/functions/pontoos-fiscal` e confira a origem CORS. Execute `node --test tests/fiscal.mjs` com Node 24 para verificar os contratos com respostas simuladas.
