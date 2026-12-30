// Regras de pontuação e helpers do módulo de Checklist.
// ATENÇÃO: a mesma lógica existe no Cloud Code (back4app/cloud/checklist.js),
// que é a fonte da verdade. Aqui é usada só para a prévia ao vivo na tela.

export const CRITICIDADES = [
    { label: 'BAIXA', value: 'baixa', peso: 1, severity: 'info' },
    { label: 'MÉDIA', value: 'media', peso: 3, severity: 'warning' },
    { label: 'ALTA', value: 'alta', peso: 10, severity: 'danger' },
];

// checklists criados na versão anterior usavam leve/moderado/critico
const LEGADO = { leve: 'baixa', moderado: 'media', critico: 'alta' };
export const normCrit = (c) => LEGADO[c] || c;

export const TIPOS_CAMPO = [
    { label: 'Conforme / Não conforme', value: 'conformidade', icon: 'pi pi-check-square', avaliado: true },
    { label: 'Sim / Não', value: 'sim_nao', icon: 'pi pi-question-circle', avaliado: true },
    { label: 'Seleção (lista)', value: 'select', icon: 'pi pi-list', avaliado: true },
    { label: 'Número (faixa)', value: 'numero', icon: 'pi pi-hashtag', avaliado: true },
    { label: 'Quantidade', value: 'quantidade', icon: 'pi pi-calculator', avaliado: false },
    { label: 'Texto curto', value: 'texto', icon: 'pi pi-pencil', avaliado: false },
    { label: 'Texto longo', value: 'textarea', icon: 'pi pi-align-left', avaliado: false },
    { label: 'Data', value: 'data', icon: 'pi pi-calendar', avaliado: false },
    { label: 'Somente foto', value: 'foto', icon: 'pi pi-camera', avaliado: false },
    { label: 'Assinatura', value: 'assinatura', icon: 'pi pi-user-edit', avaliado: false },
];

export const OPCOES_CONFORMIDADE = [
    { label: 'Conforme', value: 'conforme' },
    { label: 'Não conforme', value: 'nao_conforme' },
    { label: 'N/A', value: 'na' },
];

/** Tipo "Sim / Não": sem N/A. `respostaNC` do item diz qual resposta abre NC ('nao', 'sim' ou null = nenhuma). */
export const OPCOES_SIM_NAO = [
    { label: 'Sim', value: 'sim' },
    { label: 'Não', value: 'nao' },
];

export const STATUS_EXEC = {
    P1_BLOQ: 'Passo 1 bloqueado',
    AG_P2: 'Aguardando passo 2',
    P2_BLOQ: 'Passo 2 bloqueado',
    LIBERADO: 'Liberado',
    LIB_PEND: 'Liberado pelo Gestor',
    UNICO_BLOQ: 'Bloqueado', // Checklist Único (sem passo 2) com NC ALTA/MÉDIA sem tratamento
};

export const STATUS_PLANO = {
    ABERTO: 'Aberto',
    AGUARDANDO: 'Aguardando aprovação',
    REPROVADO: 'Reprovado',
    APROVADO: 'Aprovado',
};

export const CATEGORIAS_CHECKLIST = ['Controle Operacional', 'Manutenção', 'Patrimônio', 'Controle Legal', 'SGI'];

export const TIPOS_OBJETO = ['Empurrador', 'Balsa', 'Barcaça', 'Outros'];

// nome antigo do status, ainda presente em registros feitos antes da mudança
export const STATUS_LIB_PEND_LEGADO = 'Liberado com pendência';
export const isLiberadoGestor = (status) => status === STATUS_EXEC.LIB_PEND || status === STATUS_LIB_PEND_LEGADO;
export const STATUS_EXEC_ABERTOS = [STATUS_EXEC.P1_BLOQ, STATUS_EXEC.AG_P2, STATUS_EXEC.P2_BLOQ, STATUS_EXEC.UNICO_BLOQ];

/** Só ALTA e MÉDIA bloqueiam a embarcação. BAIXA abre plano com prazo, sem bloquear. */
export const PRAZO_BAIXA_DIAS = 120;
export const bloqueiaCriticidade = (c) => ['alta', 'media'].includes(normCrit(c));

export const isBloqueado = (status) => [STATUS_EXEC.P1_BLOQ, STATUS_EXEC.P2_BLOQ, STATUS_EXEC.UNICO_BLOQ].includes(status);

/** "Checklist único" ou "Passo N" (vale para checklist realizado e para NC, que também guarda `unico`). */
export const passoLabel = (registro, passo) => (registro?.unico ? 'Checklist único' : `Passo ${passo || 1}`);

/**
 * Checklist em andamento que impede iniciar este roteiro na embarcação.
 * O Checklist Único não entra no fluxo de 2 passos: só é impedido por outro do mesmo roteiro ou por um único bloqueado.
 */
export const impedeInicio = (execucao, template) =>
    !template?.unico || !!execucao.unico || execucao.template?.objectId === template.objectId;
