// Relatório do checklist em PDF.
// Monta uma página formatada para A4 e abre a janela de impressão do navegador
// (destino "Salvar como PDF"). Não depende de biblioteca extra e as fotos do
// Back4app carregam normalmente.
import logoUrl from '../assets/qualifix_black.png';
import {
    criticidadeInfo,
    formatDate,
    formatDuracao,
    itemAvaliado,
    nomeUsuario,
    passoLabel,
    planoLabel,
    prazoInfo,
    valorLegivel,
} from './checklistUtils.js';

const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const isImagem = (f) => (f?.type || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp)(\?|$)/i.test(f?.url || '');

// ---------------------------------------------------------------- cores
const COR = {
    marca: '#222c56',
    verde: '#15803d',
    verdeFundo: '#f0fdf4',
    vermelho: '#b91c1c',
    vermelhoFundo: '#fef2f2',
    ambar: '#b45309',
    ambarFundo: '#fffbeb',
    azul: '#1d4ed8',
    azulFundo: '#eff6ff',
    cinza: '#6b7280',
    cinzaFundo: '#f3f4f6',
};
const COR_CRIT = { BAIXA: COR.azul, 'MÉDIA': COR.ambar, ALTA: COR.vermelho };

function corStatusExec(s) {
    if (/bloqueado/i.test(s || '')) return [COR.vermelho, COR.vermelhoFundo];
    if (/aguardando/i.test(s || '')) return [COR.ambar, COR.ambarFundo];
    if (/gestor|pend/i.test(s || '')) return [COR.azul, COR.azulFundo];
    if (/liberado/i.test(s || '')) return [COR.verde, COR.verdeFundo];
    return [COR.cinza, COR.cinzaFundo];
}
function corResultado(r) {
    return { Liberado: [COR.verde, COR.verdeFundo], 'Liberado com ressalvas': [COR.ambar, COR.ambarFundo], 'Crítico': [COR.vermelho, COR.vermelhoFundo] }[r] || [COR.cinza, COR.cinzaFundo];
}
function corStatusNC(s) {
    return { Aprovado: [COR.verde, COR.verdeFundo], 'Aguardando aprovação': [COR.ambar, COR.ambarFundo], Reprovado: [COR.vermelho, COR.vermelhoFundo], Aberto: [COR.vermelho, COR.vermelhoFundo] }[s] || [COR.cinza, COR.cinzaFundo];
}

const pill = (texto, [cor, fundo]) =>
    texto ? `<span class="pill" style="color:${cor};background:${fundo};border-color:${cor}33">${esc(texto)}</span>` : '';

function tagCrit(c) {
    const info = criticidadeInfo(c);
    if (!info.value) return '';
    return `<span class="crit" style="background:${COR_CRIT[info.label] || COR.cinza}">${esc(info.label)}</span>`;
}

// ---------------------------------------------------------------- fotos e assinaturas
function fotos(lista, comImagens, max = 4, classe = '') {
    const arquivos = (lista || []).filter((f) => f && f.url);
    if (!arquivos.length) return '';
    const imgs = arquivos.filter(isImagem);
    const outros = arquivos.filter((f) => !isImagem(f));
    if (!comImagens) {
        return `<div class="anexos">${arquivos.length} foto(s) anexada(s)</div>`;
    }
    let html = `<div class="fotos ${classe}">`;
    html += imgs.slice(0, max).map((f) => `<img src="${esc(f.url)}" alt="${esc(f.name)}" />`).join('');
    if (imgs.length > max) html += `<span class="mais">+${imgs.length - max}</span>`;
    html += '</div>';
    if (outros.length) html += `<div class="anexos">Anexos: ${outros.map((f) => esc(f.name)).join(', ')}</div>`;
    return html;
}

const listaAssinaturas = (v) => (Array.isArray(v) ? v : []).filter((a) => a && a.url);

function assinaturas(lista, comImagens) {
    const ass = listaAssinaturas(lista);
    if (!ass.length) return '';
    if (!comImagens) return ''; // o texto da resposta já traz os nomes
    return `<div class="assinaturas">${ass
        .map((a) => `<div class="ass"><img src="${esc(a.url)}" alt="Assinatura" /><span>${esc(a.nome)}</span></div>`)
        .join('')}</div>`;
}

