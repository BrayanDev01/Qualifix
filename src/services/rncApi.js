import { callFunction, get } from './checklistApi.js';

/** Usuários que podem receber uma não conformidade: [{ objectId, nome, email, department }] */
export const listarUsuarios = () => callFunction('rncListarUsuarios');

/** Sem userId → o usuário logado assume. Com userId → direciona e envia e-mail. */
export const atribuirResponsavel = (anomalyId, userId = null, observacao = '') =>
    callFunction('rncAtribuirResponsavel', { anomalyId, userId, observacao });

export const registrarCriacao = (anomalyId) => callFunction('rncRegistrarCriacao', { anomalyId });

/** Lê só os campos de responsável e histórico (sempre atualizados do servidor). */
export const lerResponsavel = (anomalyId) =>
    get('Anomalies', anomalyId, { keys: 'responsavel,responsavelNome,responsavelEmail,responsavelDesde,historico' });
