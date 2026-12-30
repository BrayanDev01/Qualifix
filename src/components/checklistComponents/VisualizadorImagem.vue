<script>
// Mostra uma foto em tela cheia, por cima de qualquer diálogo. Clicar na foto amplia; com mais de uma, dá para passar.
// Uso: <VisualizadorImagem v-model:indice="aberta" :imagens="[{ src, titulo }]" />   (indice null = fechado)
export default {
    name: 'VisualizadorImagem',
    props: {
        imagens: { type: Array, default: () => [] },
        indice: { type: Number, default: null },
    },
    emits: ['update:indice'],
    data() {
        return { ampliada: false };
    },
    computed: {
        atual() {
            return this.indice === null ? null : this.imagens[this.indice] || null;
        },
    },
    watch: {
        indice() {
            this.ampliada = false;
        },
        atual: {
            immediate: true,
            handler(v, antes) {
                if (!!v === !!antes) return;
                // fase de captura: o ESC fecha só a foto, não o diálogo que está atrás dela
                if (v) window.addEventListener('keydown', this.aoTeclar, true);
                else window.removeEventListener('keydown', this.aoTeclar, true);
            },
        },
    },
    beforeUnmount() {
        window.removeEventListener('keydown', this.aoTeclar, true);
    },
    methods: {
        fechar() {
            this.$emit('update:indice', null);
        },
        passar(passo) {
            const n = this.imagens.length;
            this.$emit('update:indice', (this.indice + passo + n) % n);
        },
        aoTeclar(e) {
            const acao = { Escape: this.fechar, ArrowLeft: () => this.passar(-1), ArrowRight: () => this.passar(1) }[e.key];
            if (!acao) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            acao();
        },
        /** amplia mantendo no centro o ponto clicado */
        alternarZoom(e) {
            const r = e.target.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width;
            const y = (e.clientY - r.top) / r.height;
            this.ampliada = !this.ampliada;
            if (!this.ampliada) return;
            this.$nextTick(() => {
                const p = this.$refs.palco;
                if (!p) return;
                p.scrollLeft = p.scrollWidth * x - p.clientWidth / 2;
                p.scrollTop = p.scrollHeight * y - p.clientHeight / 2;
            });
        },
    },
};
</script>

<template>
    <Teleport to="body">
        <div v-if="atual" class="visor" role="dialog" aria-modal="true" aria-label="Foto em tela cheia">
            <div class="visorTopo">
                <span class="visorTitulo">{{ atual.titulo }}</span>
                <span v-if="imagens.length > 1">{{ indice + 1 }} de {{ imagens.length }}</span>
                <button type="button" class="visorBotao" aria-label="Fechar" @click="fechar"><i class="pi pi-times"></i></button>
            </div>
            <div ref="palco" class="visorPalco" @click.self="fechar">
                <img
                    :key="atual.src"
                    :src="atual.src"
                    :alt="atual.titulo || 'Foto'"
                    :class="{ ampliada }"
                    :title="ampliada ? 'Clique para reduzir' : 'Clique para ampliar'"
                    @click="alternarZoom"
                />
            </div>
            <template v-if="imagens.length > 1">
                <button type="button" class="visorBotao visorAnterior" aria-label="Foto anterior" @click="passar(-1)"><i class="pi pi-chevron-left"></i></button>
                <button type="button" class="visorBotao visorProxima" aria-label="Próxima foto" @click="passar(1)"><i class="pi pi-chevron-right"></i></button>
            </template>
        </div>
    </Teleport>
</template>

<style scoped>
.visor {
    position: fixed;
    inset: 0;
    z-index: 20000;
    display: flex;
    flex-direction: column;
    background: rgba(0, 0, 0, 0.94);
    color: #fff;
}
.visorTopo {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    padding-top: max(8px, env(safe-area-inset-top));
}
.visorTitulo {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.visorPalco {
    flex: 1;
    min-height: 0;
    display: flex;
    overflow: auto;
}
.visorPalco img {
    display: block;
    margin: auto;
    max-width: 100%;
    max-height: 100%;
    background: #fff;
    cursor: zoom-in;
}
.visorPalco img.ampliada {
    max-width: none;
    max-height: none;
    width: 250%;
    flex-shrink: 0;
    cursor: zoom-out;
}
.visorBotao {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.18);
    color: #fff;
    font-size: 1.1rem;
    cursor: pointer;
}
.visorBotao:hover {
    background: rgba(255, 255, 255, 0.32);
}
.visorAnterior,
.visorProxima {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    background: rgba(0, 0, 0, 0.55);
}
.visorAnterior { left: 12px; }
.visorProxima { right: 12px; }
</style>
