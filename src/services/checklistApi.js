import axios from 'axios';

const BASE = import.meta.env.VITE_URL_API;

function sessionHeader() {
    const user = JSON.parse(localStorage.getItem('loggedUser') || 'null');
    return user?.sessionToken ? { 'X-Parse-Session-Token': user.sessionToken } : {};
}

function headers(extra = {}) {
    return {
        'X-Parse-REST-API-Key': `${import.meta.env.VITE_XPARSE_REST_API_KEY}`,
        'X-Parse-Application-Id': `${import.meta.env.VITE_XPARSE_APP_ID}`,
        ...extra,
    };
}

export const pointer = (className, objectId) => ({ __type: 'Pointer', className, objectId });

export async function list(className, params = {}) {
    const { data } = await axios.get(`${BASE}classes/${className}`, {
        params: { order: '-createdAt', limit: 1000, ...params },
        headers: headers(),
    });
    return data.results;
}

export async function count(className, where = {}) {
    const { data } = await axios.get(`${BASE}classes/${className}`, {
        params: { where: JSON.stringify(where), count: 1, limit: 0 },
        headers: headers(),
    });
    return data.count;
}

export async function get(className, id, params = {}) {
    const { data } = await axios.get(`${BASE}classes/${className}/${id}`, { params, headers: headers() });
    return data;
}

export async function create(className, body) {
    const { data } = await axios.post(`${BASE}classes/${className}`, body, { headers: headers() });
    return data;
}

export async function update(className, id, body) {
    const { data } = await axios.put(`${BASE}classes/${className}/${id}`, body, { headers: headers() });
    return data;
}

export async function remove(className, id) {
    const { data } = await axios.delete(`${BASE}classes/${className}/${id}`, { headers: headers() });
    return data;
}

/** Chama uma Cloud Function do Back4app com a sessão do usuário logado. */
export async function callFunction(name, params = {}) {
    const { data } = await axios.post(`${BASE}functions/${name}`, params, {
        headers: headers({ 'Content-Type': 'application/json', ...sessionHeader() }),
    });
    return data.result;
}

/** Mensagem de erro legível vinda do Parse/axios. */
export function apiError(error, fallback = 'Erro inesperado') {
    const code = error?.response?.data?.code;
    if (code === 209) return 'Sua sessão expirou. Saia e faça login novamente.';
    return error?.response?.data?.error || error?.message || fallback;
}

// ---------- Arquivos (fotos e assinaturas) ----------
// Mesma rota usada pelo app: nenhum arquivo do checklist vai para o Parse Files, no Back4app fica só o link.
const UPLOAD_URL = 'https://connectapi.3nf.com.br/uploadQualidade';

/** Envia um arquivo (multipart, campo "files") e devolve { name, url, type, uploadedAt }. */
export async function uploadFile(file) {
    const safeName = file.name
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_');
    const unico = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;

    const formData = new FormData();
    formData.append('files', new File([file], unico, { type: file.type || 'application/octet-stream' }));

    // sem os headers do Parse: as chaves e a sessão não devem ir para esta API
    const { data } = await axios.post(UPLOAD_URL, formData, { timeout: 120000 });

    const enviado = [].concat(data?.files ?? data)[0];
    const url = typeof enviado === 'string' ? enviado : enviado?.location || enviado?.url;
    if (!/^https?:\/\//i.test(url || '')) throw new Error('O upload terminou, mas a API não devolveu o link do arquivo.');

    return { name: file.name, url, type: file.type || '', uploadedAt: new Date().toISOString() };
}

/** Arquivo antigo, enviado quando o checklist ainda usava o Parse Files (continua abrindo, mas não é apagado por aqui). */
const ehParseFiles = (url) => /^https?:\/\/parsefiles\.back4app\.com\//i.test(url || '');

/** Apaga o arquivo do servidor. Se falhar, só avisa: a remoção na tela não é interrompida. */
export async function deleteFile(url, toast) {
    if (!url || ehParseFiles(url)) return;
    try {
        await axios.delete(UPLOAD_URL, { data: { fileUrl: url } });
    } catch (error) {
        console.log(error);
        toast?.add({ severity: 'warn', summary: 'Atenção', detail: 'O arquivo foi removido da tela, mas não foi apagado do servidor.', life: 5000 });
    }
}
