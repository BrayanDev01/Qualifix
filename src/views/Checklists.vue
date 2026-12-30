<script>
import MenuBar from '../components/MenuBar.vue';
import ChecklistTemplateBuilder from '../components/checklistComponents/ChecklistTemplateBuilder.vue';
import ChecklistFill from '../components/checklistComponents/ChecklistFill.vue';
import ChecklistView from '../components/checklistComponents/ChecklistView.vue';
import ActionPlanModal from '../components/checklistComponents/ActionPlanModal.vue';
import LiberacaoPendenciaDialog from '../components/checklistComponents/LiberacaoPendenciaDialog.vue';
import CadastrosChecklist from '../components/checklistComponents/CadastrosChecklist.vue';
import { imprimirRelatorio, montarRelatorioHtml } from '../utils/checklistRelatorio.js';
import { FilterMatchMode } from 'primevue/api';
import SelectButton from 'primevue/selectbutton';
import MultiSelect from 'primevue/multiselect';
import { apiError, get, list, pointer, update } from '../services/checklistApi.js';
import {
    CATEGORIAS_CHECKLIST,
    CRITICIDADES,
    STATUS_EXEC,
    STATUS_PLANO,
    criticidadeInfo,
    isLiberadoGestor,
    planoLabel,
    prazoInfo,
    formatDate,
    isBloqueado,
    isQualidade,
    resultadoSeverity,
    statusPlanoSeverity,
    statusSeverity,
    tipoAvaliado,
} from '../utils/checklistUtils.js';

/** "Todas" / lista vazia = sem filtro. A tela abre mostrando só as NCs pendentes. */
const filtrosNCPadrao = () => ({
    status: 'Pendentes',
    responsavel: 'Todas',
    periodo: null, // [início, fim] da data de abertura
    executores: [],
    objetos: [],
    localidades: [],
    checklists: [],
    criticidades: [],
});

