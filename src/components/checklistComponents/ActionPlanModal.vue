<script>
import { apiError, callFunction, deleteFile, update, uploadFile } from '../../services/checklistApi.js';
import {
    STATUS_PLANO,
    bloqueiaCriticidade,
    criticidadeInfo,
    planoLabel,
    prazoInfo,
    formatDate,
    isQualidade,
    passoLabel,
    statusPlanoSeverity,
} from '../../utils/checklistUtils.js';
import EvidenceGallery from './EvidenceGallery.vue';

export default {
    components: { EvidenceGallery },
    props: {
        visible: Boolean,
        plan: { type: Object, default: null },
    },
    emits: ['update:visible', 'reGet'],
    data() {
        return {
            userInfos: JSON.parse(localStorage.getItem('loggedUser')),
            form: null,
            saving: false,
            uploading: false,
            uploadingOS: false,
            salvandoOS: false,
            osSalva: '', // número + links já gravados, para saber se há algo a salvar
            fotosSalvas: [], // links do DEPOIS que já podem estar gravados na NC
            fotosParaApagar: [], // removidas da tela; só saem do servidor depois de salvar
            reprovando: false,
            motivo: '',
            // responsável
            usuarios: [],
            carregandoUsuarios: false,
            atribuindo: false,
            dialogDirecionar: false,
            direcionarPara: null,
            direcionarObs: '',
        };
    },
    computed: {
        editavel() {
            return [STATUS_PLANO.ABERTO, STATUS_PLANO.REPROVADO].includes(this.form?.status);
        },
        /** a OS pode ser registrada até a NC ser aprovada, mesmo depois de tratada */
        osEditavel() {
            return !!this.form && this.form.status !== STATUS_PLANO.APROVADO;
        },
        osAlterada() {
            return !!this.form && this.chaveOS() !== this.osSalva;
        },
        podeAvaliar() {
            return this.form?.status === STATUS_PLANO.AGUARDANDO && isQualidade(this.userInfos);
        },
        souResponsavel() {
            return !!this.form?.responsavel?.objectId && this.form.responsavel.objectId === this.userInfos?.objectId;
        },
        usuariosDirecionar() {
            const atual = this.form?.responsavel?.objectId;
            return this.usuarios.filter((u) => u.objectId !== atual);
        },
        historicoOrdenado() {
            return [...(this.form?.historico || [])].sort((a, b) => new Date(b.em) - new Date(a.em));
        },
    },
    watch: {
        visible(v) {
            if (!v || !this.plan) return;
            const p = JSON.parse(JSON.stringify(this.plan));
            this.form = { ...p, evidenciaAntes: p.evidenciaAntes || [], evidenciaDepois: p.evidenciaDepois || [], comentarioDepois: p.comentarioDepois || '', numeroOS: p.numeroOS || '', evidenciaOS: p.evidenciaOS || [] };
            this.osSalva = this.chaveOS();
            this.fotosSalvas = [...this.form.evidenciaDepois, ...this.form.evidenciaOS].map((f) => f.url);
            this.fotosParaApagar = [];
            this.reprovando = false;
            this.motivo = '';
            this.dialogDirecionar = false;
        },
    },
    methods: {
        bloqueiaCriticidade,
        criticidadeInfo,
        passoLabel,
        planoLabel,
        prazoInfo,
        formatDate,
        statusPlanoSeverity,
        async onUpload(event) {
            this.uploading = true;
            try {
                for (const file of event.files) this.form.evidenciaDepois.push(await uploadFile(file));
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Falha ao enviar foto'), life: 4000 });
            } finally {
                this.uploading = false;
            }
        },
        // ---------------- Abertura de OS ----------------
        chaveOS() {
            return JSON.stringify([this.form.numeroOS.trim(), this.form.evidenciaOS.map((f) => f.url)]);
        },
        async onUploadOS(event) {
            this.uploadingOS = true;
            try {
                for (const file of event.files) this.form.evidenciaOS.push(await uploadFile(file));
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Falha ao enviar a imagem da OS'), life: 4000 });
            } finally {
                this.uploadingOS = false;
            }
        },
        removerImagemOS(i) {
            const [foto] = this.form.evidenciaOS.splice(i, 1);
            if (!this.fotosSalvas.includes(foto.url)) deleteFile(foto.url, this.$toast);
        },
        /** Grava a OS. Devolve false se falhou (quem chamou não deve continuar). */
        async salvarOS() {
            if (!this.osAlterada) return true;
            this.salvandoOS = true;
            this.fotosSalvas = [...this.fotosSalvas, ...this.form.evidenciaOS.map((f) => f.url)];
            try {
                const res = await callFunction('checklistSalvarOS', {
                    planId: this.form.objectId,
                    numeroOS: this.form.numeroOS.trim(),
                    evidenciaOS: this.form.evidenciaOS,
                });
                Object.assign(this.form, { ...res, osEm: { __type: 'Date', iso: res.osEm } });
                this.osSalva = this.chaveOS();
                this.$toast.add({ severity: 'success', summary: 'OS salva', detail: res.numeroOS ? `OS nº ${res.numeroOS}` : 'Dados da OS salvos', life: 2500 });
                this.$emit('reGet');
                return true;
            } catch (error) {
                const msg = error?.response?.data?.code === 141 && /invalid function/i.test(error.response.data.error || '')
                    ? 'A função checklistSalvarOS ainda não foi publicada no servidor.'
                    : apiError(error);
                this.$toast.add({ severity: 'error', summary: 'OS não salva', detail: msg, life: 5000 });
                return false;
            } finally {
                this.salvandoOS = false;
            }
        },
        /** Foto recém-enviada é apagada na hora; a que já está gravada na NC, só depois de salvar sem ela. */
        removerFotoDepois(i) {
            const [foto] = this.form.evidenciaDepois.splice(i, 1);
            if (this.fotosSalvas.includes(foto.url)) this.fotosParaApagar.push(foto.url);
            else deleteFile(foto.url, this.$toast);
        },
        marcarFotosSalvas() {
            this.fotosSalvas = [...this.fotosSalvas, ...this.form.evidenciaDepois.map((f) => f.url)];
        },
        apagarFotosRemovidas() {
            this.fotosParaApagar.forEach((url) => deleteFile(url, this.$toast));
            this.fotosParaApagar = [];
        },
        async salvarRascunho() {
            if (!(await this.salvarOS())) return;
            this.saving = true;
            this.marcarFotosSalvas();
            try {
                await update('ChecklistActionPlan', this.form.objectId, {
                    evidenciaDepois: this.form.evidenciaDepois,
                    comentarioDepois: this.form.comentarioDepois.trim(),
                });
                this.apagarFotosRemovidas();
                this.$toast.add({ severity: 'success', summary: 'Salvo', detail: 'Rascunho salvo', life: 2500 });
                this.$emit('reGet');
            } catch (error) {
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error), life: 4000 });
            } finally {
                this.saving = false;
            }
        },
        async enviarAprovacao() {
            if (!this.form.comentarioDepois.trim()) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: 'Descreva o que foi feito para tratar a não conformidade.', life: 4000 });
                return;
            }
            if (!this.form.evidenciaDepois.length) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: 'Anexe ao menos uma foto do DEPOIS.', life: 4000 });
                return;
            }
            if (!(await this.salvarOS())) return;
            this.saving = true;
            this.marcarFotosSalvas();
            try {
                const res = await callFunction('checklistEnviarPlanoAprovacao', {
                    planId: this.form.objectId,
                    comentarioDepois: this.form.comentarioDepois,
                    evidenciaDepois: this.form.evidenciaDepois,
                });
                this.apagarFotosRemovidas();
                this.$toast.add({
                    severity: res.emailEnviado ? 'success' : 'warn',
                    summary: 'Não conformidade tratada',
                    detail:
                        (res.execucaoStatus === 'Aguardando passo 2' ? 'Passo 2 liberado. ' : res.execucaoStatus === 'Liberado' ? 'Checklist liberado. ' : '') +
                        (res.emailEnviado
                            ? 'A Qualidade foi avisada por e-mail para aprovar.'
                            : 'O e-mail para a Qualidade não foi disparado (verifique os e-mails da Qualidade e o SMTP).'),
                    life: 5000,
                });
                this.$emit('reGet');
                this.close();
            } catch (error) {
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error), life: 5000 });
            } finally {
                this.saving = false;
            }
        },
        async avaliar(aprovar) {
            if (!aprovar && !this.motivo.trim()) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: 'Informe o motivo da reprovação.', life: 4000 });
                return;
            }
            this.saving = true;
            try {
                const res = await callFunction('checklistAvaliarPlano', {
                    planId: this.form.objectId,
                    aprovar,
                    motivo: this.motivo.trim(),
                });
                let detail = aprovar ? 'Não conformidade aprovada.' : 'Não conformidade reprovada e devolvida para tratamento.';
                if (res.execucaoStatus === 'Aguardando passo 2') detail += ' Passo 2 liberado.';
                if (res.execucaoStatus === 'Liberado') detail += ' Checklist liberado.';
                this.$toast.add({ severity: aprovar ? 'success' : 'warn', summary: 'Avaliação registrada', detail, life: 5000 });
                this.$emit('reGet');
                this.close();
            } catch (error) {
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error), life: 5000 });
            } finally {
                this.saving = false;
            }
        },
        // ---------------- Responsável ----------------
        aplicarResponsavel(res) {
            this.form = {
                ...this.form,
                responsavel: { __type: 'Pointer', className: '_User', objectId: res.responsavelId },
                responsavelNome: res.responsavelNome,
                responsavelEmail: res.responsavelEmail,
                responsavelDesde: { __type: 'Date', iso: res.responsavelDesde },
                historico: res.historico || [],
            };
            this.$emit('reGet');
        },
        async atribuir(userId = null, observacao = '') {
            this.atribuindo = true;
            try {
                const res = await callFunction('checklistAtribuirResponsavel', { planId: this.form.objectId, userId, observacao });
                this.aplicarResponsavel(res);
                if (res.responsavelId === this.userInfos?.objectId) {
                    this.$toast.add({ severity: 'success', summary: 'Responsável', detail: 'Agora você é o responsável.', life: 3000 });
                } else {
                    this.$toast.add({ severity: 'success', summary: 'Responsável', detail: `Direcionada para ${res.responsavelNome}.`, life: 3000 });
                    if (!res.emailEnviado) {
                        this.$toast.add({ severity: 'warn', summary: 'E-mail não enviado', detail: `${res.responsavelNome} não foi avisado(a) por e-mail (${res.emailErro || 'motivo desconhecido'}).`, life: 7000 });
                    }
                }
                return true;
            } catch (error) {
                const msg = error?.response?.data?.code === 141
                    ? 'A função checklistAtribuirResponsavel ainda não foi publicada no servidor.'
                    : apiError(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: msg, life: 5000 });
                return false;
            } finally {
                this.atribuindo = false;
            }
        },
        pegarParaMim() {
            this.atribuir();
        },
        async abrirDirecionar() {
            this.direcionarPara = null;
            this.direcionarObs = '';
            this.dialogDirecionar = true;
            if (this.usuarios.length) return;
            this.carregandoUsuarios = true;
            try {
                this.usuarios = await callFunction('rncListarUsuarios');
            } catch (error) {
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Não foi possível carregar as pessoas'), life: 5000 });
            } finally {
                this.carregandoUsuarios = false;
            }
        },
        async confirmarDirecionar() {
            if (!this.direcionarPara) return;
            const ok = await this.atribuir(this.direcionarPara.objectId, this.direcionarObs);
            if (ok) this.dialogDirecionar = false;
        },
        close() {
            this.$emit('update:visible', false);
        },
    },
};
</script>

