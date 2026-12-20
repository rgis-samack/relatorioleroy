# Relatório Leroy Merlin — Análises RGIS (Edição Client-Side)

Versão web do dashboard **Análises RGIS / Leroy Merlin** que roda **100% no navegador**, no mesmo formato prático do projeto **Sam's Club**: o usuário seleciona ou arrasta os arquivos `.csv` e o site gera todo o dashboard instantaneamente, **sem senha** e **sem enviar dados para o GitHub**.

---

## O que esta versão faz

- **Upload flexível de 1 ou 2 CSVs:**
  - Envie apenas o CSV de **Análise de Itens** (ex.: `LERONENG_0050_20260609.csv`).
  - Envie apenas o CSV de **Análise de Valor** (ex.: `ResumoArea.csv`).
  - Ou envie **os 2 arquivos juntos** (ou um de cada vez) para liberar automaticamente as abas **Análise de Itens** e **Análise de Valor**.
- **Detecção automática:** reconhece o tipo de arquivo pelas colunas (`Valor` → Análise de Valor; `Range` + `Qtd`/`EAN`/`LM`/`Descricao` → Análise de Itens), mesmo que seja solto no card invertido.
- **Mesmo layout do `leroneng`:** hero bordô executivo, 3 KPIs dinâmicos, filtro pelos 15 setores da Leroy Merlin, gráfico **Top 6 Setores**, tabela ordenável com busca instantânea, paginação (10/25/50/100/250) e **impressão profissional A4 Paisagem (`Ctrl+P`)**.
- **Sem senha:** abre diretamente na tela de envio de CSV.
- **Zero dependências externas / zero CDN:** funciona até offline depois de carregado.
- **Privacidade dos dados:** nenhum byte dos CSVs sai do dispositivo do usuário. Nada vai para o GitHub, servidor ou `localStorage` — ao fechar a aba, os dados somem.

---

## Arquivos para publicar no GitHub Pages

Suba **apenas** estes 3 arquivos para o repositório `relatorioleroy`:

- `index.html`
- `style.css`
- `app.js` *(recomendado subir a versão ofuscada — veja [PRIVACIDADE_E_PUBLICACAO.md](PRIVACIDADE_E_PUBLICACAO.md))*

> Não suba arquivos `.csv`, `.xlsx`, `last_data.json` ou documentação interna para o repositório público.

---

## Como ativar no GitHub Pages

1. Crie um repositório no GitHub chamado **`relatorioleroy`** (ex.: `https://github.com/rgis-samack/relatorioleroy`).
2. Envie `index.html`, `style.css` e `app.js` para a branch `main`.
3. Acesse **Settings → Pages**.
4. Em **Build and deployment**, selecione **Deploy from a branch**, escolha **`main`** e pasta **`/ (root)`**, e clique em **Save**.
5. Em 1–2 minutos o site estará disponível em:
   `https://rgis-samack.github.io/relatorioleroy/`

---

## Uso no dia a dia

- **Abrir com 1 arquivo:** arraste ou clique para escolher o CSV — o dashboard abre direto com o botão **+ Adicionar Valor** (ou **+ Adicionar Itens**) no topo para complementar depois se quiser.
- **Abrir com 2 arquivos:** clique em **Selecionar 1 ou 2 CSVs** (ou arraste os dois juntos) — o dashboard já abre com as duas abas prontas.
- **Trocar ou remover arquivos:** clique em **Arquivos** no canto superior direito ou simplesmente arraste um novo CSV por cima do dashboard aberto.
- **Imprimir:** clique em **🖨 Imprimir** (ou `Ctrl+P`) — o layout já sai configurado em **A4 Paisagem** com o cabeçalho e os filtros aplicados.