// ---------------------------------------------------------------- respostas
function chipResposta(r) {
    if (r.tipo === 'conformidade') {
        if (r.valor === 'conforme') return pill('Conforme', [COR.verde, COR.verdeFundo]);
        if (r.valor === 'nao_conforme') return pill('Não conforme', [COR.vermelho, COR.vermelhoFundo]);
        if (r.valor === 'na') return pill('N/A', [COR.cinza, COR.cinzaFundo]);
    }
    const texto = valorLegivel(r);
    if (r.naoConforme) return pill(texto, [COR.vermelho, COR.vermelhoFundo]);
    if (itemAvaliado(r) && texto !== '-') return pill(texto, [COR.verde, COR.verdeFundo]);
    return `<span class="valor">${esc(texto)}</span>`;
}

function celulaResposta(r, comImagens) {
    if (!r) return '<td class="vazio">Não realizado</td>';
    let html = `<td class="${r.naoConforme ? 'nc' : ''}">`;
    html += `<div class="linhaResp">${chipResposta(r)}${r.planoId ? `<span class="ref">NC ${esc(planoLabel(r))}</span>` : ''}</div>`;
    if (r.obs) html += `<div class="obs">${esc(r.obs)}</div>`;
    html += fotos(r.evidencias, comImagens, 3);
    if (r.tipo === 'assinatura') html += assinaturas(r.valor, comImagens);
    html += '</td>';
    return html;
}

// ---------------------------------------------------------------- passos
function blocoPasso(n, nome, d, unico = false) {
    if (!d) {
        return `<div class="passo vazioPasso"><div class="passoTopo"><span class="passoNum">${n}</span><b>${nome}</b></div><div class="nada">Não realizado</div></div>`;
    }
    const nc = d.ncPorCriticidade || {};
    const [cor] = corResultado(d.resultado);
    return `
    <div class="passo" style="border-top-color:${cor}">
      <div class="passoTopo">${unico ? '' : `<span class="passoNum" style="background:${cor}">${n}</span>`}<b>${nome}</b>${pill(d.resultado, corResultado(d.resultado))}</div>
      <div class="kv">
        <span>Executado por</span><b>${esc(d.executadoPor)}</b>
        <span>Localidade</span><b>${esc(d.localidade)}</b>
        <span>Data / hora</span><b>${esc(formatDate(d.dataRealizacao || d.data, true))}</b>
        ${d.inicio ? `<span>Início / fim</span><b>${esc(formatDate(d.inicio, true))} → ${esc(formatDate(d.fim, true))}</b>
        <span>Tempo de execução</span><b>${esc(formatDuracao(d.duracaoSegundos))}</b>` : ''}
      </div>
      <div class="contagem">
        <div style="color:${COR.vermelho}"><b>${nc.alta || 0}</b><span>ALTA</span></div>
        <div style="color:${COR.ambar}"><b>${nc.media || 0}</b><span>MÉDIA</span></div>
        <div style="color:${COR.azul}"><b>${nc.baixa || 0}</b><span>BAIXA</span></div>
      </div>
      ${d.obs ? `<div class="obs"><b>Obs.:</b> ${esc(d.obs)}</div>` : ''}
    </div>`;
}

function resumoRespostas(respostas) {
    const avaliados = (respostas || []).filter((r) => itemAvaliado(r));
    const nc = avaliados.filter((r) => r.naoConforme).length;
    const na = avaliados.filter((r) => r.tipo === 'conformidade' && r.valor === 'na').length;
    return { total: (respostas || []).length, avaliados: avaliados.length, conformes: avaliados.length - nc - na, nc, na };
}

