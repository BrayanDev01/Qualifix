<script>
/**
 * Coleta de assinaturas: nome de quem assina + desenho com o dedo/mouse.
 * v-model = lista [{ nome, url, name, type, em }]
 */
import { apiError, uploadFile } from '../../services/checklistApi.js';
import VisualizadorImagem from './VisualizadorImagem.vue';

export default {
    components: { VisualizadorImagem },
    props: {
        modelValue: { type: Array, default: () => [] },
        disabled: { type: Boolean, default: false },
    },
    emits: ['update:modelValue', 'removida'],
    data() {
        return {
            nome: '',
            desenhando: false,
            temTraco: false,
            enviando: false,
            ultimo: null,
            aberta: null, // assinatura em tela cheia
        };
    },
    computed: {
        lista() {
            return Array.isArray(this.modelValue) ? this.modelValue : [];
        },
        imagens() {
            return this.lista.map((a) => ({ src: a.url, titulo: `Assinatura de ${a.nome}` }));
        },
    },
    mounted() {
        this.prepararCanvas();
        window.addEventListener('resize', this.prepararCanvas);
    },
    beforeUnmount() {
        window.removeEventListener('resize', this.prepararCanvas);
    },
    methods: {
        prepararCanvas() {
            const c = this.$refs.canvas;
            if (!c) return;
            const ratio = window.devicePixelRatio || 1;
            const largura = c.clientWidth || 400;
            const altura = c.clientHeight || 160;
            c.width = largura * ratio;
            c.height = altura * ratio;
            const ctx = c.getContext('2d');
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#111827';
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, largura, altura);
            this.temTraco = false;
        },
        ponto(e) {
            const r = this.$refs.canvas.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
        },
        inicio(e) {
            if (this.disabled || this.enviando) return;
            e.preventDefault();
            const c = this.$refs.canvas;
            const ratio = window.devicePixelRatio || 1;
            // o quadro pode ter sido montado escondido (diálogo abrindo): ajusta o tamanho antes do 1º traço
            if (!this.temTraco && Math.abs(c.width / ratio - c.clientWidth) > 2) this.prepararCanvas();
            c.setPointerCapture?.(e.pointerId);
            this.desenhando = true;
            this.ultimo = this.ponto(e);
            const ctx = this.$refs.canvas.getContext('2d');
            ctx.beginPath();
            ctx.arc(this.ultimo.x, this.ultimo.y, 1, 0, Math.PI * 2);
            ctx.fillStyle = '#111827';
            ctx.fill();
            this.temTraco = true;
        },
        mover(e) {
            if (!this.desenhando) return;
            e.preventDefault();
            const p = this.ponto(e);
            const ctx = this.$refs.canvas.getContext('2d');
            ctx.beginPath();
            ctx.moveTo(this.ultimo.x, this.ultimo.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            this.ultimo = p;
        },
        fim() {
            this.desenhando = false;
        },
        limpar() {
            this.prepararCanvas();
        },
        async adicionar() {
            if (!this.nome.trim()) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: 'Informe o nome de quem está assinando.', life: 3500 });
                return;
            }
            if (!this.temTraco) {
                this.$toast.add({ severity: 'warn', summary: 'Atenção', detail: 'Faça a assinatura no quadro.', life: 3500 });
                return;
            }
            this.enviando = true;
            try {
                const blob = await new Promise((res) => this.$refs.canvas.toBlob(res, 'image/png'));
                const arquivo = new File([blob], `assinatura_${Date.now()}.png`, { type: 'image/png' });
                const up = await uploadFile(arquivo);
                const nova = { nome: this.nome.trim(), url: up.url, name: up.name, type: 'image/png', em: new Date().toISOString() };
                this.$emit('update:modelValue', [...this.lista, nova]);
                this.nome = '';
                this.limpar();
            } catch (error) {
                console.log(error);
                this.$toast.add({ severity: 'error', summary: 'Erro', detail: apiError(error, 'Falha ao enviar a assinatura'), life: 4500 });
            } finally {
                this.enviando = false;
            }
        },
        remover(i) {
            const l = [...this.lista];
            const [removida] = l.splice(i, 1);
            this.$emit('update:modelValue', l);
            this.$emit('removida', removida);
        },
        dataHora(v) {
            return v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
        },
    },
};
</script>

<template>
    <div class="assinaturas">
        <div v-if="lista.length" class="coletadas">
            <div v-for="(a, i) in lista" :key="a.url" class="assinatura">
                <img :src="a.url" :alt="`Assinatura de ${a.nome}`" title="Ver em tela cheia" style="cursor: zoom-in" @click="aberta = i" />
                <div class="assNome">{{ a.nome }}</div>
                <small class="hint">{{ dataHora(a.em) }}</small>
                <button v-if="!disabled" type="button" class="removeBtn" title="Remover" @click="remover(i)">
                    <i class="pi pi-times"></i>
                </button>
            </div>
            <VisualizadorImagem v-model:indice="aberta" :imagens="imagens" />
        </div>

        <div v-if="!disabled" class="nova">
            <InputText v-model="nome" placeholder="Nome de quem vai assinar *" :disabled="enviando" />
            <canvas
                ref="canvas"
                class="quadro"
                @pointerdown="inicio"
                @pointermove="mover"
                @pointerup="fim"
                @pointerleave="fim"
                @pointercancel="fim"
            ></canvas>
            <small class="hint">Assine dentro do quadro com o dedo, a caneta ou o mouse.</small>
            <div class="acoes">
                <Button label="Limpar" icon="pi pi-eraser" class="rejectButton" size="small" :disabled="enviando" @click="limpar" />
                <Button label="Adicionar assinatura" icon="pi pi-check" class="acceptButton" size="small" :loading="enviando" @click="adicionar" />
            </div>
        </div>
    </div>
</template>

<style scoped>
.assinaturas {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.coletadas {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
}
.assinatura {
    position: relative;
    width: 200px;
    border: 1px solid rgb(220, 220, 220);
    border-radius: 8px;
    padding: 6px;
    background: #fff;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
}
.assinatura img {
    width: 100%;
    height: 80px;
    object-fit: contain;
}
.assNome {
    font-weight: bold;
    font-size: 0.85rem;
    text-align: center;
}
.nova {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 520px;
}
.quadro {
    width: 100%;
    height: 160px;
    border: 2px dashed #cbd5e1;
    border-radius: 8px;
    background: #fff;
    touch-action: none;
    cursor: crosshair;
}
.acoes {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}
.hint {
    color: gray;
}
.removeBtn {
    position: absolute;
    top: 3px;
    right: 3px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: none;
    background: rgba(0, 0, 0, 0.6);
    color: white;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.7rem;
}
</style>