export const tipoAvaliado = (tipo) => !!TIPOS_CAMPO.find((t) => t.value === tipo)?.avaliado;
/** Item que pode abrir NC (um Sim/Não em que nenhuma resposta é NC só registra o dado). */
export const itemAvaliado = (item) => tipoAvaliado(item.tipo) && !(item.tipo === 'sim_nao' && !item.respostaNC);
/** Tipos que só registram um dado: nunca pedem nem aceitam foto. */
export const tipoSemFoto = (tipo) => ['assinatura', 'quantidade'].includes(tipo);
/** Tipos em que a foto é opcional: só o preenchimento do campo pode ser obrigatório. */
export const tipoFotoOpcional = (tipo) => ['data', 'texto'].includes(tipo);
export const tipoLabel = (tipo) => TIPOS_CAMPO.find((t) => t.value === tipo)?.label ?? tipo;
export const criticidadeInfo = (v) =>
    CRITICIDADES.find((c) => c.value === normCrit(v)) || { label: '-', value: null, peso: 0, severity: 'info' };

export function uid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function vazio(v) {
    return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
}

/** Diz se a resposta de um item é uma NÃO CONFORMIDADE. */
export function isNaoConforme(item, valor) {
    if (vazio(valor)) return false;
    switch (item.tipo) {
        case 'conformidade':
            return valor === 'nao_conforme';
        case 'sim_nao':
            return !!item.respostaNC && valor === item.respostaNC;
        case 'select':
            return !!(item.opcoes || []).find((o) => o.label === valor)?.naoConforme;
        case 'numero': {
            const n = Number(valor);
            if (item.min !== null && item.min !== undefined && n < item.min) return true;
            if (item.max !== null && item.max !== undefined && n > item.max) return true;
            return false;
        }
        default:
            return false;
    }
}

/**
 * - Qualquer item ALTA ou MÉDIA não conforme => Crítico (bloqueia)
 * - Só itens BAIXA não conformes => Liberado com ressalvas (plano com prazo de 120 dias)
 * - Alguma NC sem bloquear => Liberado com ressalvas
 */
export function avaliarChecklist(respostas) {
    const ncPorCriticidade = { baixa: 0, media: 0, alta: 0 };
    let pontuacao = 0;

    respostas.forEach((r) => {
        const c = normCrit(r.criticidade);
        if (r.naoConforme && ncPorCriticidade[c] !== undefined) {
            ncPorCriticidade[c]++;
            pontuacao += criticidadeInfo(c).peso;
        }
    });

    const totalNaoConformes = ncPorCriticidade.baixa + ncPorCriticidade.media + ncPorCriticidade.alta;
    const bloqueado = ncPorCriticidade.alta > 0 || ncPorCriticidade.media > 0;

    let resultado = 'Liberado';
    if (bloqueado) resultado = 'Crítico';
    else if (totalNaoConformes > 0) resultado = 'Liberado com ressalvas';

    return { pontuacao, ncPorCriticidade, totalNaoConformes, resultado, bloqueado };
}

export function formatDate(value, withTime = false) {
    if (!value) return '-';
    const d = new Date(value.iso ?? value);
    if (isNaN(d)) return '-';
    return withTime
        ? d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
        : d.toLocaleDateString('pt-BR');
}

/** 3725 → "1 h 2 min"; 95 → "1 min 35 s" */
export function formatDuracao(segundos) {
    if (segundos === null || segundos === undefined) return '-';
    const h = Math.floor(segundos / 3600);
    const m = Math.floor((segundos % 3600) / 60);
    const s = segundos % 60;
    if (h) return `${h} h ${m} min`;
    return m ? `${m} min ${s} s` : `${s} s`;
}

export function toParseDate(d) {
    if (!d) return null;
    return { __type: 'Date', iso: new Date(d).toISOString() };
}

export function valorLegivel(r) {
    if (!r) return '-';
    const v = r.valor;
    if (r.tipo === 'foto') return `${(r.evidencias || []).length} foto(s)`;
    if (r.tipo === 'assinatura') {
        const ass = Array.isArray(v) ? v : [];
        return ass.length ? `${ass.length} assinatura(s): ${ass.map((a) => a.nome).filter(Boolean).join(', ')}` : '-';
    }
    if (vazio(v)) return '-';
    if (r.tipo === 'conformidade') return OPCOES_CONFORMIDADE.find((o) => o.value === v)?.label ?? v;
    if (r.tipo === 'sim_nao') return OPCOES_SIM_NAO.find((o) => o.value === v)?.label ?? v;
    if (r.tipo === 'data') return formatDate(v);
    if (r.tipo === 'quantidade') return Number(v).toLocaleString('pt-BR');
    if (r.tipo === 'numero' && r.unidade) return `${v} ${r.unidade}`;
    return String(v);
}

export function resultadoSeverity(resultado) {
    return { 'Liberado': 'success', 'Liberado com ressalvas': 'warning', 'Crítico': 'danger' }[resultado] || 'info';
}

