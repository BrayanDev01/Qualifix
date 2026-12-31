<script>
import { apiError, callFunction, deleteFile, list, uploadFile } from '../../services/checklistApi.js';
import {
    OPCOES_CONFORMIDADE,
    OPCOES_SIM_NAO,
    STATUS_EXEC_ABERTOS,
    avaliarChecklist,
    criticidadeInfo,
    formatDate,
    fotoObrigatoria,
    fotosDispensadas,
    impedeInicio,
    isNA,
    isNaoConforme,
    nomeUsuario,
    normCrit,
    planoLabel,
    prazoInfo,
    respostaPositiva,
    resultadoSeverity,
    statusPlanoSeverity,
    itemAvaliado,
    tipoSemFoto,
    valorLegivel,
    vazio,
    assinaturasArquivos,
    bloqueiaCriticidade,
} from '../../utils/checklistUtils.js';
import EvidenceGallery from './EvidenceGallery.vue';
import SignaturePad from './SignaturePad.vue';
import SelectButton from 'primevue/selectbutton';

const MSG_SAIR = 'Você vai perder todas as respostas e fotos já preenchidas neste checklist.\n\nDeseja realmente sair?';

export default {
    components: { EvidenceGallery, SelectButton, SignaturePad },
    props: {
        visible: Boolean,
        passo: { type: Number, default: 1 },
        template: { type: Object, default: null }, // passo 1
        execution: { type: Object, default: null }, // passo 2
    },
    emits: ['update:visible', 'saved'],
    data() {
        return {
            userInfos: JSON.parse(localStorage.getItem('loggedUser')),
            planosAbertos: [], // planos não aprovados desta embarcação
            ocupados: {}, // objetoId -> checklist deste roteiro em andamento
            objetoId: null,
            localidadeId: null,
            localidades: [],
            obs: '',
            respostas: [],
            respostasPasso1: {},
            opcoesConformidade: OPCOES_CONFORMIDADE,
            opcoesSimNao: OPCOES_SIM_NAO,
            saving: false,
            uploading: {},
            inicioEm: null, // quando começou a preencher este passo
            envioIncerto: false, // caiu a conexão ao finalizar: o passo pode ter sido gravado com estes arquivos
        };
    },
    computed: {
        titulo() {
            const nome = this.passo === 1 ? this.template?.name : this.execution?.templateName;
            return `${nome || 'Checklist'} — ${this.unico ? 'Checklist único' : `Passo ${this.passo} (${this.passo === 1 ? 'Chegada' : 'Saída'})`}`;
        },
        /** Checklist Único: feito uma vez só, sem passo 2 */
        unico() {
            return this.passo === 1 && this.template?.unico === true;
        },
        nomePasso() {
            return this.unico ? 'Checklist' : `Passo ${this.passo}`;
        },
        /** a pergunta geral dispensou as fotos: nenhum outro item exige */
        semFotos() {
            return fotosDispensadas(this.respostas);
        },
        perguntaGeral() {
            return this.respostas.find((r) => r.perguntaGeral) || null;
        },
        avisoGeral() {
            const quando = this.perguntaGeral?.semFotoQuando;
            return quando ? `Se a resposta for "${quando === 'sim' ? 'Sim' : 'Não'}"` : 'Se a resposta for positiva';
        },
        /** executor = usuário logado (não editável) */
        executadoPor() {
            return nomeUsuario(this.userInfos);
        },
        objetosOptions() {
            return (this.template?.objetos || []).map((o) => ({
                ...o,
                ocupado: !!this.ocupados[o.objectId],
                rotulo: this.ocupados[o.objectId] ? `${o.nome} — este checklist já está em andamento` : o.nome,
            }));
        },
        objetoSelecionado() {
            if (this.passo === 2) return { objectId: this.execution?.objetoId, nome: this.execution?.objeto };
            return this.objetosOptions.find((o) => o.objectId === this.objetoId) || null;
        },
        checklistEmAndamento() {
            return this.passo === 1 && this.objetoId ? this.ocupados[this.objetoId] || null : null;
        },
        /** NC ainda não tratada (Aberta/Reprovada): o item entra preenchido e travado */
        planoPorItem() {
            const m = {};
            for (const p of this.planosAbertos) if (!m[p.itemId] && ['Aberto', 'Reprovado'].includes(p.status)) m[p.itemId] = p;
            return m;
        },
        /** NC já tratada, aguardando a Qualidade: o item é avaliado de novo; se continuar NC, a mesma NC é reaberta */
        aguardandoPorItem() {
            const m = {};
            for (const p of this.planosAbertos) if (!m[p.itemId] && p.status === 'Aguardando aprovação') m[p.itemId] = p;
            return m;
        },
        /** Passo 1 liberado pelo gestor: no passo 2 as NCs já existentes entram travadas e não bloqueiam de novo */
        ncLiberadasGestor() {
            return this.passo === 2 && !!this.execution?.liberadoGestorPasso1;
        },
        avaliacao() {
            const todas = avaliarChecklist(this.respostas.map((r) => ({ ...r, naoConforme: this.isNC(r) })));
            if (!this.ncLiberadasGestor) return todas;
            const novas = avaliarChecklist(this.respostas.filter((r) => !r.plano).map((r) => ({ ...r, naoConforme: this.isNC(r) })));
            const bloqueado = novas.bloqueado;
            return {
                ...todas,
                bloqueado,
                resultado: bloqueado ? 'Crítico' : todas.totalNaoConformes > 0 ? 'Liberado com ressalvas' : 'Liberado',
            };
        },
        travadosLiberados() {
            return this.ncLiberadasGestor ? this.respostas.filter((r) => r.plano) : [];
        },
        respondidos() {
            return this.respostas.filter((r) => this.itemCompleto(r)).length;
        },
    },
    watch: {
        objetoId() {
            if (this.visible) this.aplicarPlanosAbertos();
        },
        visible(v) {
            if (v) {
                this.init();
                document.addEventListener('keydown', this.onKeydown);
            } else {
                document.removeEventListener('keydown', this.onKeydown);
            }
        },
    },
    methods: {
        isAvaliado: itemAvaliado,
        tipoSemFoto,
        criticidadeInfo,
        formatDate,
        planoLabel,
        prazoInfo,
        resultadoSeverity,
        statusPlanoSeverity,
        valorLegivel,
        assinaturasArquivos,
        bloqueiaCriticidade,
        minAssinaturas(r) {
            return Math.max(1, Number(r.minAssinaturas) || 1);
        },
        async init() {
            this.obs = '';
            this.inicioEm = new Date().toISOString();
            this.envioIncerto = false;
            this.planosAbertos = [];
            this.getLocalidades();

            let itens = [];
            if (this.passo === 1) {
                itens = this.template?.items || [];
                this.localidadeId = null;
                this.respostasPasso1 = {};
                await this.getOcupados();
                const livres = this.objetosOptions.filter((o) => !o.ocupado);
                this.objetoId = livres.length === 1 ? livres[0].objectId : null;
            } else {
                const p1 = this.execution?.passo1 || {};
                itens = (p1.respostas || []).map(({ valor, naoConforme, obs, evidencias, planoId, planoNumero, ...item }) => item);
                this.localidadeId = p1.localidadeId || null;
                this.respostasPasso1 = Object.fromEntries((p1.respostas || []).map((r) => [r.id, r]));
            }
            this.respostas = itens.map((item) => this.novaResposta(item));
            this.aplicarPlanosAbertos();
        },
        novaResposta(item) {
            return {
                ...JSON.parse(JSON.stringify(item)),
                criticidade: item.criticidade ? normCrit(item.criticidade) : null,
                valor: item.tipo === 'assinatura' ? [] : null,
                obs: '',
                evidencias: [],
                plano: null, // plano de ação já aberto para este item (resposta travada)
            };
        },
        async getLocalidades() {
            try {
                this.localidades = await list('ChecklistLocalidade', { where: JSON.stringify({ ativo: { $ne: false } }), order: 'nome' });
            } catch (error) {
                console.log(error);
            }
        },
        /** embarcações que já têm este mesmo roteiro em andamento (outros roteiros não impedem) */
        async getOcupados() {
            this.ocupados = {};
            const objetos = this.template?.objetos || [];
            if (!objetos.length) return;
            try {
                const execs = await list('ChecklistExecution', {
                    where: JSON.stringify({
                        status: { $in: STATUS_EXEC_ABERTOS },
                        template: { __type: 'Pointer', className: 'ChecklistTemplate', objectId: this.template.objectId },
                        $or: [{ objetoId: { $in: objetos.map((o) => o.objectId) } }, { objeto: { $in: objetos.map((o) => o.nome) } }],
                    }),
                    keys: 'objetoId,objeto,template,templateName,status',
                });
                const m = {};
                for (const e of execs.filter((x) => impedeInicio(x, this.template))) {
                    const o = objetos.find((x) => x.objectId === e.objetoId || x.nome === e.objeto);
                    if (o) m[o.objectId] = e;
                }
                this.ocupados = m;
            } catch (error) {
                console.log(error);
            }
        },
        /** NCs não aprovadas desta embarcação. As não tratadas entram preenchidas e travadas, sem abrir NC nova. */
        async aplicarPlanosAbertos() {
            const objeto = this.objetoSelecionado;
            this.respostas.forEach((r) => {
                if (r.plano) Object.assign(r, { valor: null, obs: '', evidencias: [], plano: null });
            });
            this.planosAbertos = [];
            const filtros = [];
            if (objeto?.objectId) filtros.push({ objetoId: objeto.objectId });
            if (objeto?.nome) filtros.push({ objeto: objeto.nome });
            if (!filtros.length) return;
            try {
                this.planosAbertos = await list('ChecklistActionPlan', {
                    where: JSON.stringify({ status: { $ne: 'Aprovado' }, $or: filtros }),
                    order: 'createdAt',
                });
            } catch (error) {
                console.log(error);
            }
            this.respostas.forEach((r) => {
                const p = this.planoPorItem[r.id];
                if (!p) return;
                Object.assign(r, {
                    plano: p,
                    valor: p.respostaValor ?? (r.tipo === 'conformidade' ? 'nao_conforme' : null),
                    obs: p.descricaoProblema || '',
                    evidencias: p.evidenciaAntes || [],
                });
            });
        },
        isNC(r) {
            return !!r.plano || isNaoConforme(r, r.valor);
        },
        isNA(r) {
            return isNA(r, r.valor);
        },
        isPositiva(r) {
            return respostaPositiva(r, r.valor);
        },
        precisaFoto(r) {
            return !r.plano && fotoObrigatoria(r, r.valor, this.semFotos);
        },
        precisaTexto(r) {
            return !r.plano && (this.isNC(r) || this.isNA(r));
        },
        itemCompleto(r) {
            if (r.plano) return true;
            const respondeu =
                r.tipo === 'foto' ||
                !r.obrigatorio ||
                (r.tipo === 'assinatura' ? (r.valor || []).length >= this.minAssinaturas(r) : !vazio(r.valor));
            const fotoOk = !this.precisaFoto(r) || r.evidencias.length > 0;
            const textoOk = !this.precisaTexto(r) || r.obs.trim();
            return respondeu && fotoOk && !!textoOk;
        },
        faixaTexto(r) {
            const u = r.unidade ? ` ${r.unidade}` : '';
            if (r.min != null && r.max != null) return `Aceitável: ${r.min} a ${r.max}${u}`;
            if (r.min != null) return `Aceitável: ≥ ${r.min}${u}`;
            if (r.max != null) return `Aceitável: ≤ ${r.max}${u}`;
            return '';
        },
        async onUpload(event, r) {
            this.uploading = { ...this.uploading, [r.id]: true };
            try {
                for (const file of event.files) r.evidencias.push(await uploadFile(file));
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Falha ao enviar foto'), life: 4000 });
            } finally {
                this.uploading = { ...this.uploading, [r.id]: false };
            }
        },
        apagarArquivo(arquivo) {
            if (arquivo && !this.envioIncerto) deleteFile(arquivo.url, this.$toast);
        },
        removerFoto(r, i) {
            this.apagarArquivo(r.evidencias.splice(i, 1)[0]);
        },
        validate() {
            if (this.passo === 1 && !this.objetoId) return 'Selecione a embarcação / objeto.';
            if (this.checklistEmAndamento) return `${this.objetoSelecionado.nome} já tem este checklist em andamento.`;
            if (!this.localidadeId) return 'Selecione a localidade.';
            for (const [idx, r] of this.respostas.entries()) {
                if (r.plano) continue;
                const n = `item ${idx + 1} ("${r.label}")`;
                if (r.tipo === 'assinatura' && r.obrigatorio && (r.valor || []).length < this.minAssinaturas(r)) {
                    return this.minAssinaturas(r) > 1
                        ? `Colete pelo menos ${this.minAssinaturas(r)} assinaturas no ${n}.`
                        : `Colete a assinatura do ${n}.`;
                }
                if (r.obrigatorio && r.tipo !== 'foto' && vazio(r.valor)) return `Responda o ${n}.`;
                if (this.precisaFoto(r) && !r.evidencias.length) return `Anexe a foto do ${n}.`;
                if (this.isNC(r) && !r.obs.trim()) return `Descreva a não conformidade do ${n}.`;
                if (this.isNA(r) && !r.obs.trim()) return `Justifique o N/A do ${n}.`;
            }
            return null;
        },
        async save() {
            const erro = this.validate();
            if (erro) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: erro, life: 4500 });
                return;
            }
            this.saving = true;
            try {
                const localidade = this.localidades.find((l) => l.objectId === this.localidadeId);
                const res = await callFunction('checklistRegistrarPasso', {
                    passo: this.passo,
                    templateId: this.template?.objectId,
                    executionId: this.execution?.objectId,
                    objetoId: this.objetoId,
                    localidadeId: this.localidadeId,
                    localidade: localidade?.nome || '',
                    executadoPor: this.executadoPor,
                    obs: this.obs.trim(),
                    inicio: this.inicioEm,
                    fim: new Date().toISOString(),
                    respostas: this.respostas
                        .filter((r) => !r.plano)
                        .map((r) => ({
                            id: r.id,
                            valor: r.tipo === 'data' && r.valor ? new Date(r.valor).toISOString() : r.valor,
                            obs: r.obs.trim(),
                            evidencias: r.evidencias,
                        })),
                });

                const partes = [];
                if (res.planos) partes.push(`${res.planos} não conformidade(s) aberta(s)`);
                if (res.reabertas) partes.push(`${res.reabertas} NC reaberta(s)`);
                if (res.vinculados - (res.reabertas || 0) > 0) partes.push(`${res.vinculados - (res.reabertas || 0)} item(ns) ligado(s) a NC já existente`);
                if (res.ncLiberadasGestor) partes.push(`${res.ncLiberadasGestor} NC(s) liberada(s) pelo gestor não bloquearam`);
                const extra = partes.length ? ` — ${partes.join(', ')}` : '';
                if (res.bloqueado) {
                    this.$toast.add({
                        severity: 'error',
                        summary: `${this.nomePasso} bloqueado`,
                        detail: `Há não conformidade ALTA/MÉDIA${extra}. ${this.passo === 1 && !this.unico ? 'O passo 2 libera' : 'A embarcação libera'} assim que elas forem tratadas.`,
                        life: 8000,
                    });
                } else {
                    this.$toast.add({ severity: 'success', summary: 'Sucesso!', detail: `${this.nomePasso} registrado — ${res.resultado}${extra}`, life: 6000 });
                }
                this.$emit('saved', res);
                this.close();
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Erro ao salvar checklist'), life: 6000 });
                if (!error?.response) this.envioIncerto = true;
            } finally {
                this.saving = false;
            }
        },
        // ---- proteção contra fechar sem querer (ESC, X, Cancelar) ----
        onKeydown(e) {
            if (e.key !== 'Escape' || !this.visible || e.defaultPrevented) return;
            e.preventDefault();
            this.pedirFechar();
        },
        pedirFechar() {
            if (this.saving) return;
            if (!this.temDados() || window.confirm(MSG_SAIR)) this.close();
        },
        temDados() {
            return (
                !!this.obs.trim() ||
                this.respostas.some((r) => !r.plano && (!vazio(r.valor) || (r.obs || '').trim() || r.evidencias.length))
            );
        },
        close() {
            this.$emit('update:visible', false);
        },
    },
    beforeUnmount() {
        document.removeEventListener('keydown', this.onKeydown);
    },
};
</script>

