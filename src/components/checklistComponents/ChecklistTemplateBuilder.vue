<script>
import { apiError, create, deleteFile, list, update, uploadFile } from '../../services/checklistApi.js';
import { CATEGORIAS_CHECKLIST, CRITICIDADES, OPCOES_SIM_NAO, TIPOS_CAMPO, normCrit, nomeUsuario, itemAvaliado, tipoAvaliado, uid, ptCheckbox, ptSwitch } from '../../utils/checklistUtils.js';
import EvidenceGallery from './EvidenceGallery.vue';
import SelectButton from 'primevue/selectbutton';
import MultiSelect from 'primevue/multiselect';
import Checkbox from 'primevue/checkbox';
import InputSwitch from 'primevue/inputswitch';

const MSG_SAIR = 'Você vai perder as alterações feitas neste checklist.\n\nDeseja realmente sair?';

function emptyForm() {
    return { objectId: null, name: '', categoria: null, objetosIds: [], descricao: '', limiteCritico: 0, ativo: true, unico: false, perguntaGeralId: null, semFotoQuando: null, items: [] };
}

export default {
    components: { SelectButton, MultiSelect, Checkbox, InputSwitch, EvidenceGallery },
    props: {
        visible: Boolean,
        template: { type: Object, default: null },
    },
    emits: ['update:visible', 'reGet'],
    data() {
        return {
            userInfos: JSON.parse(localStorage.getItem('loggedUser')),
            form: emptyForm(),
            criticidades: CRITICIDADES,
            tiposCampo: TIPOS_CAMPO,
            categorias: CATEGORIAS_CHECKLIST,
            opcoesSimNao: OPCOES_SIM_NAO,
            opcoesRespostaNC: [
                { label: 'Não', value: 'nao' },
                { label: 'Sim', value: 'sim' },
                { label: 'Nenhuma', value: null },
            ],
            objetosOptions: [],
            uploadingRef: {},
            refsNovas: [], // fotos enviadas agora e ainda não salvas em nenhum roteiro
            snapshot: '',
            geralCarregada: null, // pergunta geral que veio do roteiro aberto para edição
            saving: false,
        };
    },
    computed: {
        /** só perguntas Sim / Não podem ser a pergunta geral */
        perguntasGerais() {
            return this.form.items
                .map((i, idx) => ({ id: i.id, tipo: i.tipo, rotulo: `${idx + 1}. ${i.label.trim() || '(sem pergunta)'}` }))
                .filter((i) => i.tipo === 'sim_nao');
        },
        perguntaGeral() {
            return this.form.items.find((i) => i.id === this.form.perguntaGeralId && i.tipo === 'sim_nao') || null;
        },
        pontuacaoMaxima() {
            return this.form.items
                .filter((i) => tipoAvaliado(i.tipo))
                .reduce((acc, i) => acc + (CRITICIDADES.find((c) => c.value === i.criticidade)?.peso || 0), 0);
        },
    },
    watch: {
        // trocou a pergunta: a resposta precisa ser escolhida de novo, porque o sentido pode ser outro
        'form.perguntaGeralId'(id, antes) {
            if (antes !== undefined && id !== this.geralCarregada) this.form.semFotoQuando = null;
            this.geralCarregada = null;
        },
        async visible(v) {
            if (!v) {
                document.removeEventListener('keydown', this.onKeydown);
                return;
            }
            document.addEventListener('keydown', this.onKeydown);
            this.getObjetos();
            this.refsNovas = [];
            if (this.template) {
                const t = JSON.parse(JSON.stringify(this.template));
                const geral = (t.items || []).find((i) => i.perguntaGeral && i.tipo === 'sim_nao');
                this.form = {
                    objectId: t.objectId,
                    name: t.name || '',
                    categoria: t.categoria || null,
                    objetosIds: (t.objetos || []).map((o) => o.objectId),
                    descricao: t.descricao || '',
                    limiteCritico: t.limiteCritico || 0,
                    ativo: t.ativo !== false,
                    unico: t.unico === true,
                    perguntaGeralId: geral?.id || null,
                    semFotoQuando: geral ? geral.semFotoQuando || (geral.respostaNC === 'sim' ? 'nao' : 'sim') : null,
                    items: (t.items || []).map((i) => ({
                        ...this.novoItem(i.tipo),
                        ...i,
                        criticidade: i.criticidade ? normCrit(i.criticidade) : 'baixa',
                    })),
                };
            } else {
                this.form = emptyForm();
            }
            this.geralCarregada = this.form.perguntaGeralId;
            this.snapshot = JSON.stringify(this.form);
        },
    },
    methods: {
        ptCheckbox,
        ptSwitch,
        isAvaliado: tipoAvaliado,
        ehGeral(item) {
            return this.perguntaGeral?.id === item.id;
        },
        /** só existe uma pergunta geral: marcar outra desmarca a anterior */
        marcarGeral(item, marcada) {
            this.form.perguntaGeralId = marcada ? item.id : null;
        },
        /** a pergunta geral só decide sobre as fotos: nunca abre NC nem tem criticidade */
        abreNC(item) {
            return itemAvaliado(item) && !this.ehGeral(item);
        },
        async getObjetos() {
            try {
                this.objetosOptions = await list('ChecklistObjeto', { where: JSON.stringify({ ativo: { $ne: false } }), order: 'nome' });
            } catch (error) {
                console.log(error);
            }
        },
        novoItem(tipo = 'conformidade') {
            return {
                id: uid(),
                label: '',
                tipo,
                criticidade: 'baixa',
                obrigatorio: true,
                dispensaFotoSeConforme: false,
                ajuda: '',
                fotoReferencia: [],
                opcoes: tipo === 'select'
                    ? [{ label: 'OK', naoConforme: false }, { label: 'Com defeito', naoConforme: true }]
                    : [],
                min: null,
                max: null,
                unidade: '',
                minAssinaturas: 1,
                respostaNC: 'nao', // só no tipo Sim / Não
            };
        },
        async onUploadReferencia(event, item) {
            this.uploadingRef = { ...this.uploadingRef, [item.id]: true };
            try {
                if (!item.fotoReferencia) item.fotoReferencia = [];
                for (const file of event.files) {
                    const arquivo = await uploadFile(file);
                    item.fotoReferencia.push(arquivo);
                    this.refsNovas.push(arquivo.url);
                }
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Falha ao enviar foto'), life: 4000 });
            } finally {
                this.uploadingRef = { ...this.uploadingRef, [item.id]: false };
            }
        },
        /** Só apaga do servidor o que ainda não foi salvo: checklists já realizados guardam o link da foto de referência. */
        removerReferencia(item, i) {
            const [arquivo] = item.fotoReferencia.splice(i, 1);
            const emOutroItem = this.form.items.some((x) => (x.fotoReferencia || []).some((f) => f.url === arquivo.url));
            if (this.refsNovas.includes(arquivo.url) && !emOutroItem) deleteFile(arquivo.url, this.$toast);
        },
        addItem(tipo) {
            this.form.items.push(this.novoItem(tipo));
        },
        removeItem(i) {
            this.form.items.splice(i, 1);
        },
        duplicateItem(i) {
            const copy = JSON.parse(JSON.stringify(this.form.items[i]));
            copy.id = uid();
            copy.label = `${copy.label} (cópia)`;
            this.form.items.splice(i + 1, 0, copy);
        },
        moveItem(i, dir) {
            const j = i + dir;
            if (j < 0 || j >= this.form.items.length) return;
            const items = this.form.items;
            [items[i], items[j]] = [items[j], items[i]];
        },
        onTipoChange(item) {
            if (item.tipo === 'select' && (!item.opcoes || item.opcoes.length < 2)) {
                item.opcoes = [{ label: 'OK', naoConforme: false }, { label: 'Com defeito', naoConforme: true }];
            }
        },
        validate() {
            if (!this.form.name.trim()) return 'Informe o nome do checklist.';
            if (!this.form.categoria) return 'Selecione a categoria do checklist.';
            if (!this.form.objetosIds.length) return 'Selecione em quais embarcações/objetos o checklist pode ser usado.';
            if (!this.form.items.length) return 'Adicione pelo menos um item.';
            if (this.perguntaGeral && !this.form.semFotoQuando) return `No item ${this.form.items.indexOf(this.perguntaGeral) + 1} (pergunta geral), escolha com qual resposta as fotos deixam de ser necessárias.`;
            for (const [idx, item] of this.form.items.entries()) {
                const n = idx + 1;
                if (!item.label.trim()) return `O item ${n} está sem pergunta.`;
                if (item.tipo === 'select') {
                    const validas = item.opcoes.filter((o) => o.label.trim());
                    if (validas.length < 2) return `O item ${n} (seleção) precisa de pelo menos 2 opções.`;
                    const nomes = validas.map((o) => o.label.trim());
                    if (new Set(nomes).size !== nomes.length) return `O item ${n} tem opções repetidas.`;
                }
                if (item.tipo === 'numero' && item.min !== null && item.max !== null && item.min > item.max) {
                    return `No item ${n}, o mínimo é maior que o máximo.`;
                }
            }
            return null;
        },
        limparItem(item) {
            const base = {
                id: item.id,
                label: item.label.trim(),
                tipo: item.tipo,
                criticidade: this.abreNC(item) ? item.criticidade : null,
                obrigatorio: !!item.obrigatorio,
                dispensaFotoSeConforme: tipoAvaliado(item.tipo) && !this.ehGeral(item) ? !!item.dispensaFotoSeConforme : false,
                fotoReferencia: item.tipo === 'quantidade' ? [] : item.fotoReferencia || [],
                ajuda: (item.ajuda || '').trim(),
            };
            if (item.tipo === 'sim_nao') base.respostaNC = item.respostaNC || null;
            if (this.ehGeral(item)) Object.assign(base, { perguntaGeral: true, semFotoQuando: this.form.semFotoQuando, respostaNC: null });
            if (item.tipo === 'select') {
                base.opcoes = item.opcoes
                    .filter((o) => o.label.trim())
                    .map((o) => ({ label: o.label.trim(), naoConforme: !!o.naoConforme }));
            }
            if (item.tipo === 'numero') {
                base.min = item.min;
                base.max = item.max;
                base.unidade = (item.unidade || '').trim();
            }
            if (item.tipo === 'assinatura') {
                base.minAssinaturas = Math.max(1, Number(item.minAssinaturas) || 1);
            }
            return base;
        },
        async save() {
            const erro = this.validate();
            if (erro) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: erro, life: 4000 });
                return;
            }
            this.saving = true;
            this.refsNovas = []; // a partir daqui podem estar gravadas no roteiro
            const objetos = this.objetosOptions
                .filter((o) => this.form.objetosIds.includes(o.objectId))
                .map((o) => ({ objectId: o.objectId, nome: o.nome }));
            const body = {
                name: this.form.name.trim(),
                categoria: this.form.categoria,
                objetos,
                descricao: this.form.descricao.trim(),
                ativo: this.form.ativo,
                unico: this.form.unico,
                items: this.form.items.map(this.limparItem),
            };
            try {
                if (this.form.objectId) {
                    await update('ChecklistTemplate', this.form.objectId, body);
                } else {
                    await create('ChecklistTemplate', {
                        ...body,
                        createdBy: nomeUsuario(this.userInfos),
                    });
                }
                this.$toast.add({ severity: 'success', summary: 'Sucesso!', detail: 'Checklist salvo', life: 3000 });
                this.$emit('reGet');
                this.close();
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Erro ao salvar checklist'), life: 4000 });
            } finally {
                this.saving = false;
            }
        },
        // ---- proteção contra fechar sem querer (ESC, X, Cancelar) ----
        onKeydown(e) {
            // ESC de um Dropdown/Calendar aberto já foi tratado pelo próprio componente
            if (e.key !== 'Escape' || !this.visible || e.defaultPrevented) return;
            e.preventDefault();
            this.pedirFechar();
        },
        pedirFechar() {
            if (this.saving) return;
            if (!this.temDados() || window.confirm(MSG_SAIR)) this.close();
        },
        temDados() {
            return JSON.stringify(this.form) !== this.snapshot;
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
        :header="form.objectId ? 'Editar checklist' : 'Novo checklist'"
        :style="{ width: '85vw' }"
        :breakpoints="{ '960px': '98vw' }"
    >
        <div class="builder">
            <!-- Informações gerais -->
            <section class="card">
                <div class="titleForm">Informações gerais</div>
                <div class="grid2">
                    <div class="field">
                        <label>Nome do checklist *</label>
                        <InputText v-model="form.name" placeholder="Ex.: Checklist de saída" />
                    </div>
                    <div class="field">
                        <label>Embarcações / Objetos *</label>
                        <MultiSelect
                            v-model="form.objetosIds"
                            :options="objetosOptions"
                            optionLabel="nome"
                            optionValue="objectId"
                            display="chip"
                            filter
                            placeholder="Onde este checklist pode ser usado"
                            emptyMessage="Cadastre em Embarcações e Localidades"
                        />
                    </div>
                </div>
                <div class="field">
                    <label>Categoria *</label>
                    <Dropdown
                        v-model="form.categoria"
                        :options="categorias"
                        placeholder="Selecione a categoria"
                    />
                </div>
                <div class="field">
                    <label>Descrição</label>
                    <Textarea v-model="form.descricao" rows="2" autoResize />
                </div>
                <div class="inline">
                    <InputSwitch v-model="form.ativo" inputId="tplAtivo" :binary="true" />
                    <label for="tplAtivo">Checklist ativo (disponível para a operação)</label>
                </div>
                <div class="inline">
                    <InputSwitch v-model="form.unico" inputId="tplUnico" />
                    <label for="tplUnico">Checklist Único <span class="hint">— feito uma vez só, sem passo 1 e passo 2. Continua abrindo não conformidades normalmente.</span></label>
                </div>
            </section>

            <!-- Itens -->
            <section class="card">
                <div class="sectionHeader">
                    <div class="titleForm">Itens do checklist ({{ form.items.length }})</div>
                    <div class="legend">
                        <Tag severity="danger" value="ALTA bloqueia" />
                        <Tag severity="warning" value="MÉDIA bloqueia" />
                        <Tag severity="info" value="BAIXA: NC com prazo de 120 dias" />
                    </div>
                </div>

                <div v-if="form.items.length" class="field geralBox">
                    <label for="tplGeral">Selecionar pergunta para alteração geral (opcional)</label>
                    <Dropdown
                        v-model="form.perguntaGeralId"
                        inputId="tplGeral"
                        :options="perguntasGerais"
                        optionLabel="rotulo"
                        optionValue="id"
                        placeholder="Nenhuma"
                        showClear
                        emptyMessage="Adicione um item do tipo Sim / Não"
                    />
                    <span v-if="perguntaGeral && form.semFotoQuando" class="resumoGeral">
                        Se a resposta for <b>{{ form.semFotoQuando === 'sim' ? 'Sim' : 'Não' }}</b>, nenhum item do checklist exige foto.
                    </span>
                    <span v-else-if="perguntaGeral" class="ncLabel">Escolha na própria pergunta com qual resposta as fotos deixam de ser necessárias.</span>
                    <span class="hint">
                        Use quando uma resposta impede tirar fotos. Ex.: "A balsa está gaseificada?" → Sim; "A balsa está desgaseificada?" → Não.
                        A pergunta geral não abre não conformidade e não exige foto.
                    </span>
                </div>

                <div v-if="!form.items.length" class="empty">
                    Nenhum item ainda. Use os botões abaixo para adicionar.
                </div>

                <div
                    v-for="(item, i) in form.items"
                    :key="item.id"
                    class="itemCard"
                    :class="abreNC(item) ? 'crit-' + item.criticidade : 'crit-info'"
                >
                    <div class="itemTop">
                        <span class="itemIndex">{{ i + 1 }}</span>
                        <InputText v-model="item.label" placeholder="Pergunta / item a verificar" class="grow" />
                        <Tag v-if="ehGeral(item)" value="Pergunta geral" icon="pi pi-star" severity="success" />
                        <Dropdown
                            v-model="item.tipo"
                            :options="tiposCampo"
                            optionLabel="label"
                            optionValue="value"
                            @change="onTipoChange(item)"
                            class="tipoDropdown"
                        />
                        <div class="itemActions">
                            <Button icon="pi pi-arrow-up" text rounded :disabled="i === 0" @click="moveItem(i, -1)" />
                            <Button icon="pi pi-arrow-down" text rounded :disabled="i === form.items.length - 1" @click="moveItem(i, 1)" />
                            <Button icon="pi pi-copy" text rounded @click="duplicateItem(i)" />
                            <Button icon="pi pi-trash" text rounded severity="danger" @click="removeItem(i)" />
                        </div>
                    </div>

                    <div class="itemConfig">
                        <div class="field" v-if="abreNC(item)">
                            <label>Criticidade</label>
                            <SelectButton
                                v-model="item.criticidade"
                                :options="criticidades"
                                optionLabel="label"
                                optionValue="value"
                                :allowEmpty="false"
                            />
                        </div>
                        <div v-else class="hint"><i class="pi pi-info-circle"></i> Campo informativo — não entra na pontuação.</div>

                        <div class="inline">
                            <Checkbox v-model="item.obrigatorio" :binary="true" :inputId="'obr' + item.id" :pt="ptCheckbox(item.obrigatorio)" />
                            <label :for="'obr' + item.id">Obrigatório</label>
                        </div>
                        <div class="inline" v-if="isAvaliado(item.tipo) && !ehGeral(item)">
                            <Checkbox
                                v-model="item.dispensaFotoSeConforme"
                                :binary="true"
                                :inputId="'df' + item.id"
                                :pt="ptCheckbox(item.dispensaFotoSeConforme)"
                            />
                            <label :for="'df' + item.id">Não exigir foto quando a resposta for positiva</label>
                        </div>
                    </div>

                    <!-- Config: sim / não -->
                    <div v-if="item.tipo === 'sim_nao'" class="inline">
                        <InputSwitch :modelValue="ehGeral(item)" :inputId="'geral' + item.id" @update:modelValue="marcarGeral(item, $event)" />
                        <label :for="'geral' + item.id">
                            Pergunta geral <span class="hint">— a resposta define se as fotos do resto do checklist são necessárias. Não abre não conformidade.</span>
                        </label>
                    </div>
                    <div v-if="ehGeral(item)" class="subConfig">
                        <label>Com qual resposta as fotos <b>deixam de ser necessárias</b> no resto do checklist? *</label>
                        <SelectButton
                            v-model="form.semFotoQuando"
                            :options="opcoesSimNao"
                            optionLabel="label"
                            optionValue="value"
                            :allowEmpty="false"
                        />
                        <span v-if="form.semFotoQuando" class="resumoGeral">
                            Respondeu <b>{{ form.semFotoQuando === 'sim' ? 'Sim' : 'Não' }}</b>: nenhum item exige foto, nem os não conformes.
                            Respondeu <b>{{ form.semFotoQuando === 'sim' ? 'Não' : 'Sim' }}</b>: cada item segue a sua própria regra de foto.
                        </span>
                        <span v-else class="hint">Ex.: "A balsa está gaseificada?" → Sim; "A balsa está desgaseificada?" → Não.</span>
                    </div>
                    <div v-else-if="item.tipo === 'sim_nao'" class="subConfig">
                        <label>Qual resposta abre <b>não conformidade</b>?</label>
                        <SelectButton
                            v-model="item.respostaNC"
                            :options="opcoesRespostaNC"
                            optionLabel="label"
                            optionValue="value"
                            :allowEmpty="false"
                        />
                        <span class="hint">
                            O operador escolhe entre <b>Sim</b> e <b>Não</b>, sem N/A.
                            {{ item.respostaNC ? `Resposta positiva: "${item.respostaNC === 'nao' ? 'Sim' : 'Não'}".` : 'Só registra a resposta, sem abrir NC. Resposta positiva: "Sim".' }}
                        </span>
                    </div>

                    <!-- Config: select -->
                    <div v-if="item.tipo === 'select'" class="subConfig">
                        <label>Opções — marque as que representam <b>não conformidade</b></label>
                        <div v-for="(op, j) in item.opcoes" :key="j" class="optionRow">
                            <InputText v-model="op.label" placeholder="Opção" class="grow" />
                            <Checkbox v-model="op.naoConforme" :binary="true" :inputId="'nc' + item.id + j" :pt="ptCheckbox(op.naoConforme)" />
                            <label :for="'nc' + item.id + j" :class="{ ncLabel: op.naoConforme }">Não conforme</label>
                            <Button icon="pi pi-times" text rounded severity="danger" :disabled="item.opcoes.length <= 2" @click="item.opcoes.splice(j, 1)" />
                        </div>
                        <Button label="Adicionar opção" icon="pi pi-plus" text size="small" @click="item.opcoes.push({ label: '', naoConforme: false })" />
                    </div>

                    <!-- Config: número -->
                    <div v-if="item.tipo === 'numero'" class="subConfig grid3">
                        <div class="field">
                            <label>Mínimo aceitável</label>
                            <InputNumber v-model="item.min" :maxFractionDigits="4" placeholder="Sem mínimo" />
                        </div>
                        <div class="field">
                            <label>Máximo aceitável</label>
                            <InputNumber v-model="item.max" :maxFractionDigits="4" placeholder="Sem máximo" />
                        </div>
                        <div class="field">
                            <label>Unidade</label>
                            <InputText v-model="item.unidade" placeholder="Ex.: bar, °C, L" />
                        </div>
                        <small class="hint">Valores fora da faixa contam como não conformidade.</small>
                    </div>

                    <div v-if="item.tipo === 'assinatura'" class="subConfig">
                        <span class="hint">
                            O executor coleta uma ou mais assinaturas (nome de quem assina + assinatura feita na tela).
                            Não exige foto e não entra na pontuação.
                        </span>
                        <div class="field" v-if="item.obrigatorio" style="max-width: 260px">
                            <label>Mínimo de assinaturas</label>
                            <InputNumber v-model="item.minAssinaturas" :min="1" :max="20" showButtons />
                        </div>
                    </div>

                    <div v-if="item.tipo === 'quantidade'" class="subConfig">
                        <span class="hint">
                            O operador informa só um número, no passo 1 e no passo 2.
                            Não exige foto, não tem criticidade e não abre não conformidade.
                        </span>
                    </div>

                    <div v-if="item.tipo === 'conformidade'" class="subConfig">
                        <span class="hint">O operador escolhe entre <b>Conforme</b>, <b>Não conforme</b> e <b>N/A</b>. "Não conforme" abre uma não conformidade (NC); "N/A" exige justificativa.</span>
                    </div>

                    <div class="field">
                        <label>Instrução para o operador (opcional)</label>
                        <InputText v-model="item.ajuda" placeholder="Ex.: verificar visualmente o nível no visor" />
                    </div>

                    <div v-if="item.tipo !== 'quantidade'" class="field">
                        <label>Foto de referência (opcional) — mostrada ao executor como exemplo</label>
                        <div class="inline">
                            <FileUpload
                                mode="basic"
                                :auto="true"
                                customUpload
                                multiple
                                accept="image/*"
                                :maxFileSize="15000000"
                                chooseLabel="Adicionar foto de referência"
                                :disabled="uploadingRef[item.id]"
                                @uploader="onUploadReferencia($event, item)"
                            />
                            <i v-if="uploadingRef[item.id]" class="pi pi-spin pi-spinner"></i>
                        </div>
                        <EvidenceGallery
                            v-if="item.fotoReferencia?.length"
                            :files="item.fotoReferencia"
                            removable
                            @remove="removerReferencia(item, $event)"
                        />
                    </div>
                </div>

                <div class="addBar">
                    <span class="hint">Adicionar item:</span>
                    <Button
                        v-for="t in tiposCampo"
                        :key="t.value"
                        :label="t.label"
                        :icon="t.icon"
                        outlined
                        size="small"
                        @click="addItem(t.value)"
                    />
                </div>
            </section>
        </div>

        <template #footer>
            <Button label="Cancelar" class="rejectButton" @click="pedirFechar" />
            <Button label="Salvar checklist" icon="pi pi-check" class="acceptButton" :loading="saving" @click="save" />
        </template>
    </Dialog>
</template>

<style scoped>
.builder {
    display: flex;
    flex-direction: column;
    gap: 16px;
}
.card {
    border: 1px solid rgb(230, 230, 230);
    border-radius: 10px;
    padding: 16px;
    box-shadow: 10px 10px 16px -9px rgba(0, 0, 0, 0.15);
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.titleForm {
    font-size: large;
    font-weight: bolder;
}
.grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
}
.grid3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
}
.field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.inline {
    display: flex;
    align-items: center;
    gap: 8px;
}
.hint {
    color: gray;
    font-size: 0.85rem;
}
.sectionHeader {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
}
.legend {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
}
.empty {
    text-align: center;
    color: gray;
    padding: 20px;
    border: 2px dashed rgb(220, 220, 220);
    border-radius: 10px;
}
.itemCard {
    border: 1px solid rgb(225, 225, 225);
    border-left: 6px solid #3b82f6;
    border-radius: 8px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.crit-baixa { border-left-color: #3b82f6; }
.crit-media { border-left-color: #f59e0b; }
.crit-alta { border-left-color: #ef4444; }
.crit-info { border-left-color: #9ca3af; }
.geralBox {
    background: #f8f8f8;
    border-radius: 8px;
    padding: 10px;
}
.resumoGeral {
    font-size: 0.9rem;
    color: #166534;
}
.itemTop {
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
.tipoDropdown {
    width: 240px;
}
.itemActions {
    display: flex;
}
.itemConfig {
    display: flex;
    align-items: flex-end;
    gap: 24px;
    flex-wrap: wrap;
}
.subConfig {
    background: #f8f8f8;
    border-radius: 8px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.subConfig.grid3 {
    display: grid;
}
.optionRow {
    display: flex;
    align-items: center;
    gap: 8px;
}
.ncLabel {
    color: #ef4444;
    font-weight: bold;
}
.addBar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px dashed rgb(220, 220, 220);
}
.acceptButton {
    background-color: var(--secondary-color-gc);
    border: none;
    color: var(--primary-color-gc);
    font-weight: bold;
}
.rejectButton {
    background-color: var(--white-gc);
    border: 1px solid var(--primary-color-gc);
    color: var(--primary-color-gc);
}
@media (max-width: 800px) {
    .grid3, .grid2 { grid-template-columns: 1fr; }
    .itemTop { flex-wrap: wrap; }
    .tipoDropdown { width: 100%; }
}
</style>