export function statusSeverity(status) {
    return {
        [STATUS_EXEC.P1_BLOQ]: 'danger',
        [STATUS_EXEC.P2_BLOQ]: 'danger',
        [STATUS_EXEC.UNICO_BLOQ]: 'danger',
        [STATUS_EXEC.AG_P2]: 'warning',
        [STATUS_EXEC.LIBERADO]: 'success',
        [STATUS_EXEC.LIB_PEND]: 'info',
        [STATUS_LIB_PEND_LEGADO]: 'info',
    }[status] || 'info';
}

export function statusPlanoSeverity(status) {
    return {
        [STATUS_PLANO.ABERTO]: 'danger',
        [STATUS_PLANO.AGUARDANDO]: 'warning',
        [STATUS_PLANO.REPROVADO]: 'danger',
        [STATUS_PLANO.APROVADO]: 'success',
    }[status] || 'info';
}

export function isQualidade(user) {
    const d = user?.department;
    return d === 'Qualidade' || d === 'ADMINISTRACAO';
}

export function nomeUsuario(user) {
    return user?.fullName || user?.name || user?.username || '';
}

// ---- Estilo inline (pt) para Checkbox / InputSwitch ----
// O tema customizado não pinta o estado marcado no PrimeVue 3.51, então a cor vai via :pt
const COR_MARCADO = '#3B82F6';
const COR_BORDA = '#CBD5E1';

export function ptCheckbox(marcado) {
    return {
        box: {
            style: marcado
                ? `background:${COR_MARCADO}; border-color:${COR_MARCADO}`
                : `background:#fff; border-color:${COR_BORDA}`,
        },
        icon: { style: 'color:white' },
    };
}

export function ptSwitch(ligado) {
    return {
        slider: { style: `background:${ligado ? COR_MARCADO : COR_BORDA}` },
    };
}

/** Resposta "positiva": item avaliado, preenchido e conforme (N/A não conta como positiva). */
export function respostaPositiva(item, valor) {
    if (!tipoAvaliado(item.tipo) || vazio(valor)) return false;
    if (item.tipo === 'conformidade') return valor === 'conforme';
    if (item.tipo === 'sim_nao' && !item.respostaNC) return valor === 'sim';
    return !isNaoConforme(item, valor);
}

export const isNA = (item, valor) => item.tipo === 'conformidade' && valor === 'na';

/**
 * Pergunta geral do roteiro: a resposta escolhida no cadastro (`semFotoQuando`: 'sim' | 'nao') dispensa a foto de todos
 * os outros itens, inclusive os não conformes. Roteiros salvos antes desse campo usam a resposta positiva.
 */
export function fotosDispensadas(respostas) {
    const geral = respostas.find((r) => r.perguntaGeral);
    if (!geral || geral.plano) return false;
    return geral.semFotoQuando ? geral.valor === geral.semFotoQuando : respostaPositiva(geral, geral.valor);
}

/**
 * Foto obrigatória, salvo: Data e Texto curto, N/A (só exige justificativa), resposta positiva em item que dispensa foto
 * ou pergunta geral que dispensou as fotos (`dispensadas`), que vale para todos os outros itens. A própria pergunta geral nunca exige foto.
 */
export function fotoObrigatoria(item, valor, dispensadas = false) {
    if (tipoSemFoto(item.tipo) || tipoFotoOpcional(item.tipo)) return false;
    if (dispensadas || item.perguntaGeral) return false;
    if (isNA(item, valor)) return false;
    return !(item.dispensaFotoSeConforme && respostaPositiva(item, valor));
}

/** Assinaturas de um item no formato aceito pelo EvidenceGallery */
export const assinaturasArquivos = (r) =>
    (Array.isArray(r?.valor) ? r.valor : []).filter((a) => a && a.url).map((a) => ({ url: a.url, name: a.nome, type: 'image/png' }));

/** Identificação curta do plano de ação: #12345 */
export function planoLabel(p) {
    if (!p) return '';
    const n = p.numericId ?? p.planoNumero;
    return n ? `#${n}` : `#${String(p.objectId || p.planoId || '').slice(0, 6)}`;
}

/** Situação do prazo de um plano (planos BAIXA têm 120 dias). */
export function prazoInfo(p) {
    if (!p) return null;
    if (bloqueiaCriticidade(p.criticidade) && !p.prazo) return { texto: 'Bloqueia a embarcação', severity: 'danger' };
    if (!p.prazo) return null;
    const prazo = new Date(p.prazo.iso ?? p.prazo);
    if (p.status === 'Aprovado') return { texto: `Prazo ${formatDate(prazo)}`, severity: 'success' };
    const dias = Math.ceil((prazo.setHours(23, 59, 59, 0) - Date.now()) / 86400000);
    if (dias < 0) return { texto: `Vencido há ${-dias} dia(s)`, severity: 'danger', vencido: true };
    if (dias <= 15) return { texto: `Vence em ${dias} dia(s)`, severity: 'warning' };
    return { texto: `Vence em ${dias} dias (${formatDate(p.prazo)})`, severity: 'info' };
}