<template>
    <Dialog
        :visible="visible"
        @update:visible="pedirFechar"
        :closeOnEscape="false"
        modal
        maximizable
        :draggable="false"
        :header="titulo"
        :style="{ width: '80vw' }"
        :breakpoints="{ '960px': '98vw' }"
    >
        <div class="fill">
            <!-- Barra de status ao vivo -->
            <div class="statusBar" :class="{ blocked: avaliacao.bloqueado }">
                <div class="statusInfo">
                    <span class="infoTitle">Completos</span>
                    <span class="infoAnswer">{{ respondidos }} / {{ respostas.length }}</span>
                </div>
                <div class="statusInfo">
                    <span class="infoTitle">Não conformidades</span>
                    <div class="tags">
                        <Tag severity="info" :value="`BAIXA ${avaliacao.ncPorCriticidade.baixa}`" />
                        <Tag severity="warning" :value="`MÉDIA ${avaliacao.ncPorCriticidade.media}`" />
                        <Tag severity="danger" :value="`ALTA ${avaliacao.ncPorCriticidade.alta}`" />
                    </div>
                </div>
                <div class="statusInfo">
                    <span class="infoTitle">Resultado</span>
                    <Tag :value="avaliacao.resultado" :severity="resultadoSeverity(avaliacao.resultado)" />
                </div>
                <div v-if="avaliacao.bloqueado" class="blockMsg">
                    <i class="pi pi-ban"></i> ALTA/MÉDIA não conforme: embarcação bloqueada
                </div>
                <div v-else-if="avaliacao.ncPorCriticidade.baixa" class="baixaMsg">
                    <i class="pi pi-clock"></i> BAIXA não bloqueia: NC com prazo de 120 dias
                </div>
            </div>

            <section class="card grid4">
                <div class="field">
                    <label>Embarcação / Objeto *</label>
                    <Dropdown
                        v-if="passo === 1"
                        v-model="objetoId"
                        :options="objetosOptions"
                        optionLabel="rotulo"
                        optionValue="objectId"
                        optionDisabled="ocupado"
                        placeholder="Selecione"
                    />
                    <InputText v-else :modelValue="execution?.objeto" disabled />
                </div>
                <div class="field">
                    <label>Executado por</label>
                    <InputText :modelValue="executadoPor" disabled />
                </div>
                <div class="field">
                    <label>Localidade *</label>
                    <Dropdown
                        v-model="localidadeId"
                        :options="localidades"
                        optionLabel="nome"
                        optionValue="objectId"
                        placeholder="Selecione"
                        filter
                        emptyMessage="Cadastre em Embarcações e Localidades"
                    />
                </div>
                <div class="field">
                    <label>{{ unico ? 'Tipo' : 'Passo' }}</label>
                    <InputText :modelValue="unico ? 'Checklist único' : passo === 1 ? '1 — Chegada' : '2 — Saída'" disabled />
                </div>
            </section>

            <div v-if="checklistEmAndamento" class="banner danger">
                <i class="pi pi-lock"></i>
                <div>
                    <b>{{ objetoSelecionado?.nome }} já tem este checklist em andamento</b>
                    ("{{ checklistEmAndamento.templateName }}" — {{ checklistEmAndamento.status }}).
                    Conclua-o antes de iniciar o mesmo checklist de novo.
                </div>
            </div>

            <div v-if="ncLiberadasGestor" class="banner info">
                <i class="pi pi-verified"></i>
                <div>
                    <b>Passo 1 liberado pelo gestor.</b> Os itens que já têm não conformidade em aberto entram travados e
                    <b>não bloqueiam</b> este passo. Só um problema novo ALTA/MÉDIA encontrado agora bloqueia a embarcação.
                </div>
            </div>

            <div v-if="perguntaGeral" class="banner info">
                <i class="pi pi-star"></i>
                <div>
                    <b>Pergunta geral:</b> {{ perguntaGeral.label }}<br />
                    <template v-if="semFotos">Pela resposta dada, a foto é opcional em todos os outros itens.</template>
                    <template v-else>{{ avisoGeral }}, a foto deixa de ser obrigatória nos outros itens.</template>
                </div>
            </div>

            <section v-if="planosAbertos.length" class="herdadas">
                <div class="herdadasHead">
                    <i class="pi pi-history"></i>
                    <div>
                        <b>{{ planosAbertos.length }} não conformidade(s) em aberto desta embarcação</b><br />
                        <small>
                            As ainda não tratadas entram preenchidas e travadas (não abrem NC nova); ALTA/MÉDIA bloqueiam até serem tratadas.
                            As que aguardam aprovação da Qualidade são avaliadas de novo: se o problema continuar, a mesma NC é reaberta.
                        </small>
                    </div>
                </div>
                <div v-for="p in planosAbertos" :key="p.objectId" class="herdadaRow">
                    <b class="planoNum">{{ planoLabel(p) }}</b>
                    <Tag :value="criticidadeInfo(p.criticidade).label" :severity="criticidadeInfo(p.criticidade).severity" />
                    <div class="grow">
                        <b>{{ p.itemLabel }}</b> — {{ p.descricaoProblema || p.respostaDada }}
                        <div class="hint">Aberto em {{ formatDate(p.createdAt) }} · {{ p.checklistName }}</div>
                    </div>
                    <Tag v-if="prazoInfo(p)" :value="prazoInfo(p).texto" :severity="prazoInfo(p).severity" icon="pi pi-clock" />
                    <Tag :value="p.status" :severity="statusPlanoSeverity(p.status)" />
                </div>
            </section>

            <section
                v-for="(r, i) in respostas"
                :key="r.id"
                class="itemCard"
                :class="{ nc: isNC(r), ncAlta: isNC(r) && r.criticidade === 'alta', done: itemCompleto(r) && !isNC(r), travado: r.plano }"
            >
                <div class="itemHead">
                    <span class="itemIndex">{{ i + 1 }}</span>
                    <strong class="grow">{{ r.label }}<span v-if="r.obrigatorio && !r.plano" class="req"> *</span></strong>
                    <Tag v-if="r.perguntaGeral" value="Pergunta geral" icon="pi pi-star" severity="success" />
                    <Tag
                        v-if="isAvaliado(r)"
                        :value="criticidadeInfo(r.criticidade).label"
                        :severity="criticidadeInfo(r.criticidade).severity"
                    />
                </div>
                <small v-if="r.ajuda" class="hint"><i class="pi pi-info-circle"></i> {{ r.ajuda }}</small>

                <div v-if="r.fotoReferencia?.length" class="referencia">
                    <span class="hint"><i class="pi pi-image"></i> Foto de referência</span>
                    <EvidenceGallery :files="r.fotoReferencia" />
                </div>

                <!-- Item com NC ainda não tratada: entra preenchido e travado -->
                <div v-if="r.plano" class="lockedBox">
                    <div class="inline">
                        <i class="pi pi-lock"></i>
                        <span>Não conformidade <b>{{ planoLabel(r.plano) }}</b> em aberto ({{ r.plano.status }})</span>
                        <Tag v-if="prazoInfo(r.plano)" :value="prazoInfo(r.plano).texto" :severity="prazoInfo(r.plano).severity" />
                    </div>
                    <div>Resposta: <b>{{ r.plano.respostaDada || valorLegivel(r) }}</b> — {{ r.obs }}</div>
                    <EvidenceGallery v-if="r.evidencias.length" :files="r.evidencias" />
                    <small class="hint">Será tratada pela NC existente. Não abre NC nova.</small>
                    <small v-if="ncLiberadasGestor && bloqueiaCriticidade(r.criticidade)" class="liberadaGestor">
                        <i class="pi pi-verified"></i> Liberada pelo gestor no passo 1 — não bloqueia o passo 2.
                    </small>
                </div>

                <template v-else>
                    <div v-if="aguardandoPorItem[r.id]" class="aguardandoBox">
                        <i class="pi pi-hourglass"></i>
                        NC <b>{{ planoLabel(aguardandoPorItem[r.id]) }}</b> tratada, aguardando aprovação da Qualidade.
                        Se o problema continuar, marque "Não conforme": a mesma NC será reaberta.
                    </div>
                    <div v-if="passo === 2 && respostasPasso1[r.id]" class="passo1Ref" :class="{ wasNC: respostasPasso1[r.id].naoConforme }">
                        <i class="pi pi-history"></i>
                        No passo 1: <b>{{ valorLegivel(respostasPasso1[r.id]) }}</b>
                        <span v-if="respostasPasso1[r.id].obs"> — {{ respostasPasso1[r.id].obs }}</span>
                    </div>

                    <div class="itemInput" v-if="r.tipo !== 'foto'">
                        <SelectButton
                            v-if="r.tipo === 'conformidade'"
                            v-model="r.valor"
                            :options="opcoesConformidade"
                            optionLabel="label"
                            optionValue="value"
                        />
                        <SelectButton
                            v-else-if="r.tipo === 'sim_nao'"
                            v-model="r.valor"
                            :options="opcoesSimNao"
                            optionLabel="label"
                            optionValue="value"
                        />
                        <Dropdown
                            v-else-if="r.tipo === 'select'"
                            v-model="r.valor"
                            :options="r.opcoes"
                            optionLabel="label"
                            optionValue="label"
                            placeholder="Selecione"
                            showClear
                            class="selectInput"
                        />
                        <div v-else-if="r.tipo === 'numero'" class="inline">
                            <InputNumber v-model="r.valor" :maxFractionDigits="4" />
                            <span v-if="r.unidade">{{ r.unidade }}</span>
                            <small class="hint">{{ faixaTexto(r) }}</small>
                        </div>
                        <InputNumber
                            v-else-if="r.tipo === 'quantidade'"
                            v-model="r.valor"
                            :min="0"
                            :maxFractionDigits="2"
                            locale="pt-BR"
                            placeholder="Informe a quantidade"
                        />
                        <InputText v-else-if="r.tipo === 'texto'" v-model="r.valor" class="grow" />
                        <Textarea v-else-if="r.tipo === 'textarea'" v-model="r.valor" rows="3" autoResize class="grow" />
                        <Calendar v-else-if="r.tipo === 'data'" v-model="r.valor" dateFormat="dd/mm/yy" />
                        <div v-else-if="r.tipo === 'assinatura'" class="grow">
                            <SignaturePad v-model="r.valor" @removida="apagarArquivo" />
                            <small v-if="r.obrigatorio && minAssinaturas(r) > 1" class="hint">
                                Mínimo de {{ minAssinaturas(r) }} assinaturas ({{ (r.valor || []).length }} coletada(s)).
                            </small>
                        </div>
                    </div>

                    <div v-if="isNC(r)" class="ncBox">
                        <label><i class="pi pi-exclamation-triangle"></i> Descreva a não conformidade <span class="req">*</span></label>
                        <Textarea v-model="r.obs" rows="2" autoResize placeholder="O que foi encontrado?" />
                    </div>
                    <div v-else-if="isNA(r)" class="ncBox">
                        <label><i class="pi pi-info-circle"></i> Justifique o N/A <span class="req">*</span></label>
                        <Textarea v-model="r.obs" rows="2" autoResize placeholder="Por que este item não se aplica?" />
                    </div>

                    <div v-if="!tipoSemFoto(r.tipo)" class="photoBox" :class="{ missing: precisaFoto(r) && !r.evidencias.length }">
                        <div class="inline">
                            <FileUpload
                                mode="basic"
                                :auto="true"
                                customUpload
                                multiple
                                accept="image/*"
                                :maxFileSize="15000000"
                                :chooseLabel="isNC(r) ? `Foto da não conformidade${precisaFoto(r) ? ' *' : ''}` : precisaFoto(r) ? 'Foto (evidência) *' : 'Foto (opcional)'"
                                :disabled="uploading[r.id]"
                                @uploader="onUpload($event, r)"
                            />
                            <i v-if="uploading[r.id]" class="pi pi-spin pi-spinner"></i>
                            <small v-if="precisaFoto(r) && !r.evidencias.length" class="req">Foto obrigatória</small>
                            <small v-else-if="isNA(r) && !r.evidencias.length" class="hint">N/A — foto opcional, justificativa obrigatória</small>
                            <small v-else-if="r.perguntaGeral && !r.evidencias.length" class="hint">Pergunta geral — foto opcional</small>
                            <small v-else-if="semFotos && !r.evidencias.length" class="hint">Foto dispensada pela pergunta geral</small>
                            <small v-else-if="isPositiva(r) && !r.evidencias.length" class="hint">Resposta positiva — foto dispensada</small>
                        </div>
                        <EvidenceGallery v-if="r.evidencias.length" :files="r.evidencias" removable @remove="removerFoto(r, $event)" />
                    </div>
                </template>
            </section>

            <section class="card">
                <div class="field">
                    <label>Observações gerais</label>
                    <Textarea v-model="obs" rows="2" autoResize />
                </div>
            </section>
        </div>

        <template #footer>
            <Button label="Cancelar" class="rejectButton" @click="pedirFechar" />
            <Button
                :label="avaliacao.bloqueado ? `Finalizar ${nomePasso.toLowerCase()} (BLOQUEADO)` : `Finalizar ${nomePasso.toLowerCase()}`"
                :icon="avaliacao.bloqueado ? 'pi pi-ban' : 'pi pi-check'"
                :class="avaliacao.bloqueado ? 'dangerButton' : 'acceptButton'"
                :disabled="!!checklistEmAndamento"
                :loading="saving"
                @click="save"
            />
        </template>
    </Dialog>