export default {
    components: {
        MenuBar,
        ChecklistTemplateBuilder,
        ChecklistFill,
        ChecklistView,
        ActionPlanModal,
        LiberacaoPendenciaDialog,
        CadastrosChecklist,
        SelectButton,
        MultiSelect,
    },
    data() {
        return {
            userInfos: JSON.parse(localStorage.getItem('loggedUser')),
            activeTab: 0,

            templates: [],
            executions: [],
            actionPlans: [],
            loadingTemplates: true,
            loadingExecutions: true,
            loadingPlans: true,

            filtroCategoria: 'Todos',
            opcoesCategoria: ['Todos', ...CATEGORIAS_CHECKLIST],
            filtrosNC: filtrosNCPadrao(),
            formFiltrosNC: filtrosNCPadrao(), // o que está no dialog, antes de aplicar
            showFiltrosNC: false,
            criticidades: CRITICIDADES,
            opcoesFiltroResponsavel: ['Todas', 'Só as minhas', 'Sem responsável'],
            opcoesFiltroPlano: ['Pendentes', 'Aguardando aprovação', 'Aprovadas', 'Todas'],

            filtersTemplates: { global: { value: null, matchMode: FilterMatchMode.CONTAINS } },
            filtersExecutions: { global: { value: null, matchMode: FilterMatchMode.CONTAINS } },
            filtersPlans: { global: { value: null, matchMode: FilterMatchMode.CONTAINS } },

            showObjetos: false,
            templateObjetos: null,

            showBuilder: false,
            templateForEdit: null,
            showFill: false,
            fillPasso: 1,
            fillTemplate: null,
            fillExecution: null,
            showView: false,
            executionForView: null,
            showActionPlan: false,
            planForEdit: null,
            showLiberacao: false,
            selecionando: false, // aba Realizados: escolhendo vários para baixar
            selecionados: [],
            showExportar: false,
            exportExecutions: [],
            exportando: false,
            liberacaoMode: 'solicitar',
            liberacaoExecution: null,
        };
    },
    computed: {
        canManage() {
            return isQualidade(this.userInfos);
        },
        templatesVisiveis() {
            const base = this.canManage ? this.templates : this.templates.filter((t) => t.ativo !== false);
            if (this.filtroCategoria === 'Todos') return base;
            return base.filter((t) => t.categoria === this.filtroCategoria);
        },
        /** listas do dialog de filtros, montadas a partir das próprias NCs */
        opcoesNC() {
            const valores = (fn) =>
                [...new Set(this.actionPlans.map(fn).filter((v) => v && v !== '-'))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
            return {
                executores: valores(this.executorNC),
                objetos: valores((p) => p.objeto),
                localidades: valores(this.localidadeNC),
                checklists: valores((p) => p.checklistName),
            };
        },
        planosFiltrados() {
            const f = this.filtrosNC;
            const [de, ate] = this.limitesPeriodo(f.periodo);
            const contem = (lista, valor) => !lista.length || lista.includes(valor);
            return this.actionPlans.filter((p) => {
                if (f.status === 'Pendentes' && p.status === STATUS_PLANO.APROVADO) return false;
                if (f.status === 'Aguardando aprovação' && p.status !== STATUS_PLANO.AGUARDANDO) return false;
                if (f.status === 'Aprovadas' && p.status !== STATUS_PLANO.APROVADO) return false;
                if (f.responsavel === 'Só as minhas' && (!p.responsavel?.objectId || p.responsavel.objectId !== this.userInfos?.objectId)) return false;
                if (f.responsavel === 'Sem responsável' && p.responsavel?.objectId) return false;
                const aberta = new Date(p.createdAt);
                if ((de && aberta < de) || (ate && aberta > ate)) return false;
                return (
                    contem(f.executores, this.executorNC(p)) &&
                    contem(f.objetos, p.objeto) &&
                    contem(f.localidades, this.localidadeNC(p)) &&
                    contem(f.checklists, p.checklistName) &&
                    contem(f.criticidades, criticidadeInfo(p.criticidade).value)
                );
            });
        },
        /** filtros em uso, mostrados como etiquetas acima da tabela (o X remove só aquele) */
        filtrosAtivosNC() {
            const f = this.filtrosNC;
            const lista = [];
            if (f.status !== 'Todas') lista.push({ campo: 'status', rotulo: 'Status', texto: f.status });
            if (f.responsavel !== 'Todas') lista.push({ campo: 'responsavel', rotulo: 'Responsável', texto: f.responsavel });
            const [de, ate] = this.limitesPeriodo(f.periodo);
            if (de) lista.push({ campo: 'periodo', rotulo: 'Data', texto: formatDate(de) === formatDate(ate) ? formatDate(de) : `${formatDate(de)} a ${formatDate(ate)}` });
            const resumo = (v) => (v.length > 2 ? `${v.length} selecionados` : v.join(', '));
            for (const [campo, rotulo] of [['executores', 'Executor'], ['objetos', 'Objeto'], ['localidades', 'Localidade'], ['checklists', 'Checklist']]) {
                if (f[campo].length) lista.push({ campo, rotulo, texto: resumo(f[campo]) });
            }
            if (f.criticidades.length) {
                lista.push({ campo: 'criticidades', rotulo: 'Criticidade', texto: f.criticidades.map((c) => criticidadeInfo(c).label).join(', ') });
            }
            return lista;
        },
        kpis() {
            return {
                bloqueados: this.executions.filter((e) => isBloqueado(e.status)).length,
                aguardandoP2: this.executions.filter((e) => e.status === STATUS_EXEC.AG_P2).length,
                emTratamento: this.actionPlans.filter((p) => [STATUS_PLANO.ABERTO, STATUS_PLANO.REPROVADO].includes(p.status)).length,
                aguardandoAprovacao: this.actionPlans.filter((p) => p.status === STATUS_PLANO.AGUARDANDO).length,
                aguardandoGestor: this.executions.filter((e) => e.liberacaoPendencia?.status === 'Solicitada').length,
                prazosVencidos: this.actionPlans.filter((p) => prazoInfo(p)?.vencido).length,
            };
        },
    },
    methods: {
        planoLabel,
        prazoInfo,
        formatDate,
        resultadoSeverity,
        statusSeverity,
        statusPlanoSeverity,
        criticidadeInfo,
        isBloqueado,

        loadAll() {
            this.getTemplates();
            this.getExecutions();
            this.getActionPlans();
        },
        async getTemplates() {
            this.loadingTemplates = true;
            try {
                this.templates = await list('ChecklistTemplate', { order: 'name' });
            } catch (error) {
                console.log(error);
            } finally {
                this.loadingTemplates = false;
            }
        },
        async getExecutions() {
            this.loadingExecutions = true;
            try {
                this.executions = await list('ChecklistExecution', { order: '-updatedAt' });
                // mantém o detalhe aberto atualizado
                if (this.executionForView) {
                    this.executionForView = this.executions.find((e) => e.objectId === this.executionForView.objectId) || this.executionForView;
                }
            } catch (error) {
                console.log(error);
            } finally {
                this.loadingExecutions = false;
            }
        },
        async getActionPlans() {
            this.loadingPlans = true;
            try {
                this.actionPlans = await list('ChecklistActionPlan', { include: 'execution' });
            } catch (error) {
                console.log(error);
            } finally {
                this.loadingPlans = false;
            }
        },
        /** quem realizou o checklist em que a NC foi aberta */
        executorNC(p) {
            return p.abertoPor || p.execution?.[`passo${p.passo || 1}`]?.executadoPor || '-';
        },
        /** localidade e data/hora do passo em que a NC foi aberta (registros antigos: busca no checklist) */
        localidadeNC(p) {
            return p.localidade || p.execution?.[`passo${p.passo || 1}`]?.localidade || '-';
        },
        dataChecklistNC(p) {
            return p.dataChecklist || p.execution?.[`passo${p.passo || 1}`]?.data || p.createdAt;
        },
        // ---------- Filtros das NCs ----------
        /** período do Calendar → [início do 1º dia, fim do último dia] */
        limitesPeriodo(periodo) {
            const [de, ate] = periodo || [];
            if (!de) return [null, null];
            return [new Date(new Date(de).setHours(0, 0, 0, 0)), new Date(new Date(ate || de).setHours(23, 59, 59, 999))];
        },
        abrirFiltrosNC() {
            this.formFiltrosNC = { ...this.filtrosNC };
            this.showFiltrosNC = true;
        },
        aplicarFiltrosNC() {
            this.filtrosNC = { ...this.formFiltrosNC };
            this.showFiltrosNC = false;
        },
        limparFiltrosNC() {
            this.formFiltrosNC = { ...filtrosNCPadrao(), status: 'Todas' };
        },
        removerFiltroNC(campo) {
            this.filtrosNC = { ...this.filtrosNC, [campo]: { ...filtrosNCPadrao(), status: 'Todas' }[campo] };
        },
        // ---------- Seleção de vários realizados ----------
        alternarSelecao() {
            this.selecionando = !this.selecionando;
            this.selecionados = [];
        },
        onRowRealizado(event) {
            if (!this.selecionando) return this.openExecution(event);
            const id = event.data.objectId;
            this.selecionados = this.selecionados.some((e) => e.objectId === id)
                ? this.selecionados.filter((e) => e.objectId !== id)
                : [...this.selecionados, event.data];
        },
        /** quem realizou: o executor da chegada e, se for outra pessoa, também o da saída */
        executores(e) {
            return [...new Set([e.passo1?.executadoPor, e.passo2?.executadoPor].filter(Boolean))].join(' / ') || '-';
        },
        // ---------- Relatório em PDF ----------
        abrirExportar(execucoes) {
            this.exportExecutions = [].concat(execucoes);
            this.showExportar = true;
        },
        /** NCs dos checklists (inclusive as que passaram para um checklist seguinte), em lotes para não estourar a URL */
        async planosDosChecklists(ids) {
            const LOTE = 15;
            const planos = new Map();
            for (let i = 0; i < ids.length; i += LOTE) {
                const lote = ids.slice(i, i + LOTE);
                const achados = await list('ChecklistActionPlan', {
                    where: JSON.stringify({
                        $or: [
                            { execution: { $in: lote.map((id) => pointer('ChecklistExecution', id)) } },
                            { execucoesAnteriores: { $in: lote } },
                        ],
                    }),
                    order: 'createdAt',
                });
                achados.forEach((p) => planos.set(p.objectId, p));
            }
            return [...planos.values()];
        },
        async exportarPdf(comImagens) {
            const execucoes = this.exportExecutions;
            this.exportando = true;
            try {
                const planos = await this.planosDosChecklists(execucoes.map((e) => e.objectId));
                const relatorios = execucoes.map((e) => ({
                    execution: e,
                    planos: planos.filter((p) => p.execution?.objectId === e.objectId || (p.execucoesAnteriores || []).includes(e.objectId)),
                }));
                await imprimirRelatorio(montarRelatorioHtml(relatorios, { comImagens, usuario: this.userInfos }));
                this.showExportar = false;
                if (this.selecionando) this.alternarSelecao();
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Não foi possível gerar o relatório'), life: 4000 });
            } finally {
                this.exportando = false;
            }
        },
        reloadExecAndPlans() {
            this.getExecutions();
            this.getActionPlans();
        },

        // ---------- Modelos ----------
        newTemplate() {
            this.templateForEdit = null;
            this.showBuilder = true;
        },
        editTemplate(t) {
            this.templateForEdit = t;
            this.showBuilder = true;
        },
        async toggleAtivo(t) {
            try {
                await update('ChecklistTemplate', t.objectId, { ativo: t.ativo === false });
                this.getTemplates();
            } catch (error) {
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error), life: 3000 });
            }
        },
        qtdCrit(t, crit) {
            return (t.items || []).filter((i) => tipoAvaliado(i.tipo) && criticidadeInfo(i.criticidade).value === crit).length;
        },
        qtdAlta(t) {
            return this.qtdCrit(t, 'alta');
        },
        nomesObjetos(t) {
            if (t.objetos?.length) return t.objetos.map((o) => o.nome);
            return t.objeto ? [t.objeto] : [];
        },

        verObjetos(t) {
            this.templateObjetos = t;
            this.showObjetos = true;
        },

        // ---------- Realizar passos ----------
        iniciarPasso1(t) {
            if (!t.objetos?.length) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: 'Edite o checklist e selecione as embarcações/objetos.', life: 4500 });
                return;
            }
            this.fillPasso = 1;
            this.fillTemplate = t;
            this.fillExecution = null;
            this.showFill = true;
        },
        iniciarPasso2(e) {
            this.fillPasso = 2;
            this.fillTemplate = this.templates.find((t) => t.objectId === e.template?.objectId) || null;
            this.fillExecution = e;
            this.showView = false;
            this.showFill = true;
        },
        async onPassoSaved(res) {
            await Promise.all([this.getExecutions(), this.getActionPlans()]);
            this.activeTab = 1;
            const exec = this.executions.find((e) => e.objectId === res.executionId);
            if (exec) this.openExecution(exec);
        },

        // ---------- Detalhe / planos / liberação ----------
        openExecution(e) {
            this.executionForView = e.data ?? e;
            this.showView = true;
        },
        openPlan(e) {
            this.planForEdit = e.data ?? e;
            this.showView = false;
            this.showActionPlan = true;
        },
        abrirLiberacao(execution, mode) {
            if (mode === 'assinar') {
                this.$router.push(`/checklists/assinar/${execution.objectId}`);
                return;
            }
            this.liberacaoExecution = execution;
            this.liberacaoMode = mode;
            this.showView = false;
            this.showLiberacao = true;
        },
        passo2Label(e) {
            if (e.unico) return 'Não se aplica';
            if (e.passo2) return e.passo2.resultado;
            if (e.status === STATUS_EXEC.AG_P2) return 'Disponível';
            if (isLiberadoGestor(e.status)) return 'Não realizado';
            return 'Bloqueado';
        },
        passo2Severity(e) {
            if (e.unico) return 'secondary';
            if (e.passo2) return resultadoSeverity(e.passo2.resultado);
            return e.status === STATUS_EXEC.AG_P2 ? 'warning' : 'secondary';
        },

        // ---------- Links dos e-mails: /checklists?execucao=ID ou ?plano=ID ----------
        async abrirPorLink() {
            const { execucao, plano } = this.$route?.query || {};
            try {
                if (execucao) {
                    const e = await get('ChecklistExecution', execucao);
                    this.activeTab = 1;
                    if (e.liberacaoPendencia?.status === 'Solicitada') this.abrirLiberacao(e, 'assinar');
                    else this.openExecution(e);
                } else if (plano) {
                    const p = await get('ChecklistActionPlan', plano);
                    this.activeTab = 2;
                    this.openPlan(p);
                }
            } catch (error) {
                console.log(error);
            }
        },
    },
    mounted() {
        this.loadAll();
        this.abrirPorLink();
        document.title = 'Checklists | Controle de Embarcação';
    },
};
</script>

