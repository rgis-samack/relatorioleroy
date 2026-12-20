# Privacidade dos Dados e dos Scripts no GitHub Pages

Existem **duas privacidades diferentes** neste projeto — e entender cada uma evita surpresas ao publicar no GitHub.

---

## 1. Privacidade dos DADOS dos relatórios CSV (100% garantida)

No modelo antigo (`leroneng`), o programa Python lia os CSVs e embutia **todos os registros** dentro de um `index.html` de ~15 MB enviado para o GitHub público (mesmo com ofuscação XOR, alguém com acesso à página consegue recuperar a chave no próprio JS e ler os dados).

Na nova pasta **`relatorioleroy`**:
- O repositório no GitHub guarda **apenas o site vazio** (~40 KB: `index.html`, `style.css`, `app.js`).
- Quando o usuário escolhe ou arrasta um `.csv`, o arquivo é lido exclusivamente com `FileReader` na **memória RAM do navegador**.
- **Zero envio para servidor, zero envio para o GitHub, zero gravação em `localStorage`/cookies.**
- Se o usuário fechar ou atualizar a aba, os dados desaparecem imediatamente.

> Resultado: mesmo que qualquer pessoa acesse o repositório público no GitHub, **não existe nenhum dado de loja, produto, EAN, quantidade ou valor lá dentro.**

---

## 2. Privacidade dos seus SCRIPTS no GitHub Pages (realidade técnica + opções)

No **plano gratuito do GitHub**:
- O **GitHub Pages só funciona em repositórios PÚBLICOS**.
- Ou seja, qualquer arquivo enviado para o repositório público pode ser visto diretamente no GitHub (`app.js`, `style.css`, `index.html`).
- Além disso, mesmo usando hospedagem privada, **todo JavaScript que roda no navegador precisa ser baixado pelo navegador** — então alguém técnico consegue inspecioná-lo no DevTools.

### As 3 melhores formas de publicar protegendo seus scripts

#### Opção A — Igual ao seu projeto `samsclub` (GitHub Pages grátis + código-fonte fora do repo público)
1. **Guarde o código original legível apenas localmente** (ou em um **repositório GitHub PRIVADO** separado, ex.: `relatorioleroy-src`, sem Pages).
2. Antes de publicar no repositório público **`relatorioleroy`**, ofusque o `app.js` usando o `javascript-obfuscator` (exige [Node.js](https://nodejs.org/) instalado):
   ```powershell
   # Instalar uma única vez (ou usar npx sem instalar globalmente)
   npm install -g javascript-obfuscator

   # Gerar versão ofuscada para subir no GitHub (NÃO sobrescreva seu original!)
   javascript-obfuscator app.js `
     --output dist/app.js `
     --compact true `
     --control-flow-flattening true `
     --numbers-to-expressions true `
     --string-array true `
     --string-array-encoding base64
   ```
3. Suba para o repositório público **`relatorioleroy`** apenas:
   - `index.html`
   - `style.css` *(pode minificar também)*
   - `dist/app.js` *(renomeado para `app.js` na raiz do repo)*
   - **Não** suba `README` interno, scripts Python, `PRIVACIDADE_E_PUBLICACAO.md` nem seu `app.js` original.

> **Importante:** ofuscação dificulta leitura e cópia casual, mas **não é criptografia invencível**. Não coloque senhas reais, tokens do GitHub ou chaves privadas (`service_role`) em nenhum arquivo do site!

#### Opção B — Repositório 100% PRIVADO grátis (usando Cloudflare Pages ou Netlify)
Se você quer que **ninguém veja seus arquivos, histórico ou commits no GitHub**, mas **sem pagar o GitHub Pro**:
1. Suba esta pasta para um **repositório GitHub PRIVADO**.
2. Conecte esse repositório ao **Cloudflare Pages** ou **Netlify** (ambos têm plano gratuito com HTTPS automático e suportam repositórios privados do GitHub).
3. O código-fonte no GitHub fica totalmente fechado só para você; o visitante vê apenas o site publicado (e você ainda pode ofuscar o `app.js` antes do deploy para dificultar inspeção no navegador).

#### Opção C — Repositório 100% PRIVADO no próprio GitHub Pages (GitHub Pro)
- No plano **GitHub Pro**, o GitHub permite ativar **GitHub Pages em repositório privado** (mantendo o código e commits ocultos no GitHub).
- *Obs.:* o link do Pages continua público para quem tiver a URL, e o navegador ainda baixa o JS; para esconder o código-fonte de verdade só mantendo-o no backend.

---

## 3. O que nunca deve ir para o GitHub

Checklist antes de dar `git push` ou arrastar arquivos para o repositório:

- [ ] Nenhum arquivo `.csv`, `.xlsx`, `.xlsm` ou `.pdf` de inventário.
- [ ] Nenhum `github_config.json`, token PAT (`ghp_...` / `github_pat_...`), `users.json` ou `last_*.json`.
- [ ] Nenhuma chave secreta/privada em `app.js` ou `index.html`.
- [ ] Subir apenas `index.html`, `style.css` e `app.js` (versão ofuscada se escolher Opção A).
- [ ] **Proteção anti-inspeção / anti-cópia já ativada:** botão direito, `F12`, `Ctrl+Shift+I/J/C/K`, `Ctrl+U`, `Ctrl+S`, `Ctrl+C/X/A` (fora de campos de busca), seleção de texto, arraste interno e checagem básica de DevTools acoplado já estão bloqueados em `app.js` e `style.css`. **`Ctrl+P` continua liberado** para impressão A4 Paisagem. *(Lembrete técnico: no navegador isso dificulta o uso casual, mas não impede 100% alguém técnico que use ferramentas externas ou desative JavaScript.)*

---

## 4. Como subir os arquivos para o GitHub mantendo o original separado

### Método rápido pelo navegador (sem Git)
1. Copie `index.html`, `style.css` e o `app.js` **ofuscado** para uma pasta temporária de upload (ex.: `publicar/`).
2. No GitHub, abra seu repositório `relatorioleroy` → **Add file → Upload files**.
3. Arraste apenas os **3 arquivos** de `publicar/` e clique em **Commit changes**.
4. Pronto! Seu código limpo continua guardado só no seu PC (ou no repo privado).

### Método com Git (separando `src` privado e `Pages` público)
- Mantenha seu repositório local/privado com os fontes originais e, ao atualizar, gere os arquivos ofuscados em `dist/` e envie somente `dist/` para o repositório público `relatorioleroy` (ex.: via `git subtree` ou uma pasta clonada separada).