<template>
    <Dialog
        :visible="visible"
        @update:visible="close"
        modal
        maximizable
        :draggable="false"
        :header="form ? `Não Conformidade ${planoLabel(form)}` : 'Não Conformidade'"
        :style="{ width: '80vw' }"
        :breakpoints="{ '960px': '98vw' }"
    >
        <div v-if="form" class="plan">
            <div class="infoSideMap">
                <div class="infoBlock">
                    <span class="infoTitle">Objeto</span>
                    <span class="infoAnswer">{{ form.objeto }}</span>
                </div>
                <div class="infoBlock">
                    <span class="infoTitle">Checklist</span>
                    <span class="infoAnswer">{{ form.checklistName }} — {{ passoLabel(form, form.passo) }}</span>
                </div>
                <div class="infoBlock">
                    <span class="infoTitle">Item</span>
                    <span class="infoAnswer">{{ form.itemLabel }} ({{ form.respostaDada }})</span>
                </div>
                <div class="infoBlock">
                    <span class="infoTitle">Criticidade</span>
                    <Tag :value="criticidadeInfo(form.criticidade).label" :severity="criticidadeInfo(form.criticidade).severity" />
                </div>
                <div class="infoBlock">
                    <span class="infoTitle">Status</span>
                    <Tag :value="form.status" :severity="statusPlanoSeverity(form.status)" />
                </div>
            </div>

            <!-- Prazo: BAIXA não bloqueia, mas tem 120 dias para ser resolvido -->
            <div v-if="prazoInfo(form)" class="banner" :class="prazoInfo(form).severity === 'danger' ? 'danger' : prazoInfo(form).severity === 'success' ? 'success' : 'warning'">
                <i class="pi" :class="bloqueiaCriticidade(form.criticidade) ? 'pi-ban' : 'pi-clock'"></i>
                <div v-if="bloqueiaCriticidade(form.criticidade)">
                    <b>Bloqueia a embarcação</b> (criticidade {{ criticidadeInfo(form.criticidade).label }}) até ser tratada (foto do depois enviada). A aprovação da Qualidade vem depois e não trava a embarcação.
                </div>
                <div v-else>
                    <b>Prazo para resolver: {{ formatDate(form.prazo) }}</b> — {{ prazoInfo(form).texto }}.
                    Criticidade BAIXA: não bloqueia a embarcação.
                </div>
            </div>

            <div v-if="form.herdadoDe" class="banner warning">
                <i class="pi pi-history"></i>
                <div>
                    <b>NC de um checklist anterior:</b> o problema continuava em aberto e a NC foi vinculada
                    ao checklist de {{ formatDate(form.herdadoEm, true) }}, sem abrir outra.
                    <template v-if="form.reincidencias?.length"> Reincidiu {{ form.reincidencias.length }} vez(es) desde então.</template>
                </div>
            </div>
            <div v-if="form.status === 'Reprovado'" class="banner danger">
                <i class="pi pi-times-circle"></i>
                <div><b>Reprovado pela Qualidade:</b> {{ form.motivoReprovacao }}</div>
            </div>
            <div v-if="form.status === 'Aprovado'" class="banner success">
                <i class="pi pi-check-circle"></i>
                <div>Aprovado por <b>{{ form.aprovadoPor }}</b> em {{ formatDate(form.aprovadoEm, true) }}</div>
            </div>

            <section class="card respCard">
                <div class="respInfo">
                    <i class="pi pi-user" style="font-size: 1.3rem"></i>
                    <div>
                        <span class="infoTitle">Responsável</span>
                        <div v-if="form.responsavelNome" class="respNome">
                            {{ form.responsavelNome }}
                            <span v-if="souResponsavel" class="voce">(você)</span>
                        </div>
                        <div v-else class="semResp">Sem responsável</div>
                        <div v-if="form.responsavelDesde" class="hint">Desde {{ formatDate(form.responsavelDesde, true) }}</div>
                    </div>
                </div>
                <div class="respAcoes">
                    <Button
                        v-if="!souResponsavel"
                        label="Pegar para mim"
                        icon="pi pi-user-plus"
                        class="acceptButton"
                        :loading="atribuindo"
                        @click="pegarParaMim"
                    />
                    <Button label="Direcionar" icon="pi pi-send" class="rejectButton" :disabled="atribuindo" @click="abrirDirecionar" />
                </div>
            </section>

            <div class="grid3">
                <section class="card before">
                    <div class="stepTitle">ANTES</div>
                    <div class="field">
                        <span class="infoTitle">Descrição do problema</span>
                        <p class="desc">{{ form.descricaoProblema || '—' }}</p>
                    </div>
                    <EvidenceGallery :files="form.evidenciaAntes" />
                </section>

                <section class="card os">
                    <div class="stepTitle">ABERTURA DE OS</div>
                    <div class="field">
                        <label class="infoTitle" for="ncNumeroOS">Nº da OS</label>
                        <InputText v-if="osEditavel" id="ncNumeroOS" v-model="form.numeroOS" maxlength="60" placeholder="Informe o número da OS" />
                        <p v-else class="desc">{{ form.numeroOS || '—' }}</p>
                    </div>
                    <div v-if="osEditavel" class="inline">
                        <FileUpload
                            mode="basic"
                            :auto="true"
                            customUpload
                            multiple
                            accept="image/*"
                            :maxFileSize="15000000"
                            chooseLabel="Print ou foto da OS"
                            :disabled="uploadingOS"
                            @uploader="onUploadOS"
                        />
                        <i v-if="uploadingOS" class="pi pi-spin pi-spinner"></i>
                    </div>
                    <EvidenceGallery :files="form.evidenciaOS" :removable="osEditavel" @remove="removerImagemOS($event)" />
                    <small v-if="form.osPor" class="hint">Registrada por {{ form.osPor }} em {{ formatDate(form.osEm, true) }}</small>
                    <Button
                        v-if="osEditavel && osAlterada"
                        label="Salvar OS"
                        icon="pi pi-save"
                        size="small"
                        class="acceptButton"
                        :loading="salvandoOS"
                        :disabled="uploadingOS"
                        @click="salvarOS"
                    />
                </section>

                <section class="card after">
                    <div class="stepTitle">DEPOIS</div>
                    <div class="field">
                        <span class="infoTitle">O que foi feito <span v-if="editavel" class="req">*</span></span>
                        <Textarea v-if="editavel" v-model="form.comentarioDepois" rows="2" autoResize placeholder="Descreva o que foi feito para resolver o problema" />
                        <p v-else class="desc">{{ form.comentarioDepois || '—' }}</p>
                    </div>
                    <div v-if="editavel" class="inline">
                        <FileUpload
                            mode="basic"
                            :auto="true"
                            customUpload
                            multiple
                            accept="image/*"
                            :maxFileSize="15000000"
                            chooseLabel="Foto do depois *"
                            :disabled="uploading"
                            @uploader="onUpload"
                        />
                        <i v-if="uploading" class="pi pi-spin pi-spinner"></i>
                    </div>
                    <EvidenceGallery :files="form.evidenciaDepois" :removable="editavel" @remove="removerFotoDepois($event)" />
                </section>
            </div>

            <section v-if="podeAvaliar && reprovando" class="card">
                <div class="field">
                    <label>Motivo da reprovação *</label>
                    <Textarea v-model="motivo" rows="2" autoResize />
                </div>
            </section>

            <div v-if="form.status === 'Aguardando aprovação' && !podeAvaliar" class="banner warning">
                <i class="pi pi-clock"></i>
                <div>Tratada por {{ form.enviadoPor }} em {{ formatDate(form.enviadoEm, true) }} — aguardando aprovação da Qualidade (não bloqueia a embarcação).</div>
            </div>

            <details v-if="form.historico?.length" class="historico">
                <summary>Histórico ({{ form.historico.length }})</summary>
                <div v-for="(h, i) in historicoOrdenado" :key="i" class="histRow">
                    <span class="hint">{{ formatDate(h.em, true) }}</span> — <b>{{ h.porNome || h.por }}</b>: {{ h.acao }}
                    <div v-if="h.observacao" class="histObs">"{{ h.observacao }}"</div>
                </div>
            </details>
        </div>

        <template #footer>
            <Button label="Fechar" class="rejectButton" @click="close" />
            <template v-if="editavel">
                <Button label="Salvar rascunho" icon="pi pi-save" class="rejectButton" :loading="saving" @click="salvarRascunho" />
                <Button label="Marcar como tratada" icon="pi pi-check-square" class="acceptButton" :loading="saving" @click="enviarAprovacao" />
            </template>
            <template v-if="podeAvaliar">
                <Button
                    v-if="!reprovando"
                    label="Reprovar"
                    icon="pi pi-times"
                    class="dangerOutline"
                    @click="reprovando = true"
                />
                <Button
                    v-else
                    label="Confirmar reprovação"
                    icon="pi pi-times"
                    class="dangerButton"
                    :loading="saving"
                    @click="avaliar(false)"
                />
                <Button label="Aprovar" icon="pi pi-check" class="acceptButton" :loading="saving" @click="avaliar(true)" />
            </template>
        </template>
    </Dialog>

    <Dialog
        v-model:visible="dialogDirecionar"
        modal
        :draggable="false"
        header="Direcionar não conformidade"
        :style="{ width: '480px' }"
        :breakpoints="{ '575px': '95vw' }"
    >
        <div class="direcionar">
            <label>Para quem?</label>
            <Dropdown
                v-model="direcionarPara"
                :options="usuariosDirecionar"
                optionLabel="nome"
                dataKey="objectId"
                filter
                :filterFields="['nome', 'email', 'department']"
                :loading="carregandoUsuarios"
                placeholder="Busque por nome, e-mail ou departamento"
                emptyFilterMessage="Ninguém encontrado"
                style="width: 100%"
            >
                <template #option="{ option }">
                    <div>
                        <div><b>{{ option.department || 'Sem departamento' }}</b> · {{ option.nome }}</div>
                        <small class="hint">{{ option.email || 'Sem e-mail cadastrado' }}</small>
                    </div>
                </template>
            </Dropdown>
            <small v-if="direcionarPara && !direcionarPara.email" class="avisoEmail">
                {{ direcionarPara.nome }} não tem e-mail cadastrado e não será avisado(a).
            </small>
            <label>Observação (opcional)</label>
            <Textarea v-model="direcionarObs" rows="3" autoResize placeholder="Ex.: verificar na próxima parada em Itacoatiara" />
        </div>
        <template #footer>
            <Button label="Cancelar" class="rejectButton" @click="dialogDirecionar = false" />
            <Button label="Direcionar" icon="pi pi-send" class="acceptButton" :disabled="!direcionarPara" :loading="atribuindo" @click="confirmarDirecionar" />
        </template>
    </Dialog>