<template>
    <Toast></Toast>
    <div class="main">
        <MenuBar></MenuBar>
        <div class="dataCentral">
            <!-- Indicadores -->
            <div class="kpis">
                <div class="kpi" :class="{ alert: kpis.bloqueados }">
                    <span class="infoTitle">Bloqueados</span>
                    <span class="kpiValue">{{ kpis.bloqueados }}</span>
                </div>
                <div class="kpi" :class="{ warn: kpis.aguardandoP2 }">
                    <span class="infoTitle">Aguardando passo 2</span>
                    <span class="kpiValue">{{ kpis.aguardandoP2 }}</span>
                </div>
                <div class="kpi" :class="{ alert: kpis.emTratamento }">
                    <span class="infoTitle">NCs a tratar</span>
                    <span class="kpiValue">{{ kpis.emTratamento }}</span>
                </div>
                <div class="kpi" :class="{ warn: kpis.aguardandoAprovacao }">
                    <span class="infoTitle">Aguardando Qualidade</span>
                    <span class="kpiValue">{{ kpis.aguardandoAprovacao }}</span>
                </div>
                <div class="kpi" :class="{ alert: kpis.prazosVencidos }">
                    <span class="infoTitle">NCs com prazo vencido</span>
                    <span class="kpiValue">{{ kpis.prazosVencidos }}</span>
                </div>
                <div class="kpi" :class="{ warn: kpis.aguardandoGestor }">
                    <span class="infoTitle">Aguardando gestor</span>
                    <span class="kpiValue">{{ kpis.aguardandoGestor }}</span>
                </div>
            </div>

            <div class="buttonsRow" v-if="canManage">
                <Button
                    style="background-color: var(--secondary-color-gc); color: var(--primary-color-gc); font-weight: bold;"
                    icon="pi pi-plus"
                    label="Criar Roteiro"
                    @click="newTemplate"
                ></Button>
                <Button
                    style="background-color: var(--white-gc); color: var(--primary-color-gc); font-weight: bold; border: none;"
                    icon="pi pi-box"
                    label="Embarcações e Localidades"
                    @click="$router.push('/checklists/cadastros')"
                ></Button>
            </div>

            <TabView v-model:activeIndex="activeTab">
                <!-- ================= ABA 1: MODELOS ================= -->
                <TabPanel>
                    <template #header>
                        <i class="pi pi-file-edit tabIcon"></i>
                        <span>Roteiros</span>
                    </template>
                    <DataTable
                        :value="templatesVisiveis"
                        :loading="loadingTemplates"
                        dataKey="objectId"
                        v-model:filters="filtersTemplates"
                        :globalFilterFields="['name', 'descricao', 'categoria']"
                        scrollable
                        scrollHeight="600px"
                        removableSort
                        rowHover
                    >
                        <template #header>
                            <div class="tableHeader">
                                <FloatLabel>
                                    <InputText id="searchTpl" v-model="filtersTemplates['global'].value" />
                                    <label for="searchTpl">Pesquisa Global</label>
                                </FloatLabel>
                                <SelectButton v-model="filtroCategoria" :options="opcoesCategoria" :allowEmpty="false" class="filtroCategoria" />
                            </div>
                        </template>
                        <template #empty>
                            <div class="emptyTable"><strong>Nenhum checklist cadastrado</strong></div>
                        </template>
                        <template #loading>
                            <div class="loadingBox"><span class="loader"></span></div>
                        </template>

                        <Column field="name" header="Checklist" sortable>
                            <template #body="{ data }">
                                {{ data.name }} <Tag v-if="data.unico" value="Único" severity="info" />
                            </template>
                        </Column>
                        <Column field="categoria" header="Categoria" sortable style="width: 170px">
                            <template #body="{ data }">
                                <Tag v-if="data.categoria" :value="data.categoria" severity="secondary" />
                                <span v-else class="hint">Sem categoria</span>
                            </template>
                        </Column>
                        <Column header="Embarcações / Objetos">
                            <template #body="{ data }">
                                <button
                                    v-if="nomesObjetos(data).length"
                                    type="button"
                                    class="objetosCell"
                                    title="Ver todas as embarcações / objetos"
                                    @click.stop="verObjetos(data)"
                                >
                                    <Tag v-for="n in nomesObjetos(data).slice(0, 2)" :key="n" severity="info" class="objetoChip">
                                        <span class="objetoNome">{{ n }}</span>
                                    </Tag>
                                    <Tag v-if="nomesObjetos(data).length > 2" severity="secondary" class="objetoMais" :value="`+${nomesObjetos(data).length - 2}`" />
                                </button>
                                <span v-else class="hint">Nenhum</span>
                            </template>
                        </Column>
                        <Column header="Itens" style="width: 80px">
                            <template #body="{ data }">{{ data.items?.length || 0 }}</template>
                        </Column>
                        <Column header="Itens ALTA" style="width: 110px">
                            <template #body="{ data }">
                                <Tag v-if="qtdAlta(data)" severity="danger" :value="qtdAlta(data)" />
                                <span v-else>0</span>
                            </template>
                        </Column>
                        <Column header="Itens MÉDIA" style="width: 115px">
                            <template #body="{ data }">
                                <Tag v-if="qtdCrit(data, 'media')" severity="warning" :value="qtdCrit(data, 'media')" />
                                <span v-else>0</span>
                            </template>
                        </Column>
                        <Column header="Itens BAIXA" style="width: 115px">
                            <template #body="{ data }">
                                <Tag v-if="qtdCrit(data, 'baixa')" severity="info" :value="qtdCrit(data, 'baixa')" />
                                <span v-else>0</span>
                            </template>
                        </Column>
                        <Column header="Situação" v-if="canManage" style="width: 110px">
                            <template #body="{ data }">
                                <Tag :severity="data.ativo === false ? 'warning' : 'success'" :value="data.ativo === false ? 'Inativo' : 'Ativo'" />
                            </template>
                        </Column>
                        <Column header="Ações" style="width: 260px">
                            <template #body="{ data }">
                                <div class="actions">
                                    <Button
                                        v-if="data.ativo !== false"
                                        icon="pi pi-play"
                                        :label="data.unico ? 'Iniciar checklist' : 'Iniciar passo 1'"
                                        size="small"
                                        style="background-color: var(--secondary-color-gc); color: var(--primary-color-gc); border: none; font-weight: bold;"
                                        @click="iniciarPasso1(data)"
                                    />
                                    <template v-if="canManage">
                                        <Button icon="pi pi-pencil" rounded text @click="editTemplate(data)" />
                                        <Button :icon="data.ativo === false ? 'pi pi-eye' : 'pi pi-eye-slash'" rounded text @click="toggleAtivo(data)" />
                                    </template>
                                </div>
                            </template>
                        </Column>
                    </DataTable>
                </TabPanel>

                <!-- ================= ABA 2: REALIZADOS ================= -->
                <TabPanel>
                    <template #header>
                        <i class="pi pi-check-square tabIcon"></i>
                        <span>Checklists Realizados</span>
                    </template>
                    <DataTable
                        :value="executions"
                        :loading="loadingExecutions"
                        dataKey="objectId"
                        v-model:filters="filtersExecutions"
                        v-model:selection="selecionados"
                        :globalFilterFields="['templateName', 'objeto', 'status', 'passo1.executadoPor', 'passo2.executadoPor', 'passo1.localidade']"
                        scrollable
                        scrollHeight="600px"
                        removableSort
                        rowHover
                        :rowClass="() => 'clickableRow'"
                        @row-click="onRowRealizado"
                    >
                        <template #header>
                            <div class="tableHeader">
                                <FloatLabel>
                                    <InputText id="searchExec" v-model="filtersExecutions['global'].value" />
                                    <label for="searchExec">Pesquisa Global</label>
                                </FloatLabel>
                                <div class="actions">
                                    <template v-if="selecionando">
                                        <span class="hint">Marque os checklists que deseja baixar</span>
                                        <Button label="Cancelar" class="rejectButton" @click="alternarSelecao" />
                                        <Button
                                            :label="`Baixar selecionados (${selecionados.length})`"
                                            icon="pi pi-download"
                                            class="acceptButton"
                                            :disabled="!selecionados.length"
                                            @click="abrirExportar(selecionados)"
                                        />
                                    </template>
                                    <Button v-else label="Baixar vários" icon="pi pi-download" class="acceptButton" :disabled="!executions.length" @click="alternarSelecao" />
                                </div>
                            </div>
                        </template>
                        <template #empty>
                            <div class="emptyTable"><strong>Nenhum checklist realizado</strong></div>
                        </template>
                        <template #loading>
                            <div class="loadingBox"><span class="loader"></span></div>
                        </template>

                        <Column v-if="selecionando" selectionMode="multiple" style="width: 50px"></Column>
                        <Column field="dataChegada.iso" header="Chegada" sortable style="width: 140px">
                            <template #body="{ data }">{{ formatDate(data.dataChegada, true) }}</template>
                        </Column>
                        <Column field="objeto" header="Objeto" sortable></Column>
                        <Column field="templateName" header="Checklist" sortable></Column>
                        <Column field="passo1.localidade" header="Localidade"></Column>
                        <Column field="passo1.executadoPor" header="Executor" sortable>
                            <template #body="{ data }">{{ executores(data) }}</template>
                        </Column>
                        <Column header="Passo 1">
                            <template #body="{ data }">
                                <Tag v-if="data.passo1" :value="data.passo1.resultado" :severity="resultadoSeverity(data.passo1.resultado)" />
                            </template>
                        </Column>
                        <Column header="Passo 2">
                            <template #body="{ data }">
                                <Tag :value="passo2Label(data)" :severity="passo2Severity(data)" />
                            </template>
                        </Column>
                        <Column field="status" header="Status" sortable>
                            <template #body="{ data }">
                                <div class="tags">
                                    <Tag :value="data.status" :severity="statusSeverity(data.status)" />
                                    <Tag v-if="data.unico" value="Único" severity="info" />
                                    <Tag v-if="data.liberacaoPendencia?.status === 'Solicitada'" value="Aguardando gestor" severity="warning" />
                                </div>
                            </template>
                        </Column>
                        <Column header="Ações" style="width: 230px" frozen alignFrozen="right">
                            <template #body="{ data }">
                                <div class="actions">
                                    <Button
                                        v-if="data.status === 'Aguardando passo 2'"
                                        label="Passo 2"
                                        icon="pi pi-play"
                                        size="small"
                                        style="background-color: var(--secondary-color-gc); color: var(--primary-color-gc); border: none; font-weight: bold;"
                                        @click.stop="iniciarPasso2(data)"
                                    />
                                    <Button icon="pi pi-file-pdf" label="PDF" size="small" outlined title="Exportar relatório em PDF" @click.stop="abrirExportar(data)" />
                                </div>
                            </template>
                        </Column>
                    </DataTable>
                </TabPanel>

                <!-- ================= ABA 3: NÃO CONFORMIDADES ================= -->
                <TabPanel>
                    <template #header>
                        <i class="pi pi-exclamation-triangle tabIcon"></i>
                        <span>Não Conformidades</span>
                        <Tag v-if="kpis.emTratamento + kpis.aguardandoAprovacao" severity="danger" :value="kpis.emTratamento + kpis.aguardandoAprovacao" style="margin-left: 8px" />
                    </template>
                    <DataTable
                        :value="planosFiltrados"
                        :loading="loadingPlans"
                        dataKey="objectId"
                        v-model:filters="filtersPlans"
                        :globalFilterFields="['numericId', 'checklistName', 'objeto', 'localidade', 'itemLabel', 'status', 'descricaoProblema', 'responsavelNome', 'numeroOS']"
                        scrollable
                        scrollHeight="600px"
                        removableSort
                        rowHover
                        :rowClass="() => 'clickableRow'"
                        @row-click="openPlan"
                    >
                        <template #header>
                            <div class="tableHeader">
                                <FloatLabel>
                                    <InputText id="searchPlan" v-model="filtersPlans['global'].value" />
                                    <label for="searchPlan">Pesquisa Global</label>
                                </FloatLabel>
                                <div class="filtrosNC">
                                    <button
                                        v-for="f in filtrosAtivosNC"
                                        :key="f.campo"
                                        type="button"
                                        class="filtroChip"
                                        :title="`Remover filtro de ${f.rotulo}`"
                                        @click="removerFiltroNC(f.campo)"
                                    >
                                        {{ f.rotulo }}: <b>{{ f.texto }}</b> <i class="pi pi-times"></i>
                                    </button>
                                    <Button label="Filtros" icon="pi pi-filter" class="acceptButton" @click="abrirFiltrosNC" />
                                </div>
                            </div>
                        </template>
                        <template #empty>
                            <div class="emptyTable"><strong>Nenhuma não conformidade</strong></div>
                        </template>
                        <template #loading>
                            <div class="loadingBox"><span class="loader"></span></div>
                        </template>

                        <Column field="numericId" header="Nº" sortable style="width: 90px">
                            <template #body="{ data }"><b>{{ planoLabel(data) }}</b></template>
                        </Column>
                        <Column field="createdAt" header="Aberto em" sortable style="width: 120px">
                            <template #body="{ data }">{{ formatDate(data.createdAt) }}</template>
                        </Column>
                        <Column field="objeto" header="Objeto" sortable></Column>
                        <Column header="Localidade" sortable sortField="localidade">
                            <template #body="{ data }">{{ localidadeNC(data) }}</template>
                        </Column>
                        <Column header="Data / hora do checklist" sortable sortField="dataChecklist.iso" style="width: 150px">
                            <template #body="{ data }">{{ formatDate(dataChecklistNC(data), true) }}</template>
                        </Column>
                        <Column field="checklistName" header="Checklist" sortable></Column>
                        <Column field="passo" header="Passo" sortable style="width: 90px">
                            <template #body="{ data }">{{ data.unico ? 'Único' : data.passo }}</template>
                        </Column>
                        <Column field="itemLabel" header="Item"></Column>
                        <Column field="criticidade" header="Criticidade" sortable>
                            <template #body="{ data }">
                                <Tag :value="criticidadeInfo(data.criticidade).label" :severity="criticidadeInfo(data.criticidade).severity" />
                            </template>
                        </Column>
                        <Column field="prazo.iso" header="Prazo" sortable>
                            <template #body="{ data }">
                                <Tag v-if="prazoInfo(data)" :value="prazoInfo(data).texto" :severity="prazoInfo(data).severity" icon="pi pi-clock" />
                            </template>
                        </Column>
                        <Column header="Fotos">
                            <template #body="{ data }">
                                <span class="hint">Antes: {{ data.evidenciaAntes?.length || 0 }} · Depois: {{ data.evidenciaDepois?.length || 0 }}</span>
                            </template>
                        </Column>
                        <Column field="status" header="Status" sortable>
                            <template #body="{ data }">
                                <Tag :value="data.status" :severity="statusPlanoSeverity(data.status)" />
                            </template>
                        </Column>
                        <Column field="responsavelNome" header="Responsável" sortable style="min-width: 160px">
                            <template #body="{ data }">
                                <span v-if="data.responsavelNome" class="respNome">
                                    {{ data.responsavelNome }}<span v-if="data.responsavel?.objectId === userInfos?.objectId" class="voce"> (você)</span>
                                </span>
                                <Tag v-else value="Sem responsável" severity="warning" icon="pi pi-user-minus" />
                            </template>
                        </Column>
                    </DataTable>
                </TabPanel>

                <!-- ================= ABA 4: CADASTROS ================= -->
                <TabPanel v-if="canManage">
                    <template #header>
                        <i class="pi pi-envelope tabIcon"></i>
                        <span>E-mails</span>
                    </template>
                    <CadastrosChecklist />
                </TabPanel>
            </TabView>
        </div>

        <ChecklistTemplateBuilder v-model:visible="showBuilder" :template="templateForEdit" @reGet="getTemplates()" />
        <ChecklistFill
            v-model:visible="showFill"
            :passo="fillPasso"
            :template="fillTemplate"
            :execution="fillExecution"
            @saved="onPassoSaved"
        />
        <ChecklistView
            v-model:visible="showView"
            :execution="executionForView"
            @openPlan="openPlan"
            @realizarPasso2="iniciarPasso2"
            @solicitarLiberacao="abrirLiberacao($event, 'solicitar')"
            @assinarLiberacao="abrirLiberacao($event, 'assinar')"
            @exportar="abrirExportar"
        />
        <Dialog
            v-model:visible="showObjetos"
            modal
            dismissableMask
            :draggable="false"
            header="Embarcações / Objetos"
            :style="{ width: '560px' }"
            :breakpoints="{ '620px': '96vw' }"
        >
            <div v-if="templateObjetos" class="exportBox">
                <div><b>{{ templateObjetos.name }}</b> — {{ nomesObjetos(templateObjetos).length }} relacionado(s)</div>
                <div class="tags">
                    <Tag v-for="n in nomesObjetos(templateObjetos)" :key="n" :value="n" severity="info" />
                </div>
            </div>
        </Dialog>
        <Dialog
            v-model:visible="showFiltrosNC"
            modal
            :closeOnEscape="false"
            :draggable="false"
            header="Filtrar não conformidades"
            :style="{ width: '640px' }"
            :breakpoints="{ '700px': '96vw' }"
        >
            <div class="filtrosForm">
                <div class="campo largo">
                    <label for="fncData">Data de abertura (um dia ou um período)</label>
                    <Calendar
                        v-model="formFiltrosNC.periodo"
                        inputId="fncData"
                        selectionMode="range"
                        dateFormat="dd/mm/yy"
                        placeholder="Qualquer data"
                        :manualInput="false"
                        showIcon
                        showButtonBar
                    />
                </div>
                <div class="campo">
                    <label>Executor</label>
                    <MultiSelect v-model="formFiltrosNC.executores" :options="opcoesNC.executores" filter placeholder="Todos" :maxSelectedLabels="2" selectedItemsLabel="{0} selecionados" />
                </div>
                <div class="campo">
                    <label>Objeto</label>
                    <MultiSelect v-model="formFiltrosNC.objetos" :options="opcoesNC.objetos" filter placeholder="Todos" :maxSelectedLabels="2" selectedItemsLabel="{0} selecionados" />
                </div>
                <div class="campo">
                    <label>Localidade</label>
                    <MultiSelect v-model="formFiltrosNC.localidades" :options="opcoesNC.localidades" filter placeholder="Todas" :maxSelectedLabels="2" selectedItemsLabel="{0} selecionadas" />
                </div>
                <div class="campo">
                    <label>Checklist</label>
                    <MultiSelect v-model="formFiltrosNC.checklists" :options="opcoesNC.checklists" filter placeholder="Todos" :maxSelectedLabels="2" selectedItemsLabel="{0} selecionados" />
                </div>
                <div class="campo">
                    <label>Criticidade</label>
                    <MultiSelect v-model="formFiltrosNC.criticidades" :options="criticidades" optionLabel="label" optionValue="value" placeholder="Todas" />
                </div>
                <div class="campo">
                    <label>Status</label>
                    <Dropdown v-model="formFiltrosNC.status" :options="opcoesFiltroPlano" />
                </div>
                <div class="campo">
                    <label>Responsável</label>
                    <Dropdown v-model="formFiltrosNC.responsavel" :options="opcoesFiltroResponsavel" />
                </div>
            </div>
            <template #footer>
                <Button label="Limpar" icon="pi pi-filter-slash" class="rejectButton" @click="limparFiltrosNC" />
                <Button label="Aplicar filtros" icon="pi pi-check" class="acceptButton" @click="aplicarFiltrosNC" />
            </template>
        </Dialog>
        <Dialog
            v-model:visible="showExportar"
            modal
            :draggable="false"
            header="Exportar relatório em PDF"
            :style="{ width: '440px' }"
            :breakpoints="{ '520px': '96vw' }"
        >
            <div v-if="exportExecutions.length" class="exportBox">
                <div v-if="exportExecutions.length === 1"><b>{{ exportExecutions[0].templateName }}</b> — {{ exportExecutions[0].objeto }}</div>
                <template v-else>
                    <div><b>{{ exportExecutions.length }} checklists</b> em um único PDF, cada um começando em uma página nova.</div>
                    <ul class="listaExportar">
                        <li v-for="e in exportExecutions" :key="e.objectId">{{ e.templateName }} — {{ e.objeto }} ({{ formatDate(e.dataChegada) }})</li>
                    </ul>
                </template>
                <div>Deseja o relatório com as imagens (fotos das respostas e das não conformidades)?</div>
                <small class="hint">Com imagens o arquivo fica maior e pode demorar alguns segundos para montar.</small>
                <small class="hint">Na janela que abrir, escolha <b>Salvar como PDF</b> como destino.</small>
            </div>
            <template #footer>
                <Button label="Sem imagens" icon="pi pi-file" class="rejectButton" :disabled="exportando" @click="exportarPdf(false)" />
                <Button label="Com imagens" icon="pi pi-images" class="acceptButton" :loading="exportando" @click="exportarPdf(true)" />
            </template>
        </Dialog>
        <ActionPlanModal v-model:visible="showActionPlan" :plan="planForEdit" @reGet="reloadExecAndPlans()" />
        <LiberacaoPendenciaDialog
            v-model:visible="showLiberacao"
            :execution="liberacaoExecution"
            :mode="liberacaoMode"
            @reGet="reloadExecAndPlans()"
        />
    </div>
