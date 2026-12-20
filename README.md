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
   `https://rgis-samack.github.io/relatorioleroy/`


