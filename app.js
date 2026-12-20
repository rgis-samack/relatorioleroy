/*
 * Análises RGIS · Leroy Merlin (Edição Client-Side)
 * Processamento 100% local no navegador — nenhum dado CSV sai do dispositivo.
 */
(function () {
    'use strict';

    // --- CONSTANTES DO DASHBOARD (PARIDADE TOTAL COM LERONENG) ---
    const SECTORS = [
        { code: '01', name: 'Materiais Básicos', short: 'Mat. Básicos' },
        { code: '02', name: 'Madeiras', short: 'Madeiras' },
        { code: '03', name: 'Elétrica', short: 'Elétrica' },
        { code: '04', name: 'Ferramentas', short: 'Ferramentas' },
        { code: '05', name: 'Pisos Laminados', short: 'Pisos' },
        { code: '06', name: 'Cerâmicas', short: 'Cerâmicas' },
        { code: '07', name: 'Sanitários', short: 'Sanitários' },
        { code: '08', name: 'Encanamentos', short: 'Encanamentos' },
        { code: '09', name: 'Jardim', short: 'Jardim' },
        { code: '10', name: 'Ferragens', short: 'Ferragens' },
        { code: '11', name: 'Pintura', short: 'Pintura' },
        { code: '12', name: 'Decoração e Tapetes', short: 'Decoração' },
        { code: '13', name: 'Iluminação', short: 'Iluminação' },
        { code: '14', name: 'Organização', short: 'Organização' },
        { code: '15', name: 'Cozinhas Planejadas', short: 'Cozinhas' }
    ];

    const COLUMNS = {
        itens: [
            { key: 'Area', label: 'Área', type: 'str', cls: 'col-area' },
            { key: 'Range', label: 'Range (Setor/Categoria)', type: 'str', cls: 'col-range' },
            { key: 'Deposito', label: 'Depósito', type: 'str', cls: 'col-dep' },
            { key: 'EAN', label: 'EAN', type: 'str', cls: 'col-code' },
            { key: 'LM', label: 'LM', type: 'str', cls: 'col-code' },
            { key: 'Descricao', label: 'Descrição', type: 'str', cls: 'col-desc' },
            { key: 'Qtd', label: 'Qtd', type: 'num', cls: 'col-num' }
        ],
        valor: [
            { key: 'Area', label: 'Área', type: 'str', cls: 'col-area' },
            { key: 'Setor', label: 'Setor', type: 'str', cls: 'col-setor' },
            { key: 'Range', label: 'Range Original', type: 'str', cls: 'col-range' },
            { key: 'Quantidade', label: 'Quantidade', type: 'num', cls: 'col-num' },
            { key: 'Valor', label: 'Valor (R$)', type: 'num', cls: 'col-num' }
        ]
    };

    const KW_MAP = [
        ['01', ['MATERIA', 'BASICO']],
        ['02', ['MADEIRA']],
        ['03', ['ELETRIC']],
        ['04', ['FERRAMENT']],
        ['05', ['PISO', 'LAMINAD']],
        ['06', ['CERAMIC']],
        ['07', ['SANITARI']],
        ['08', ['ENCANAMENT']],
        ['09', ['JARDIM', 'JARDINAG']],
        ['10', ['FERRAG']],
        ['11', ['PINTUR']],
        ['12', ['DECORA', 'TAPET']],
        ['13', ['ILUMINA']],
        ['14', ['ORGANIZA']],
        ['15', ['COZINHA']]
    ];

    const SEARCH_PLACEHOLDER = {
        itens: 'Pesquisar área, EAN, LM ou descrição...',
        valor: 'Pesquisar área, setor ou range...'
    };

    // --- ESTADO EM MEMÓRIA (NADA É GRAVADO EM SERVIDOR OU LOCALSTORAGE) ---
    let itemsData = [];
    let valorData = [];
    const loadedFiles = {
        itens: null, // { name, size, count, loadedAt, meta }
        valor: null
    };

    const state = {
        tab: 'itens',
        selectedSectors: new Set(),
        search: '',
        pageSize: 50,
        page: 1,
        sort: {
            itens: { key: 'Qtd', dir: 'desc' },
            valor: { key: 'Valor', dir: 'desc' }
        }
    };

    let searchTimer = null;
    let toastTimer = null;
    let dragDepth = 0;

    // --- ELEMENTOS DOM ---
    const elUploadView = document.getElementById('upload-view');
    const elAppContent = document.getElementById('app-content');
    const elDragOverlay = document.getElementById('drag-overlay');
    const elLoadingOverlay = document.getElementById('loading-overlay');
    const elLoadingTitle = document.getElementById('loading-title');
    const elUploadError = document.getElementById('upload-error');
    const elModalError = document.getElementById('modal-error');
    const elFilesModal = document.getElementById('files-modal');
    const elModalFilesList = document.getElementById('modal-files-list');
    const elToast = document.getElementById('toast');

    const inputMulti = document.getElementById('csv-input-multi');
    const inputItens = document.getElementById('csv-input-itens');
    const inputValor = document.getElementById('csv-input-valor');

    // --- UTILITÁRIOS ---
    function norm(str) {
        return String(str == null ? '' : str)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
    }

    function normHeader(str) {
        return norm(String(str == null ? '' : str).replace(/^\ufeff/, '')).replace(/\s+/g, '');
    }

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function fmtInt(n) {
        return Math.round(n || 0).toLocaleString('pt-BR');
    }

    function fmtNum(n, maxDec) {
        return (Number(n) || 0).toLocaleString('pt-BR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: maxDec == null ? 3 : maxDec
        });
    }

    function fmtBRL(n) {
        return 'R$ ' + (Number(n) || 0).toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function fmtCompact(n, isCurrency) {
        const val = Number(n) || 0;
        const abs = Math.abs(val);
        const prefix = isCurrency ? 'R$ ' : '';
        if (abs >= 1e6) {
            return prefix + (val / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'M';
        }
        if (abs >= 1e3) {
            const dec = abs >= 100e3 ? 0 : 1;
            return prefix + (val / 1e3).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: dec }) + 'K';
        }
        return isCurrency ? fmtBRL(val) : fmtNum(val, 0);
    }

    function fmtBytes(bytes) {
        if (!bytes) return '0 B';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1).replace('.', ',') + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2).replace('.', ',') + ' MB';
    }

    function fmtNowBR() {
        const d = new Date();
        const pad = (x) => String(x).padStart(2, '0');
        return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function detectSectorCode(rangeStr, setorStr) {
        const s = (String(rangeStr || '') + ' ' + String(setorStr || '')).toUpperCase();
        const m = s.match(/(?:^|[\s\-])(0[1-9]|1[0-5])\s*[\-]/);
        if (m) return m[1];
        for (let i = 0; i < KW_MAP.length; i++) {
            const code = KW_MAP[i][0];
            const words = KW_MAP[i][1];
            for (let j = 0; j < words.length; j++) {
                if (s.indexOf(words[j]) !== -1) return code;
            }
        }
        return '00';
    }

    function normalizeJardim(rangeVal) {
        return String(rangeVal || '')
            .replace(/JARDINS/g, 'JARDIM')
            .replace(/Jardins/g, 'Jardim')
            .replace(/jardins/g, 'jardim');
    }

    function extractMetaFromFilename(filename) {
        const m = String(filename || '').match(/LERONENG[_-]?(\d+)[_-](\d{4})(\d{2})(\d{2})/i);
        if (!m) return { storeNumber: '', reportDate: '' };
        return {
            storeNumber: String(parseInt(m[1], 10)),
            reportDate: `${m[4]}/${m[3]}/${m[2]}`
        };
    }

    function getCombinedMeta() {
        const candidates = [loadedFiles.itens, loadedFiles.valor].filter(Boolean);
        let storeNumber = '';
        let reportDate = '';
        let loadedAt = '';
        for (const info of candidates) {
            if (info.meta && info.meta.storeNumber && !storeNumber) storeNumber = info.meta.storeNumber;
            if (info.meta && info.meta.reportDate && !reportDate) reportDate = info.meta.reportDate;
            if (info.loadedAt) loadedAt = info.loadedAt;
        }
        return { storeNumber, reportDate, loadedAt };
    }

    // --- PARSER NUMÉRICO BR/EN (PARIDADE EXATA COM processamento.py) ---
    function parseBrNumber(valStr, dotIsDecimal) {
        let s = String(valStr == null ? '' : valStr).trim();
        s = s.replace(/R\$/g, '').replace(/\s+/g, '');
        if (!s) return 0;

        if (s.includes('.') && s.includes(',')) {
            if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
                s = s.replace(/\./g, '').replace(',', '.');
            } else {
                s = s.replace(/,/g, '');
            }
        } else if (s.includes(',')) {
            s = s.replace(',', '.');
        } else if (s.includes('.')) {
            let sign = '';
            let check = s;
            if (check.startsWith('-')) {
                sign = '-';
                check = check.slice(1);
            }
            const parts = check.split('.');
            const lastPart = parts[parts.length - 1];
            if (!dotIsDecimal && parts.length > 1 && lastPart.length === 3 && /^\d+$/.test(lastPart)) {
                // Se tiver 4+ dígitos antes do único ponto (ex.: 2160.000), nunca é milhar BR
                if (!(parts.length === 2 && parts[0].length >= 4)) {
                    const joined = check.replace(/\./g, '');
                    s = joined ? sign + joined : '0';
                }
            }
        }

        const n = Number(s);
        return Number.isFinite(n) ? n : 0;
    }

    function columnUsesDotDecimal(rows, colIdx) {
        if (colIdx < 0) return false;
        for (let i = 0; i < rows.length; i++) {
            const raw = String(rows[i][colIdx] == null ? '' : rows[i][colIdx])
                .replace(/R\$/g, '')
                .replace(/\s+/g, '');
            if (!raw || raw.includes(',') || !raw.includes('.')) continue;
            const check = raw.startsWith('-') ? raw.slice(1) : raw;
            const parts = check.split('.');
            if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
                if (parts[1].length !== 3 || parts[0].length >= 4) {
                    return true;
                }
            }
        }
        return false;
    }

    // --- DECODIFICAÇÃO E PARSING DO CSV (LIDA COM ASPAS DE POLEGADAS COMO 1/2" E 23"a60") ---
    function decodeCsvBuffer(arrayBuffer) {
        const bytes = new Uint8Array(arrayBuffer);
        try {
            const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
            return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
        } catch (err) {
            const fallback = new TextDecoder('windows-1252').decode(bytes);
            return fallback.charCodeAt(0) === 0xFEFF ? fallback.slice(1) : fallback;
        }
    }

    function detectDelimiter(headerLine) {
        const countChar = (ch) => {
            let count = 0;
            for (let i = 0; i < headerLine.length; i++) {
                if (headerLine[i] === ch) count++;
            }
            return count;
        };
        const sc = countChar(';');
        const tb = countChar('\t');
        const cm = countChar(',');
        if (sc >= tb && sc >= cm && sc > 0) return ';';
        if (tb >= cm && tb > 0) return '\t';
        if (cm > 0) return ',';
        return ';';
    }

    // Divide uma linha respeitando campos verdadeiramente entre aspas ("a;b")
    // sem quebrar em aspas soltas de polegadas no meio da descrição (ex.: FURADEIRA 3/8" 220V).
    function splitCsvLine(line, delim, expectedCount) {
        if (!line.includes('"')) {
            return line.split(delim);
        }

        const out = [];
        let i = 0;
        const len = line.length;

        while (i <= len) {
            if (line[i] === '"') {
                let j = i + 1;
                let value = '';
                let closed = false;
                while (j < len) {
                    const ch = line[j];
                    if (ch === '"') {
                        if (j + 1 < len && line[j + 1] === '"') {
                            value += '"';
                            j += 2;
                            continue;
                        }
                        if (j + 1 === len || line[j + 1] === delim) {
                            closed = true;
                            j++;
                            break;
                        }
                    }
                    value += ch;
                    j++;
                }
                if (closed) {
                    out.push(value);
                    i = j + 1;
                    if (j === len) break;
                    continue;
                }
            }

            const next = line.indexOf(delim, i);
            if (next === -1) {
                out.push(line.slice(i));
                break;
            }
            out.push(line.slice(i, next));
            i = next + 1;
        }

        if (expectedCount && out.length !== expectedCount) {
            const naive = line.split(delim);
            if (naive.length === expectedCount) return naive;
        }
        return out;
    }

    function findCol(headersNorm, candidates) {
        for (const cand of candidates) {
            const idx = headersNorm.indexOf(cand);
            if (idx !== -1) return idx;
        }
        return -1;
    }

    function parseLeroyCsvText(text, filename) {
        const rawLines = text.split(/\r\n|\n|\r/);
        let headerLineIdx = -1;
        for (let i = 0; i < rawLines.length; i++) {
            if (rawLines[i].trim() !== '') {
                headerLineIdx = i;
                break;
            }
        }
        if (headerLineIdx === -1) {
            throw new Error(`O arquivo "${filename}" está vazio.`);
        }

        const headerLine = rawLines[headerLineIdx];
        const delim = detectDelimiter(headerLine);
        const headersRaw = splitCsvLine(headerLine, delim, 0).map((h) => String(h || '').trim().replace(/^\ufeff/, ''));
        const headersNorm = headersRaw.map(normHeader);

        const idxRange = findCol(headersNorm, ['range']);
        const idxValor = findCol(headersNorm, ['valor']);
        const idxArea = findCol(headersNorm, ['area']);
        const idxQtdVal = findCol(headersNorm, ['quantidade', 'qtd']);
        const idxDeposito = findCol(headersNorm, ['deposito']);
        const idxEAN = findCol(headersNorm, ['ean', 'coddebarras', 'codigodebarras']);
        const idxLM = findCol(headersNorm, ['lm', 'codlm', 'codinterno']);
        const idxDesc = findCol(headersNorm, ['descricao']);

        if (idxRange === -1) {
            const preview = headersRaw.filter(Boolean).slice(0, 6).join(', ') || '(sem cabeçalho)';
            throw new Error(
                `O arquivo "${filename}" não parece ser um relatório de Itens ou de Valor da Leroy Merlin (coluna "Range" não encontrada). Colunas detectadas: ${preview}.`
            );
        }

        const isValor = idxValor !== -1;
        const rows = [];
        const expectedCols = headersRaw.length;
        for (let i = headerLineIdx + 1; i < rawLines.length; i++) {
            const line = rawLines[i];
            if (!line || !line.trim()) continue;
            const cols = splitCsvLine(line, delim, expectedCols);
            rows.push(cols);
        }

        if (rows.length === 0) {
            throw new Error(`O arquivo "${filename}" não contém linhas de dados.`);
        }

        const records = new Array(rows.length);

        if (isValor) {
            const qtdDotDec = columnUsesDotDecimal(rows, idxQtdVal);
            const valDotDec = columnUsesDotDecimal(rows, idxValor);

            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                const area = idxArea !== -1 ? String(r[idxArea] || '').trim() : '';
                const rangeRaw = String(r[idxRange] || '').trim();
                const rangeVal = normalizeJardim(rangeRaw);
                const parts = rangeVal.split('-').map((p) => p.trim());
                const setor = parts.length > 1 ? parts[parts.length - 1] : 'Outros';
                const qtd = idxQtdVal !== -1 ? parseBrNumber(r[idxQtdVal], qtdDotDec) : 0;
                const val = parseBrNumber(r[idxValor], valDotDec);

                records[i] = {
                    Area: area,
                    Setor: setor,
                    Range: rangeVal,
                    Quantidade: qtd,
                    Valor: val,
                    _sec: detectSectorCode(rangeVal, setor),
                    _hay: norm([area, setor, rangeVal].join(' '))
                };
            }

            records.sort((a, b) => b.Valor - a.Valor);
        } else {
            const qtdDotDec = columnUsesDotDecimal(rows, idxQtdVal);

            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                const area = idxArea !== -1 ? String(r[idxArea] || '').trim() : '';
                const rangeVal = normalizeJardim(String(r[idxRange] || '').trim());
                const deposito = idxDeposito !== -1 ? String(r[idxDeposito] || '').trim() : '';
                const ean = idxEAN !== -1 ? String(r[idxEAN] || '').trim() : '';
                const lm = idxLM !== -1 ? String(r[idxLM] || '').trim() : '';
                const descricao = idxDesc !== -1 ? String(r[idxDesc] || '').trim() : '';
                const qtd = idxQtdVal !== -1 ? parseBrNumber(r[idxQtdVal], qtdDotDec) : 0;

                records[i] = {
                    Area: area,
                    Range: rangeVal,
                    Deposito: deposito,
                    EAN: ean,
                    LM: lm,
                    Descricao: descricao,
                    Qtd: qtd,
                    _sec: detectSectorCode(rangeVal, ''),
                    _hay: norm([area, rangeVal, deposito, ean, lm, descricao].join(' '))
                };
            }
        }

        return {
            type: isValor ? 'valor' : 'itens',
            records,
            meta: extractMetaFromFilename(filename)
        };
    }

    function readFileBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error(`Falha ao ler o arquivo "${file.name}".`));
            reader.readAsArrayBuffer(file);
        });
    }

    function nextFrame() {
        return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 16)));
    }

    // --- FEEDBACK VISUAL ---
    function showError(msg) {
        if (!elFilesModal.hidden) {
            elModalError.textContent = msg;
            elModalError.hidden = false;
        } else if (elAppContent.style.display !== 'none') {
            showToast(msg, true);
        } else {
            elUploadError.textContent = msg;
            elUploadError.hidden = false;
        }
    }

    function clearErrors() {
        elUploadError.hidden = true;
        elUploadError.textContent = '';
        elModalError.hidden = true;
        elModalError.textContent = '';
    }

    function showToast(msg, isError) {
        clearTimeout(toastTimer);
        elToast.textContent = msg;
        elToast.classList.toggle('is-error', Boolean(isError));
        elToast.classList.add('show');
        toastTimer = setTimeout(() => {
            elToast.classList.remove('show');
        }, isError ? 5200 : 3400);
    }

    function showLoading(title) {
        elLoadingTitle.textContent = title || 'Processando arquivo CSV...';
        elLoadingOverlay.hidden = false;
    }

    function hideLoading() {
        elLoadingOverlay.hidden = true;
    }

    // --- INGESTÃO DE 1 OU 2 ARQUIVOS ---
    async function handleFiles(fileList) {
        const files = Array.from(fileList || []).filter((f) => f && f.name);
        if (!files.length) return;

        clearErrors();

        const validFiles = files.slice(0, 2);
        const ignoredExtra = files.length > 2;
        const alreadyInDashboard = elAppContent.style.display !== 'none';

        const summaries = [];
        const errors = [];
        let lastLoadedType = null;

        try {
            for (let i = 0; i < validFiles.length; i++) {
                const file = validFiles[i];
                showLoading(`Processando ${file.name} (${i + 1}/${validFiles.length})...`);
                await nextFrame();

                try {
                    if (/\.(xlsx|xlsm|xls|pdf|zip|7z|rar|png|jpe?g)$/i.test(file.name)) {
                        throw new Error(`O arquivo "${file.name}" não está em formato CSV. Selecione um arquivo .csv.`);
                    }
                    const buffer = await readFileBuffer(file);
                    const headBytes = new Uint8Array(buffer.slice(0, 2048));
                    if (headBytes.includes(0)) {
                        throw new Error(`O arquivo "${file.name}" parece ser binário e não um CSV de texto válido.`);
                    }
                    const text = decodeCsvBuffer(buffer);
                    const parsed = parseLeroyCsvText(text, file.name);
                    const isReplace = Boolean(loadedFiles[parsed.type]);

                    if (parsed.type === 'itens') {
                        itemsData = parsed.records;
                    } else {
                        valorData = parsed.records;
                    }

                    loadedFiles[parsed.type] = {
                        name: file.name,
                        size: file.size,
                        count: parsed.records.length,
                        loadedAt: fmtNowBR(),
                        meta: parsed.meta
                    };

                    lastLoadedType = parsed.type;
                    const label = parsed.type === 'itens' ? 'LERONENG' : 'ResumoArea';
                    const verb = isReplace ? 'substituído' : 'carregado';
                    summaries.push(`${label} ${verb} (${fmtInt(parsed.records.length)} registros)`);
                } catch (err) {
                    errors.push(err && err.message ? err.message : `Erro ao processar "${file.name}".`);
                }
            }
        } finally {
            hideLoading();
            inputMulti.value = '';
            inputItens.value = '';
            inputValor.value = '';
        }

        if (ignoredExtra) {
            summaries.push('apenas os 2 primeiros arquivos foram processados');
        }

        const hasItens = itemsData.length > 0;
        const hasValor = valorData.length > 0;

        if (!hasItens && !hasValor) {
            showError(errors.join(' '));
            return;
        }

        // Atualiza aba ativa de forma intuitiva
        if (!alreadyInDashboard) {
            state.tab = hasItens ? 'itens' : 'valor';
            state.selectedSectors.clear();
            state.search = '';
            document.getElementById('search-input').value = '';
        } else if (lastLoadedType) {
            if (state.tab === 'itens' && !hasItens) state.tab = 'valor';
            else if (state.tab === 'valor' && !hasValor) state.tab = 'itens';
            else if (validFiles.length === 1 && !elFilesModal.hidden) state.tab = lastLoadedType;
            else if (validFiles.length === 1 && summaries.some((s) => s.includes('carregado'))) state.tab = lastLoadedType;
        }

        state.page = 1;
        elUploadView.style.display = 'none';
        elAppContent.style.display = 'block';
        renderHeaderControls();
        render();

        if (!elFilesModal.hidden) {
            renderFilesModal();
            if (errors.length) showError(errors.join(' '));
            else if (hasItens && hasValor && summaries.length) closeFilesModal();
        }

        if (errors.length && elFilesModal.hidden) {
            showToast(errors.join(' '), true);
        } else if (summaries.length) {
            showToast(summaries.join(' · '), false);
        }
    }

    function removeDataset(type) {
        if (type === 'itens') {
            itemsData = [];
            loadedFiles.itens = null;
        } else {
            valorData = [];
            loadedFiles.valor = null;
        }

        const hasItens = itemsData.length > 0;
        const hasValor = valorData.length > 0;

        if (!hasItens && !hasValor) {
            resetToUploadView();
            return;
        }

        state.tab = hasItens ? 'itens' : 'valor';
        state.page = 1;
        renderHeaderControls();
        render();
        renderFilesModal();
        showToast(type === 'itens' ? 'LERONENG removido.' : 'ResumoArea removido.', false);
    }

    function resetToUploadView() {
        itemsData = [];
        valorData = [];
        loadedFiles.itens = null;
        loadedFiles.valor = null;
        state.selectedSectors.clear();
        state.search = '';
        state.page = 1;
        document.getElementById('search-input').value = '';
        closeFilesModal();
        clearErrors();
        elAppContent.style.display = 'none';
        elUploadView.style.display = '';
        document.title = 'Análises RGIS · Leroy Merlin';
    }

    // --- HEADER & MODAL ---
    function renderHeaderControls() {
        const hasItens = itemsData.length > 0;
        const hasValor = valorData.length > 0;
        const loadedCount = (hasItens ? 1 : 0) + (hasValor ? 1 : 0);
        const meta = getCombinedMeta();

        document.title = meta.storeNumber
            ? `Análises RGIS · Leroy Merlin ${meta.storeNumber}`
            : 'Análises RGIS · Leroy Merlin';

        document.getElementById('hero-eyebrow').textContent =
            'Samack RGIS Aracaju-SE · D 697' + (meta.storeNumber ? ` · Leroy Merlin ${meta.storeNumber}` : '');

        const subParts = [];
        if (meta.reportDate) subParts.push(`Inventário ${meta.reportDate}`);
        if (meta.loadedAt) subParts.push(`Carregado em ${meta.loadedAt}`);
        subParts.push('Processamento local');
        document.getElementById('hero-sub').textContent = subParts.join(' · ');

        document.getElementById('nav-tabs').style.display = (hasItens && hasValor) ? 'inline-flex' : 'none';
        document.getElementById('files-count-badge').textContent = String(loadedCount);

        const btnAddMissing = document.getElementById('btn-add-missing');
        if (loadedCount === 1) {
            const missingType = hasItens ? 'valor' : 'itens';
            btnAddMissing.hidden = false;
            btnAddMissing.classList.add('is-highlight');
            btnAddMissing.textContent = missingType === 'valor' ? '+ Adicionar ResumoArea' : '+ Adicionar LERONENG';
            btnAddMissing.onclick = () => (missingType === 'valor' ? inputValor : inputItens).click();
        } else {
            btnAddMissing.hidden = true;
            btnAddMissing.onclick = null;
        }
    }

    function openFilesModal() {
        clearErrors();
        renderFilesModal();
        elFilesModal.hidden = false;
    }

    function closeFilesModal() {
        elFilesModal.hidden = true;
        clearErrors();
    }

    function renderFilesModal() {
        const makeRow = (type, title, hint) => {
            const info = loadedFiles[type];
            const isLoaded = Boolean(info);
            return `
                <div class="file-row ${isLoaded ? 'loaded' : ''}">
                    <div class="file-row-info">
                        <div class="file-row-label">${esc(title)} · ${isLoaded ? 'Carregado' : 'Não carregado'}</div>
                        <div class="file-row-name">${isLoaded ? esc(info.name) : 'Nenhum arquivo selecionado'}</div>
                        <div class="file-row-meta">${isLoaded ? `${fmtInt(info.count)} registros · ${fmtBytes(info.size)} · ${esc(info.loadedAt)}` : esc(hint)}</div>
                    </div>
                    <div class="file-row-actions">
                        <button type="button" class="btn-mini" data-action="pick" data-type="${type}">${isLoaded ? 'Substituir' : 'Adicionar'}</button>
                        ${isLoaded ? `<button type="button" class="btn-mini danger" data-action="remove" data-type="${type}">Remover</button>` : ''}
                    </div>
                </div>`;
        };

        elModalFilesList.innerHTML =
            makeRow('itens', 'LERONENG', 'Ex.: LERONENG_0050_20260609.csv') +
            makeRow('valor', 'ResumoArea', 'Ex.: ResumoArea.csv');

        elModalFilesList.querySelectorAll('button[data-action="pick"]').forEach((btn) => {
            btn.onclick = () => {
                (btn.dataset.type === 'itens' ? inputItens : inputValor).click();
            };
        });
        elModalFilesList.querySelectorAll('button[data-action="remove"]').forEach((btn) => {
            btn.onclick = () => removeDataset(btn.dataset.type);
        });
    }

    // --- ENGINE DO DASHBOARD (PARIDADE TOTAL COM LERONENG) ---
    function switchTab(tab) {
        if (tab === 'itens' && !itemsData.length) return;
        if (tab === 'valor' && !valorData.length) return;
        state.tab = tab;
        state.page = 1;
        render();
    }

    function toggleSector(code) {
        if (state.selectedSectors.has(code)) state.selectedSectors.delete(code);
        else state.selectedSectors.add(code);
        state.page = 1;
        render();
    }

    function clearSectors() {
        state.selectedSectors.clear();
        state.page = 1;
        render();
    }

    function toggleSort(key) {
        const cur = state.sort[state.tab];
        if (cur.key === key) cur.dir = cur.dir === 'desc' ? 'asc' : 'desc';
        else {
            cur.key = key;
            const col = COLUMNS[state.tab].find((c) => c.key === key);
            cur.dir = col && col.type === 'num' ? 'desc' : 'asc';
        }
        state.page = 1;
        render();
    }

    function paginationHtml(page, totalPages) {
        const pages = [];
        const push = (p) => { if (!pages.includes(p) && p >= 1 && p <= totalPages) pages.push(p); };
        push(1);
        for (let i = page - 1; i <= page + 1; i++) push(i);
        push(totalPages);
        pages.sort((a, b) => a - b);
        let html = `<button class="pg-btn" type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>‹ Anterior</button>`;
        let prev = 0;
        for (let i = 0; i < pages.length; i++) {
            const p = pages[i];
            if (prev && p - prev > 1) html += '<span class="pg-gap">…</span>';
            html += `<button class="pg-btn ${p === page ? 'active' : ''}" type="button" data-page="${p}">${p}</button>`;
            prev = p;
        }
        html += `<button class="pg-btn" type="button" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Próximo ›</button>`;
        return html;
    }

    function render() {
        const tab = state.tab;
        elAppContent.setAttribute('data-tab', tab);
        document.getElementById('print-tab-badge').textContent =
            tab === 'itens' ? 'LERONENG' : 'ResumoArea';
        document.getElementById('btn-tab-itens').classList.toggle('active', tab === 'itens');
        document.getElementById('btn-tab-valor').classList.toggle('active', tab === 'valor');
        document.getElementById('search-input').placeholder = SEARCH_PLACEHOLDER[tab];
        document.getElementById('btn-clear').disabled = state.selectedSectors.size === 0;
        document.getElementById('sel-txt').textContent = state.selectedSectors.size
            ? `(${state.selectedSectors.size} selecionado${state.selectedSectors.size > 1 ? 's' : ''})`
            : '(todos ativos)';
        document.getElementById('chart-title').textContent =
            tab === 'itens' ? 'Top 6 Setores por Quantidade' : 'Top 6 Setores por Valor (R$)';

        const allRows = tab === 'itens' ? itemsData : valorData;
        const q = norm(state.search.trim());
        const hasSec = state.selectedSectors.size > 0;
        const filtered = [];
        for (let i = 0; i < allRows.length; i++) {
            const r = allRows[i];
            if (hasSec && !state.selectedSectors.has(r._sec)) continue;
            if (q && r._hay.indexOf(q) === -1) continue;
            filtered.push(r);
        }

        const sortInfo = state.sort[tab];
        const cols = COLUMNS[tab];
        const colDef = cols.find((c) => c.key === sortInfo.key) || cols[0];
        const mult = sortInfo.dir === 'asc' ? 1 : -1;
        const isNum = colDef.type === 'num';
        const sortKey = colDef.key;
        const collator = !isNum && typeof Intl !== 'undefined'
            ? new Intl.Collator('pt-BR', { numeric: true })
            : null;

        filtered.sort((a, b) => {
            if (isNum) return ((Number(a[sortKey]) || 0) - (Number(b[sortKey]) || 0)) * mult;
            const sa = String(a[sortKey] || '');
            const sb = String(b[sortKey] || '');
            return (collator ? collator.compare(sa, sb) : (sa < sb ? -1 : sa > sb ? 1 : 0)) * mult;
        });

        let sumQtd = 0;
        let maxQtd = 0;
        let sumValor = 0;
        const secAgg = {};
        for (let i = 0; i < SECTORS.length; i++) {
            const s = SECTORS[i];
            secAgg[s.code] = { code: s.code, name: s.short, full: s.name, val: 0 };
        }
        for (let i = 0; i < filtered.length; i++) {
            const r = filtered[i];
            if (tab === 'itens') {
                const v = Number(r.Qtd) || 0;
                sumQtd += v;
                if (v > maxQtd) maxQtd = v;
                if (secAgg[r._sec]) secAgg[r._sec].val += v;
            } else {
                const qt = Number(r.Quantidade) || 0;
                const vl = Number(r.Valor) || 0;
                sumQtd += qt;
                sumValor += vl;
                if (secAgg[r._sec]) secAgg[r._sec].val += vl;
            }
        }

        const topSectors = Object.values(secAgg)
            .filter((s) => s.val > 0)
            .sort((a, b) => b.val - a.val)
            .slice(0, 6);

        const totalAll = allRows.length;
        const isFiltered = filtered.length < totalAll;
        document.getElementById('kpis').innerHTML = tab === 'itens'
            ? `
                <div class="kpi"><div><div class="kpi-label">Total de Itens Listados</div><div class="kpi-value">${fmtInt(filtered.length)}</div><div class="kpi-note">${isFiltered ? `de ${fmtInt(totalAll)} na base` : 'Base completa carregada'}</div></div><div class="kpi-icon">#</div></div>
                <div class="kpi"><div><div class="kpi-label">Soma Total das Quantidades</div><div class="kpi-value">${fmtNum(sumQtd, 2)}</div><div class="kpi-note">Consolidado dos setores ativos</div></div><div class="kpi-icon">Σ</div></div>
                <div class="kpi"><div><div class="kpi-label">Maior Quantidade Individual</div><div class="kpi-value">${fmtNum(maxQtd, 2)}</div><div class="kpi-note">Maior lançamento filtrado</div></div><div class="kpi-icon">▲</div></div>`
            : `
                <div class="kpi"><div><div class="kpi-label">Total de Áreas</div><div class="kpi-value">${fmtInt(filtered.length)}</div><div class="kpi-note">${isFiltered ? `de ${fmtInt(totalAll)} na base` : 'Base completa carregada'}</div></div><div class="kpi-icon">#</div></div>
                <div class="kpi"><div><div class="kpi-label">Soma Total das Quantidades</div><div class="kpi-value">${fmtNum(sumQtd, 2)}</div><div class="kpi-note">Unidades somadas por área</div></div><div class="kpi-icon">Σ</div></div>
                <div class="kpi"><div><div class="kpi-label">Soma Total dos Valores</div><div class="kpi-value">${fmtBRL(sumValor)}</div><div class="kpi-note">Valor financeiro consolidado</div></div><div class="kpi-icon">R$</div></div>`;

        document.getElementById('sector-chips').innerHTML = SECTORS
            .map((sec) => `<button type="button" class="chip ${state.selectedSectors.has(sec.code) ? 'active' : ''}" data-code="${sec.code}">${esc(sec.name)}</button>`)
            .join('');
        document.querySelectorAll('#sector-chips .chip').forEach((b) => {
            b.onclick = () => toggleSector(b.dataset.code);
        });

        const qRaw = state.search.trim();
        const selLabel = state.selectedSectors.size
            ? `${state.selectedSectors.size} setor(es) selecionado(s)`
            : 'Todos os 15 setores + não classificados';
        const sortCol = COLUMNS[tab].find((c) => c.key === state.sort[tab].key);
        const sortLabel = sortCol ? `${sortCol.label} (${state.sort[tab].dir === 'asc' ? '↑' : '↓'})` : '';
        document.getElementById('print-filter-meta').innerHTML =
            `<strong>Setores:</strong> ${esc(selLabel)}` +
            (qRaw ? `<br><strong>Busca:</strong> "${esc(qRaw)}"` : '') +
            (sortLabel ? `<br><strong>Ordenação:</strong> ${esc(sortLabel)}` : '') +
            `<br><strong>Página:</strong> ${fmtInt(state.page)} (exibindo ${state.pageSize} linhas/pág.)`;

        const maxBar = topSectors.length ? topSectors[0].val : 1;
        document.getElementById('chart-body').innerHTML = topSectors.length
            ? topSectors.map((t) => {
                const w = Math.max(4, (t.val / maxBar) * 100).toFixed(1);
                const isValor = tab !== 'itens';
                const valTxt = fmtCompact(t.val, isValor);
                const exactTxt = isValor ? fmtBRL(t.val) : fmtNum(t.val, 2);
                return `<div class="bar-row" title="${esc(t.full)}: ${exactTxt}">
                    <div class="bar-lbl">${esc(t.name)}</div>
                    <div class="bar-track"><div class="bar-fill" style="width:${w}%"></div></div>
                    <div class="bar-val">${valTxt}</div>
                </div>`;
            }).join('')
            : '<div style="font-size:12px;color:var(--faint);padding:8px 0">Sem dados para os filtros atuais.</div>';

        document.getElementById('colgroup').innerHTML = tab === 'itens'
            ? '<col class="c-area"><col class="c-range"><col class="c-dep"><col class="c-ean"><col class="c-lm"><col class="c-desc"><col class="c-qtd">'
            : '<col class="c-area"><col class="c-setor"><col class="c-range"><col class="c-qtd"><col class="c-valor">';

        document.getElementById('thead').innerHTML = '<tr>' + cols.map((c) => {
            const sorted = sortInfo.key === c.key;
            const arrow = sorted ? (sortInfo.dir === 'asc' ? '▲' : '▼') : '⇅';
            return `<th class="${c.cls} ${sorted ? 'sorted' : ''}" data-key="${c.key}">${esc(c.label)}<span class="sort-ind">${arrow}</span></th>`;
        }).join('') + '</tr>';
        document.querySelectorAll('#thead th').forEach((th) => {
            th.onclick = () => toggleSort(th.dataset.key);
        });

        const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
        if (state.page > totalPages) state.page = totalPages;
        if (state.page < 1) state.page = 1;
        const startIdx = (state.page - 1) * state.pageSize;
        const endIdx = Math.min(filtered.length, startIdx + state.pageSize);
        const pageRows = filtered.slice(startIdx, endIdx);

        const tbody = document.getElementById('tbody');
        if (!pageRows.length) {
            tbody.innerHTML = `<tr><td class="empty" colspan="${cols.length}">Nenhum registro encontrado para os filtros selecionados.</td></tr>`;
        } else {
            tbody.innerHTML = pageRows.map((r) => {
                if (tab === 'itens') {
                    const depCls = r.Deposito === 'C070' ? 'dep c070' : 'dep';
                    return `<tr>
                        <td class="col-area">${esc(r.Area)}</td>
                        <td>${esc(r.Range)}</td>
                        <td><span class="${depCls}">${esc(r.Deposito)}</span></td>
                        <td class="col-code">${esc(r.EAN)}</td>
                        <td class="col-code">${esc(r.LM)}</td>
                        <td class="col-desc">${esc(r.Descricao)}</td>
                        <td class="col-num">${fmtNum(r.Qtd, 3)}</td>
                    </tr>`;
                }
                return `<tr>
                    <td class="col-area">${esc(r.Area)}</td>
                    <td>${esc(r.Setor)}</td>
                    <td>${esc(r.Range)}</td>
                    <td class="col-num">${fmtNum(r.Quantidade, 3)}</td>
                    <td class="col-num">${fmtBRL(r.Valor)}</td>
                </tr>`;
            }).join('');
        }

        const startTxt = filtered.length ? startIdx + 1 : 0;
        document.getElementById('pg-info').textContent =
            `Mostrando ${fmtInt(startTxt)} a ${fmtInt(endIdx)} de ${fmtInt(filtered.length)} registros` +
            (isFiltered ? ` (filtrados de ${fmtInt(totalAll)})` : '');
        document.getElementById('pg-ctrl').innerHTML = paginationHtml(state.page, totalPages);
        document.querySelectorAll('#pg-ctrl .pg-btn').forEach((btn) => {
            btn.onclick = () => {
                if (!btn.disabled) {
                    state.page = Number(btn.dataset.page);
                    render();
                }
            };
        });
    }

    // --- EVENTOS ---
    function bindEvents() {
        document.getElementById('btn-select-multi').addEventListener('click', () => inputMulti.click());
        document.getElementById('slot-itens').addEventListener('click', () => inputItens.click());
        document.getElementById('slot-valor').addEventListener('click', () => inputValor.click());

        inputMulti.addEventListener('change', (e) => handleFiles(e.target.files));
        inputItens.addEventListener('change', (e) => handleFiles(e.target.files));
        inputValor.addEventListener('change', (e) => handleFiles(e.target.files));

        document.getElementById('btn-tab-itens').addEventListener('click', () => switchTab('itens'));
        document.getElementById('btn-tab-valor').addEventListener('click', () => switchTab('valor'));
        document.getElementById('btn-clear').addEventListener('click', clearSectors);
        document.getElementById('btn-print').addEventListener('click', () => window.print());
        document.getElementById('btn-open-files').addEventListener('click', openFilesModal);

        document.getElementById('btn-close-modal').addEventListener('click', closeFilesModal);
        document.getElementById('btn-modal-done').addEventListener('click', closeFilesModal);
        document.getElementById('btn-modal-add-multi').addEventListener('click', () => inputMulti.click());
        document.getElementById('btn-clear-all').addEventListener('click', resetToUploadView);

        elFilesModal.addEventListener('click', (e) => {
            if (e.target === elFilesModal) closeFilesModal();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !elFilesModal.hidden) closeFilesModal();
        });

        document.getElementById('page-size').addEventListener('change', (e) => {
            state.pageSize = Number(e.target.value) || 50;
            state.page = 1;
            render();
        });

        document.getElementById('search-input').addEventListener('input', (e) => {
            const val = e.target.value;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                state.search = val;
                state.page = 1;
                render();
            }, 150);
        });

        // Drag & drop global (funciona na tela inicial e sobre o dashboard)
        const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

        window.addEventListener('dragenter', (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            dragDepth++;
            elDragOverlay.classList.add('active');
        });

        window.addEventListener('dragover', (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        });

        window.addEventListener('dragleave', (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            dragDepth = Math.max(0, dragDepth - 1);
            if (dragDepth === 0) elDragOverlay.classList.remove('active');
        });

        window.addEventListener('drop', (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            dragDepth = 0;
            elDragOverlay.classList.remove('active');
            handleFiles(e.dataTransfer.files);
        });

        // Realce visual individual nos slots da tela inicial
        document.querySelectorAll('.slot-card').forEach((slot) => {
            slot.addEventListener('dragover', (e) => {
                e.preventDefault();
                slot.classList.add('drag-over');
            });
            slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
            slot.addEventListener('drop', () => slot.classList.remove('drag-over'));
        });
    }

    // --- PROTEÇÃO CONTRA INSPEÇÃO E CÓPIA ---
    function isEditableTarget(target) {
        if (!target || target.nodeType !== 1) return false;
        const tag = target.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    }

    function activateAntiCopyProtection() {
        // Bloqueia menu de contexto (botão direito)
        document.addEventListener('contextmenu', (e) => {
            if (!isEditableTarget(e.target)) e.preventDefault();
        }, true);

        // Bloqueia atalhos de inspeção, código-fonte, salvamento e cópia global
        document.addEventListener('keydown', (e) => {
            const key = String(e.key || '').toUpperCase();
            const code = e.keyCode || e.which;
            const ctrlOrCmd = e.ctrlKey || e.metaKey;
            const shift = e.shiftKey;
            const alt = e.altKey;
            const editable = isEditableTarget(e.target);

            const isDevToolsShortcut =
                key === 'F12' || code === 123 ||
                (ctrlOrCmd && shift && ['I', 'J', 'C', 'K'].includes(key)) ||
                (e.metaKey && alt && ['I', 'J', 'C', 'U'].includes(key)) ||
                (ctrlOrCmd && ['U', 'S'].includes(key));

            const isBlockedCopyShortcut =
                !editable && ctrlOrCmd && !alt && ['C', 'X', 'A'].includes(key);

            if (isDevToolsShortcut || isBlockedCopyShortcut) {
                e.preventDefault();
                e.stopPropagation();
                return false;
            }
        }, true);

        // Bloqueia seleção, cópia, recorte e arraste de elementos da página
        ['copy', 'cut', 'selectstart', 'dragstart'].forEach((evtName) => {
            document.addEventListener(evtName, (e) => {
                if (!isEditableTarget(e.target)) {
                    e.preventDefault();
                }
            }, true);
        });

        // Dificulta inspeção com DevTools acoplado (pausa automaticamente com a aba em segundo plano)
        const triggerTrap = (() => {
            try { return new Function('debugger'); } catch (_) { return null; }
        })();
        const checkDevTools = () => {
            if (document.hidden || !triggerTrap) return;
            const threshold = 200;
            const widthDiff = window.outerWidth - window.innerWidth;
            const heightDiff = window.outerHeight - window.innerHeight;
            if (window.outerWidth > 0 && window.outerHeight > 0 && (widthDiff > threshold || heightDiff > threshold)) {
                try { triggerTrap(); } catch (_) {}
            }
        };
        setInterval(checkDevTools, 2500);

        // Pausa todas as animações CSS quando a aba não está visível (economiza CPU/GPU/bateria)
        document.addEventListener('visibilitychange', () => {
            document.body.classList.toggle('tab-hidden', document.hidden);
        });
    }

    activateAntiCopyProtection();
    bindEvents();
})();