</template>

<style scoped>
.fill {
    display: flex;
    flex-direction: column;
    gap: 14px;
}
.statusBar {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 24px;
    padding: 12px 16px;
    border-radius: 10px;
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
}
.statusBar.blocked {
    background: #fef2f2;
    border-color: #fecaca;
}
.statusInfo {
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.infoTitle {
    color: gray;
    font-size: 0.8rem;
}
.infoAnswer {
    font-weight: bolder;
    font-size: larger;
}
.tags {
    display: flex;
    gap: 4px;
}
.blockMsg {
    color: #b91c1c;
    font-weight: bold;
    margin-left: auto;
}
.card {
    border: 1px solid rgb(230, 230, 230);
    border-radius: 10px;
    padding: 16px;
}
.grid4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
}
.field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.itemCard {
    border: 1px solid rgb(225, 225, 225);
    border-radius: 10px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.itemCard.done {
    border-color: #86efac;
}
.itemCard.nc {
    background: #fffbeb;
    border-color: #fcd34d;
}
.itemCard.ncAlta {
    background: #fef2f2;
    border-color: #f87171;
}
.itemHead {
    display: flex;
    align-items: center;
    gap: 10px;
}
.itemIndex {
    min-width: 30px;
    height: 30px;
    border-radius: 50%;
    background-color: var(--secondary-color-gc);
    color: var(--primary-color-gc);
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
}
.grow {
    flex: 1;
}
.req {
    color: #ef4444;
}
.hint {
    color: gray;
}
.passo1Ref {
    margin-left: 40px;
    font-size: 0.85rem;
    color: #4b5563;
    background: #f3f4f6;
    border-radius: 6px;
    padding: 6px 10px;
}
.passo1Ref.wasNC {
    background: #fee2e2;
    color: #991b1b;
}
.itemInput {
    display: flex;
    padding-left: 40px;
}
.selectInput {
    min-width: 280px;
}
.inline {
    display: flex;
    align-items: center;
    gap: 8px;
}
.ncBox,
.photoBox {
    margin-left: 40px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.photoBox {
    padding: 8px;
    border-radius: 8px;
    border: 1px dashed #d1d5db;
}
.photoBox.missing {
    border-color: #fca5a5;
}
.acceptButton {
    background-color: var(--secondary-color-gc);
    border: none;
    color: var(--primary-color-gc);
    font-weight: bold;
}
.dangerButton {
    background-color: #dc2626;
    border: none;
    color: white;
    font-weight: bold;
}
.rejectButton {
    background-color: var(--white-gc);
    border: 1px solid var(--primary-color-gc);
    color: var(--primary-color-gc);
}
.herdadas {
    border: 1px solid #fca5a5;
    background: #fef2f2;
    border-radius: 10px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.herdadasHead {
    display: flex;
    gap: 10px;
    color: #991b1b;
}
.herdadasHead .pi {
    font-size: 1.4rem;
}
.herdadaRow {
    display: flex;
    align-items: center;
    gap: 10px;
    background: #fff;
    border-radius: 8px;
    padding: 8px 10px;
}
.baixaMsg {
    color: #1d4ed8;
    font-weight: bold;
    margin-left: auto;
}
.banner {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 12px 14px;
    border-radius: 8px;
}
.banner.danger {
    background: #fef2f2;
    color: #991b1b;
}
.banner.info {
    background: #eff6ff;
    color: #1e3a8a;
    border: 1px solid #bfdbfe;
}
.liberadaGestor {
    color: #1d4ed8;
    font-weight: bold;
}
.planoNum {
    font-family: monospace;
    font-size: 0.95rem;
}
.itemCard.travado {
    background: #f9fafb;
    border-style: dashed;
}
.lockedBox {
    margin-left: 40px;
    padding: 10px;
    border-radius: 8px;
    background: #fff;
    border: 1px solid #e5e7eb;
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.aguardandoBox {
    margin-left: 40px;
    font-size: 0.85rem;
    background: #fffbeb;
    color: #92400e;
    border-radius: 6px;
    padding: 6px 10px;
}
.referencia {
    margin-left: 40px;
    display: flex;
    flex-direction: column;
    gap: 4px;
}
@media (max-width: 900px) {
    .grid4 { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 600px) {
    .grid4 { grid-template-columns: 1fr; }
    .itemInput, .ncBox, .photoBox, .passo1Ref, .lockedBox, .referencia, .aguardandoBox { padding-left: 0; margin-left: 0; }
    .selectInput { min-width: 100%; }
}
</style>