// ---------------------------------------------------------------- estilo
const ESTILO = `
  @page { size: A4; margin: 12mm 11mm 16mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  article + article { break-before: page; page-break-before: always; }
  body { font-family: "Segoe UI", Roboto, Arial, Helvetica, sans-serif; font-size: 10.5px; color: #1f2937; margin: 0; line-height: 1.35; }
  section { margin-top: 16px; }
  h2 { font-size: 12.5px; color: ${COR.marca}; margin: 0 0 8px; padding-left: 8px; border-left: 4px solid ${COR.marca}; text-transform: uppercase; letter-spacing: .4px; }

  /* cabeçalho */
  .cab { display: flex; align-items: stretch; border-radius: 10px; overflow: hidden; border: 1px solid #e5e7eb; }
  .cabLogo { background: #fff; padding: 10px 14px; display: flex; align-items: center; }
  .cabLogo img { height: 34px; }
  .cabTitulo { flex: 1; background: ${COR.marca}; color: #fff; padding: 10px 16px; display: flex; flex-direction: column; justify-content: center; }
  .cabTitulo small { opacity: .75; font-size: 9.5px; text-transform: uppercase; letter-spacing: .6px; }
  .cabTitulo h1 { margin: 2px 0 0; font-size: 17px; font-weight: 700; }
  .cabStatus { padding: 10px 16px; display: flex; flex-direction: column; justify-content: center; align-items: flex-end; min-width: 150px; }
  .cabStatus small { font-size: 9px; text-transform: uppercase; color: ${COR.cinza}; }
  .cabStatus b { font-size: 13px; }

  /* dados gerais */
  .info { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: #e5e7eb; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; margin-top: 10px; }
  .info div { background: #fff; padding: 7px 10px; }
  .info span { display: block; color: ${COR.cinza}; font-size: 9px; text-transform: uppercase; letter-spacing: .3px; }
  .info b { font-size: 11.5px; }

  /* indicadores */
  .kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 10px; }
  .kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 7px 10px; background: #fafafa; }
  .kpi b { display: block; font-size: 18px; line-height: 1.1; }
  .kpi span { font-size: 9px; color: ${COR.cinza}; text-transform: uppercase; }

  /* passos */
  .passos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .passo { border: 1px solid #e5e7eb; border-top: 4px solid ${COR.cinza}; border-radius: 8px; padding: 9px 11px; page-break-inside: avoid; }
  .vazioPasso { background: #f9fafb; border-top-color: #d1d5db; }
  .passoTopo { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; font-size: 12px; }
  .passoTopo .pill { margin-left: auto; }
  .passoNum { width: 20px; height: 20px; border-radius: 50%; background: #9ca3af; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 11px; }
  .kv { display: grid; grid-template-columns: max-content 1fr; gap: 3px 10px; }
  .kv span { color: ${COR.cinza}; }
  .kv4 { grid-template-columns: max-content 1fr max-content 1fr; }
  .contagem { display: flex; gap: 6px; margin-top: 8px; }
  .contagem div { flex: 1; text-align: center; border: 1px solid #e5e7eb; border-radius: 6px; padding: 3px 0; }
  .contagem b { display: block; font-size: 14px; }
  .contagem span { font-size: 8.5px; color: ${COR.cinza}; }
  .nada { color: #9ca3af; font-style: italic; }

  /* chips */
  .pill { display: inline-block; border: 1px solid; border-radius: 999px; padding: 1px 8px; font-size: 9.5px; font-weight: 700; white-space: nowrap; }
  .crit { display: inline-block; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 8.5px; font-weight: 700; letter-spacing: .3px; margin-top: 3px; }
  .ref { font-size: 9px; color: ${COR.cinza}; margin-left: 6px; }
  .valor { font-weight: 600; }

  /* tabela de respostas */
  table.resp { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
  .resp th { background: ${COR.marca}; color: #fff; font-size: 9.5px; text-transform: uppercase; letter-spacing: .3px; text-align: left; padding: 6px 8px; }
  .resp td { padding: 7px 8px; vertical-align: top; border-top: 1px solid #eef0f3; }
  .resp tbody tr:nth-child(even) td { background: #fafbfc; }
  .resp tr { page-break-inside: avoid; }
  .resp td.nc { background: ${COR.vermelhoFundo} !important; border-left: 3px solid ${COR.vermelho}; }
  .resp td.vazio { color: #9ca3af; font-style: italic; }
  .resp td.num { width: 28px; text-align: center; }
  .resp td.num span { display: inline-flex; width: 18px; height: 18px; border-radius: 50%; background: ${COR.cinzaFundo}; align-items: center; justify-content: center; font-weight: 700; font-size: 9px; }
  .resp td.item { width: 32%; }
  .itemLabel { font-weight: 600; }
  .linhaResp { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
  .obs { margin-top: 4px; color: #374151; }
  .anexos { margin-top: 4px; color: ${COR.cinza}; font-size: 9.5px; }

  /* fotos */
  .fotos { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
  .fotos img { width: 74px; height: 74px; object-fit: cover; border-radius: 5px; border: 1px solid #e5e7eb; }
  .fotos.grandes img { width: 100px; height: 100px; }
  .mais { align-self: center; color: ${COR.cinza}; font-size: 9.5px; }
  .assinaturas { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 5px; }
  .ass { display: flex; flex-direction: column; align-items: center; border: 1px solid #e5e7eb; border-radius: 6px; padding: 3px 6px; background: #fff; }
  .ass img { width: 110px; height: 44px; object-fit: contain; }
  .ass span { font-size: 9px; font-weight: 600; }

  /* não conformidades */
  .ncCard { border: 1px solid #e5e7eb; border-radius: 8px; padding: 9px 11px; margin-bottom: 8px; page-break-inside: avoid; }
  .ncTopo { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .ncNum { font-family: Consolas, monospace; font-weight: 700; font-size: 11.5px; color: ${COR.marca}; }
  .ncItem { font-weight: 700; flex: 1; }
  .ncTopo .crit { margin-top: 0; }
  .ncMeta { display: flex; gap: 14px; color: ${COR.cinza}; margin: 4px 0 6px; font-size: 9.5px; }
  .semResp { color: ${COR.ambar}; font-weight: 700; }
  .ncTexto div { margin-top: 3px; }
  .rot { display: inline-block; min-width: 92px; color: ${COR.cinza}; font-size: 9px; text-transform: uppercase; font-weight: 700; }
  .antesDepois { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 7px; }
  .adTitulo { font-size: 9px; font-weight: 700; letter-spacing: .5px; padding: 2px 6px; border-radius: 4px; display: inline-block; }
  .adTitulo.antes { background: ${COR.vermelhoFundo}; color: ${COR.vermelho}; }
  .adTitulo.depois { background: ${COR.verdeFundo}; color: ${COR.verde}; }
  .ncPessoas { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 7px; padding-top: 6px; border-top: 1px dashed #e5e7eb; color: ${COR.cinza}; font-size: 9px; }

  /* liberação */
  .callout { margin-top: 10px; border: 1px solid #bfdbfe; background: ${COR.azulFundo}; border-radius: 8px; padding: 9px 11px; }
  .calloutTitulo { font-weight: 700; color: ${COR.marca}; margin-bottom: 6px; display: flex; gap: 8px; align-items: center; }

  /* assinaturas */
  .assGrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .assCard { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px; text-align: center; page-break-inside: avoid; }
  .assCard img { width: 100%; height: 60px; object-fit: contain; border-bottom: 1px solid #9ca3af; margin-bottom: 4px; }
  .assLinha { height: 40px; border-bottom: 1px solid #9ca3af; margin-bottom: 4px; display: flex; align-items: flex-end; justify-content: center; }
  .assLinha span { font-size: 8.5px; color: #9ca3af; font-style: italic; padding-bottom: 2px; }
  .assCard b { display: block; }
  .assCard span { font-size: 9px; color: ${COR.cinza}; }

  /* histórico */
  ul.hist { list-style: none; margin: 0; padding: 0 0 0 10px; border-left: 2px solid #e5e7eb; }
  ul.hist li { position: relative; padding: 2px 0 4px 10px; display: flex; gap: 10px; }
  ul.hist li::before { content: ''; position: absolute; left: -15px; top: 6px; width: 8px; height: 8px; border-radius: 50%; background: ${COR.marca}; }
  .hData { color: ${COR.cinza}; white-space: nowrap; font-size: 9.5px; min-width: 92px; }

  h2 { break-after: avoid; page-break-after: avoid; }
  .keep { page-break-inside: avoid; break-inside: avoid; }
  ul.hist li { page-break-inside: avoid; }

  /* rodapé */
  .rodape { margin-top: 18px; display: flex; justify-content: space-between; color: #9ca3af; font-size: 8.5px; border-top: 1px solid #e5e7eb; padding-top: 4px; }
`;