</template>

<style scoped>
.main {
    width: 100dvw;
    height: 100%;
    min-height: 100dvh;
    background-color: var(--primary-color-gc);
    display: flex;
    flex-direction: column;
    align-items: center;
}
.dataCentral {
    width: 90%;
    height: 100%;
    margin-top: 50px;
    padding-bottom: 40px;
}
.kpis {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 16px;
    margin-bottom: 20px;
}
.kpi {
    background: var(--white-gc, #fff);
    border-radius: 10px;
    padding: 14px 18px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-shadow: 10px 10px 16px -9px rgba(0, 0, 0, 0.41);
    border-left: 6px solid var(--secondary-color-gc);
}
.kpi.alert { border-left-color: #ef4444; }
.kpi.alert .kpiValue { color: #dc2626; }
.kpi.warn { border-left-color: #f59e0b; }
.kpi.warn .kpiValue { color: #b45309; }
.kpiValue {
    font-weight: bolder;
    font-size: 1.8rem;
}
.infoTitle {
    color: gray;
}
.buttonsRow {
    width: 100%;
    display: flex;
    justify-content: center;
    margin: 0 0 20px;
    gap: 10px;
}
.tabIcon {
    margin-right: 8px;
}
.tableHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
}
.respNome {
    font-weight: bold;
    color: #1d4ed8;
}
.voce {
    font-weight: normal;
    font-style: italic;
}
.filtrosNC {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px;
}
.filtroChip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border: 1px solid #d1d5db;
    border-radius: 999px;
    background: #fff;
    color: #374151;
    font: inherit;
    font-size: 0.85rem;
    font-weight: normal;
    cursor: pointer;
}
.filtroChip:hover {
    border-color: #9ca3af;
    background: #f3f4f6;
}
.filtroChip .pi {
    font-size: 0.7rem;
}
.filtrosForm {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
}
.campo {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
}
.campo.largo {
    grid-column: 1 / -1;
}
.listaExportar {
    margin: 0;
    padding-left: 18px;
    max-height: 180px;
    overflow-y: auto;
}
.filtroCategoria {
    flex-wrap: wrap;
}
.emptyTable {
    width: 100%;
    display: flex;
    justify-content: center;
}
.loadingBox {
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
}
.actions {
    display: flex;
    align-items: center;
    gap: 4px;
}
.tags {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
}
.objetosCell {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    max-width: 300px;
    padding: 4px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font: inherit;
    cursor: pointer;
}
.objetosCell:hover {
    background: rgba(0, 0, 0, 0.06);
}
.objetoChip {
    min-width: 0;
    max-width: 130px;
}
.objetoNome {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.objetoMais {
    flex-shrink: 0;
}
.exportBox {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.acceptButton {
    background-color: var(--secondary-color-gc);
    color: var(--primary-color-gc);
    border: none;
    font-weight: bold;
}
.rejectButton {
    background-color: var(--white-gc);
    border: 1px solid var(--primary-color-gc);
    color: var(--primary-color-gc);
}
.hint {
    color: gray;
    font-size: 0.85rem;
}
:deep(.clickableRow) {
    cursor: pointer;
}
.loader {
    width: 84px;
    height: 84px;
    position: relative;
}
.loader:before,
.loader:after {
    content: '';
    position: absolute;
    right: 0;
    top: 0;
    width: 84px;
    height: 84px;
    border-radius: 50%;
    background: var(--secondary-color-gc);
    animation: push 1s infinite linear alternate;
}
.loader:after {
    background: var(--primary-color-gc);
    animation-direction: alternate-reverse;
}
@keyframes push {
    0% { width: 14px; height: 14px; }
    100% { width: 84px; height: 84px; }
}
@media (max-width: 1100px) {
    .kpis { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 700px) {
    .kpis { grid-template-columns: repeat(2, 1fr); }
    .filtrosForm { grid-template-columns: 1fr; }
}
</style>
