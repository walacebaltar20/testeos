# PontoOS — Assistência Técnica

Sistema de ordens de serviço com checklist de hardware de 22 itens e transferência online do checklist para o celular por QR Code.

## Publicar grátis no GitHub Pages

1. Extraia este ZIP.
2. Envie **todos os arquivos** para a pasta principal (raiz) de um repositório no GitHub. O arquivo `index.html` precisa ficar diretamente na raiz.
3. No repositório, abra **Settings → Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**.
5. Escolha a branch `main` (ou a branch principal do repositório) e a pasta `/(root)`, depois clique em **Save**.
6. Aguarde o GitHub Pages publicar. O endereço ficará no próprio painel Pages e terá formato `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

A documentação oficial: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

## Ativar QR online (necessário configurar uma vez)

O QR de um toque exige uma base online para que o celular e o computador troquem resultados pela internet.

1. Crie um projeto no Supabase: https://supabase.com/.
2. No projeto, abra **SQL Editor**, cole o arquivo `PONTOOS-ONLINE-SUPABASE.sql` e execute.
3. Em **Project Settings → API Keys** (ou no painel **Connect**), copie a **Project URL** e a **publishable key** (`sb_publishable_...`). Também é aceito o `anon` legado.
4. Abra o endereço HTTPS publicado do PontoOS no computador.
5. Clique em **Nova OS → Configurar online** (na área do checklist) e informe:
   - Endereço HTTPS publicado do PontoOS (ex.: `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`)
   - Project URL do Supabase
   - Chave pública / publishable key
6. Clique em **Testar conexão** e depois em **Salvar configuração**.
7. Na OS, clique em **Enviar para celular (QR online)**. O celular abre o link pela câmera normal; marque os testes e toque em **Enviar resultados para OS**. O computador recebe os resultados automaticamente.

## O que o QR online transfere

Somente o número da OS, tipo/modelo do equipamento e os resultados do checklist/observações. Não são enviados nome, telefone ou e-mail do cliente. O registro temporário é removido do Supabase depois de recebido pelo computador.

## Segurança

- No navegador, use somente a chave `sb_publishable_...` ou a chave `anon` legada. **Nunca** use `sb_secret_...` ou `service_role`.
- A chave publishable é pública por definição. A proteção dos registros de checklist usa RLS e um identificador aleatório de sessão.
- Os dados completos das ordens ainda ficam no armazenamento local do navegador do computador. Exporte backups JSON regularmente. O banco online desta versão serve apenas para transportar o checklist entre computador e celular.

## Uso sem internet / QR manual

Os botões de transferência manual continuam disponíveis como alternativa, sem sessão online.