// ---------------------------------------------------------------- relatório
/** Um relatório por checklist; com vários, cada um começa em uma página nova do mesmo PDF. */
export function montarRelatorioHtml(relatorios, { comImagens = true, usuario = null } = {}) {
    const primeiro = relatorios[0].execution;
    const titulo =
        relatorios.length === 1
            ? `Checklist ${primeiro.objeto || ''} ${formatDate(primeiro.dataChegada || primeiro.passo1?.data).replaceAll('/', '-')}`
            : `Checklists realizados (${relatorios.length}) ${formatDate(new Date()).replaceAll('/', '-')}`;
    return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><title>${esc(titulo)}</title>
<style>${ESTILO}</style></head>
<body>${relatorios.map((r) => `<article>${corpoRelatorio(r.execution, r.planos, { comImagens, usuario })}</article>`).join('')}</body></html>`;
}

function corpoRelatorio(execution, planos, { comImagens, usuario }) {
    const e = execution;
    const p1 = e.passo1 || {};
    const p2 = e.passo2 || null;
    const unico = !!e.unico; // Checklist Único: sem coluna nem bloco do passo 2
    const lp = e.liberacaoPendencia;
    const mapaP2 = Object.fromEntries((p2?.respostas || []).map((r) => [r.id, r]));
    const geradoEm = formatDate(new Date(), true);
    const lista = planos || [];
    const r1 = resumoRespostas(p1.respostas);
    const r2 = resumoRespostas(p2?.respostas);

    // ---- respostas item a item
    const linhas = (p1.respostas || [])
        .map(
            (r, i) => `
        <tr>
          <td class="num"><span>${i + 1}</span></td>
          <td class="item"><div class="itemLabel">${esc(r.label)}</div>${itemAvaliado(r) ? tagCrit(r.criticidade) : ''}</td>
          ${celulaResposta(r, comImagens)}
          ${unico ? '' : p2 ? celulaResposta(mapaP2[r.id], comImagens) : '<td class="vazio">—</td>'}
        </tr>`
        )
        .join('');

    // ---- assinaturas coletadas (bloco final)
    const blocosAss = [];
    for (const [n, d] of [[1, p1], [2, p2]]) {
        for (const r of d?.respostas || []) {
            const ass = listaAssinaturas(r.valor);
            if (r.tipo === 'assinatura' && ass.length) blocosAss.push({ passo: n, label: r.label, ass });
        }
    }
    const secaoAssinaturas = blocosAss.length
        ? `<section class="keep"><h2>Assinaturas</h2><div class="assGrid">${blocosAss
              .map((b) =>
                  b.ass
                      .map(
                          (a) => `
            <div class="assCard">
              ${comImagens ? `<img src="${esc(a.url)}" alt="Assinatura" />` : '<div class="assLinha"><span>assinatura registrada no sistema</span></div>'}
              <b>${esc(a.nome)}</b>
              <span>${esc(b.label)}${unico ? '' : ` · Passo ${b.passo}`}${a.em ? ` · ${esc(formatDate(a.em, true))}` : ''}</span>
            </div>`
                      )
                      .join('')
              )
              .join('')}</div></section>`
        : '';

    // ---- não conformidades
    const ncsHtml = lista
        .map((p) => {
            const prazo = prazoInfo(p);
            return `
      <div class="ncCard">
        <div class="ncTopo">
          <span class="ncNum">${esc(planoLabel(p))}</span>
          <span class="ncItem">${esc(p.itemLabel)}</span>
          ${tagCrit(p.criticidade)}
          ${pill(p.status, corStatusNC(p.status))}
        </div>
        <div class="ncMeta">
          <span>${esc(passoLabel(p, p.passo))}</span>
          ${prazo ? `<span>${esc(prazo.texto)}</span>` : ''}
          ${p.numeroOS ? `<span>OS nº <b>${esc(p.numeroOS)}</b></span>` : ''}
          ${p.responsavelNome ? `<span>Responsável: <b>${esc(p.responsavelNome)}</b></span>` : '<span class="semResp">Sem responsável</span>'}
        </div>
        <div class="ncTexto">
          <div><span class="rot">Problema</span>${esc(p.descricaoProblema || p.respostaDada || '-')}</div>
          ${p.comentarioDepois ? `<div><span class="rot">O que foi feito</span>${esc(p.comentarioDepois)}</div>` : ''}
          ${p.status === 'Reprovado' && p.motivoReprovacao ? `<div><span class="rot" style="color:${COR.vermelho}">Reprovada</span>${esc(p.motivoReprovacao)}</div>` : ''}
        </div>
        ${
            comImagens
                ? `<div class="antesDepois">
            <div><div class="adTitulo antes">ANTES</div>${fotos(p.evidenciaAntes, true, 3, 'grandes') || '<span class="nada">Sem fotos</span>'}</div>
            <div><div class="adTitulo depois">DEPOIS</div>${fotos(p.evidenciaDepois, true, 3, 'grandes') || '<span class="nada">Ainda não tratada</span>'}</div>
          </div>`
                : `<div class="anexos">Fotos: antes ${(p.evidenciaAntes || []).length} · depois ${(p.evidenciaDepois || []).length}</div>`
        }
        ${(p.evidenciaOS || []).length ? `<div><span class="rot">Imagem da OS</span>${fotos(p.evidenciaOS, comImagens, 3, 'grandes')}</div>` : ''}
        <div class="ncPessoas">
          ${p.abertoPor ? `<span>Aberta por ${esc(p.abertoPor)} em ${esc(formatDate(p.createdAt, true))}</span>` : ''}
          ${p.enviadoPor ? `<span>Tratada por ${esc(p.enviadoPor)} em ${esc(formatDate(p.enviadoEm, true))}</span>` : ''}
          ${p.aprovadoPor ? `<span>Aprovada por ${esc(p.aprovadoPor)} em ${esc(formatDate(p.aprovadoEm, true))}</span>` : ''}
        </div>
      </div>`;
        });

    // ---- histórico
    const historico = (e.historico || [])
        .map((h) => `<li><span class="hData">${esc(formatDate(h.em, true))}</span><span class="hTexto"><b>${esc(h.porNome || h.por)}</b> — ${esc(h.acao)}</span></li>`)
        .join('');

    // ---- liberação pelo gestor
    const liberacao =
        lp && lp.status !== 'Cancelada'
            ? `<div class="callout">
        <div class="calloutTitulo">Liberação pelo gestor ${pill(lp.status, lp.status === 'Recusada' ? [COR.vermelho, COR.vermelhoFundo] : lp.status === 'Assinada' ? [COR.azul, COR.azulFundo] : [COR.ambar, COR.ambarFundo])}</div>
        <div class="kv kv4">
          <span>Gestor</span><b>${esc(lp.gestorNome)} (${esc(lp.gestorEmail)})</b>
          <span>Bloqueado no</span><b>${esc(passoLabel(e, lp.passo))}${!unico && Number(lp.passo) === 1 && lp.status === 'Assinada' ? ' — passo 2 feito normalmente' : ''}</b>
          <span>Solicitado por</span><b>${esc(lp.solicitadoPor)} em ${esc(formatDate(lp.solicitadoEm, true))}</b>
          ${lp.assinadoPor ? `<span>Assinado por</span><b>${esc(lp.assinadoPor)} em ${esc(formatDate(lp.assinadoEm, true))}</b>` : ''}
          ${lp.motivoRecusa ? `<span>Recusado</span><b>${esc(lp.motivoRecusa)}</b>` : ''}
        </div>
        <div class="obs"><b>Justificativa:</b> ${esc(lp.justificativa)}</div>
      </div>`
            : '';

    const [corSt, fundoSt] = corStatusExec(e.status);
    const totalNC = { alta: 0, media: 0, baixa: 0 };
    for (const p of lista) {
        const c = criticidadeInfo(p.criticidade).value;
        if (totalNC[c] !== undefined) totalNC[c]++;
    }
    const abertas = lista.filter((p) => p.status !== 'Aprovado').length;

    return `<div class="cab">
    <div class="cabLogo"><img src="${esc(new URL(logoUrl, window.location.href).href)}" alt="Qualifix" /></div>
    <div class="cabTitulo">
      <small>Relatório de checklist${comImagens ? '' : ' · versão sem imagens'}</small>
      <h1>${esc(e.templateName)}</h1>
    </div>
    <div class="cabStatus" style="background:${fundoSt};color:${corSt}"><small>Status</small><b>${esc(e.status)}</b></div>
  </div>

  <div class="info">
    <div><span>Embarcação / Objeto</span><b>${esc(e.objeto)}</b></div>
    ${
        unico
            ? `<div><span>Realizado em</span><b>${esc(formatDate(e.dataChegada || p1.data, true))}</b></div>
    <div><span>Executado por</span><b>${esc(p1.executadoPor || '-')}</b></div>`
            : `<div><span>Chegada (passo 1)</span><b>${esc(formatDate(e.dataChegada || p1.data, true))}</b></div>
    <div><span>Saída (passo 2)</span><b>${esc(formatDate(e.dataSaida || p2?.data, true))}</b></div>`
    }
    <div><span>Localidade</span><b>${esc(p2?.localidade || p1.localidade || '-')}</b></div>
    <div><span>Liberado em</span><b>${esc(formatDate(e.dataLiberacao, true))}</b></div>
    <div><span>Gerado em</span><b>${esc(geradoEm)}</b></div>
  </div>

  <div class="kpis">
    <div class="kpi"><b>${r1.total}</b><span>Itens</span></div>
    <div class="kpi" style="color:${COR.verde}"><b>${r2.avaliados ? r2.conformes : r1.conformes}</b><span>Conformes ${unico ? '' : r2.avaliados ? '(passo 2)' : '(passo 1)'}</span></div>
    <div class="kpi" style="color:${COR.vermelho}"><b>${totalNC.alta}</b><span>NC ALTA</span></div>
    <div class="kpi" style="color:${COR.ambar}"><b>${totalNC.media}</b><span>NC MÉDIA</span></div>
    <div class="kpi" style="color:${COR.azul}"><b>${totalNC.baixa}</b><span>NC BAIXA</span></div>
  </div>

  ${liberacao}

  <section>
    <h2>${unico ? 'Execução' : 'Passos'}</h2>
    <div class="passos"${unico ? ' style="grid-template-columns:1fr"' : ''}>${unico ? blocoPasso(1, 'Checklist único', e.passo1, true) : blocoPasso(1, 'Chegada', e.passo1) + blocoPasso(2, 'Saída', p2)}</div>
  </section>

  <section>
    <h2>Respostas</h2>
    <table class="resp">
      <thead><tr><th>#</th><th>Item</th>${unico ? '<th>Resposta</th>' : '<th>Passo 1 — Chegada</th><th>Passo 2 — Saída</th>'}</tr></thead>
      <tbody>${linhas}</tbody>
    </table>
  </section>

  <section>
    <div class="keep">
      <h2>Não conformidades (${lista.length}${lista.length ? ` · ${abertas} em aberto` : ''})</h2>
      ${ncsHtml[0] || '<div class="nada">Nenhuma não conformidade registrada.</div>'}
    </div>
    ${ncsHtml.slice(1).join('')}
  </section>

  ${secaoAssinaturas}

  ${historico ? `<section><h2>Histórico</h2><ul class="hist">${historico}</ul></section>` : ''}

  <div class="rodape">
    <span>Qualifix · ${esc(e.templateName)} · ${esc(e.objeto)}</span>
    <span>${usuario ? `Exportado por ${esc(nomeUsuario(usuario))} em ` : 'Gerado em '}${esc(geradoEm)}</span>
  </div>`;
}

/** Abre a impressão do relatório (destino "Salvar como PDF"). Espera as fotos carregarem. */
export async function imprimirRelatorio(html) {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    const imgs = Array.from(doc.images);
    await Promise.race([
        Promise.all(
            imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((ok) => { img.onload = ok; img.onerror = ok; })))
        ),
        new Promise((ok) => setTimeout(ok, Math.min(120000, Math.max(20000, imgs.length * 500)))), // não espera para sempre por uma foto lenta
    ]);

    // o nome sugerido do PDF é o título da página
    const tituloOriginal = document.title;
    document.title = doc.title;
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    document.title = tituloOriginal;
    setTimeout(() => iframe.remove(), 60000);
}