</template>

<style scoped>
.req {
    color: #dc2626;
}
.respCard {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
}
.respInfo {
    display: flex;
    align-items: center;
    gap: 12px;
}
.respNome {
    font-weight: bold;
    color: #1d4ed8;
}
.voce {
    font-weight: normal;
    font-style: italic;
}
.semResp {
    font-weight: bold;
    color: #ea580c;
}
.respAcoes {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}
.histObs {
    font-style: italic;
    color: #555;
    margin-left: 12px;
}
.direcionar {
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.avisoEmail {
    color: #c2410c;
}
.plan {
    display: flex;
    flex-direction: column;
    gap: 14px;
}
.infoSideMap {
    box-shadow: 10px 10px 16px -9px rgba(0, 0, 0, 0.2);
    border-radius: 10px;
    border: 1px solid rgb(230, 230, 230);
    display: flex;
    flex-wrap: wrap;
    gap: 24px;
    padding: 16px;
}
.infoBlock {
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.infoTitle {
    color: gray;
    font-size: 0.85rem;
}
.infoAnswer {
    font-weight: bolder;
}
.banner {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 10px 14px;
    border-radius: 8px;
}
.banner.danger { background: #fef2f2; color: #991b1b; }
.banner.success { background: #f0fdf4; color: #166534; }
.banner.warning { background: #fffbeb; color: #92400e; }
.grid3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
}
.card {
    border: 1px solid rgb(230, 230, 230);
    border-radius: 10px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.card.respCard {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
}
.card.before { border-top: 6px solid #ef4444; }
.card.os { border-top: 6px solid #3b82f6; }
.card.after { border-top: 6px solid #22c55e; }
.stepTitle {
    font-size: large;
    font-weight: bolder;
}
.field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.desc {
    margin: 0;
    white-space: pre-wrap;
}
.inline {
    display: flex;
    align-items: center;
    gap: 8px;
}
.historico summary {
    cursor: pointer;
    color: gray;
}
.histRow {
    font-size: 0.85rem;
    padding: 3px 0;
}
.hint {
    color: gray;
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
.dangerButton {
    background-color: #dc2626;
    border: none;
    color: white;
    font-weight: bold;
}
.dangerOutline {
    background: #fff;
    border: 1px solid #dc2626;
    color: #dc2626;
}
@media (max-width: 1100px) {
    .grid3 { grid-template-columns: 1fr; }
}
</style>
