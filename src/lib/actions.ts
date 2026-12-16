'use server';

import crypto from 'crypto';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from './supabase/server';
import { createAdminSupabaseClient } from './supabase/admin';
import {
  registerSchema,
  updateProfileSchema,
  opportunitySchema,
  contactSchema,
  withdrawalRequestSchema,
  commissionRateSchema,
  rejectWithdrawalSchema,
  testWalletCreditSchema,
  reviewCandidateVerificationSchema
} from './validations';
import { normalizeLocale, type Locale } from './i18n';

function buildOperationIdempotencyKey(
  prefix: string,
  parts: Array<string | number>,
  operationRef?: string
): string {
  // Chave determinística baseada na intenção e referência explícita da operação (sem depender de relógio / janela temporal).
  // Retries da mesma operação com os mesmos parâmetros reutilizam exatamente a mesma chave.
  // Uma nova operação legítima com os mesmos valores utiliza uma referência distinta (operationRef).
  const normalizedRef = String(operationRef || 'op_primary').trim().toLowerCase() || 'op_primary';
  const raw = [prefix, ...parts.map((p) => String(p).trim().toLowerCase()), `ref:${normalizedRef}`].join('|');
  const digest = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
  return `${prefix}_${digest}`;
}

function parseArray(input: string): string[] {
  return input
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function registerCandidate(formData: FormData) {
  const raw = {
    nome_completo: String(formData.get('nome_completo') || ''),
    email: String(formData.get('email') || ''),
    password: String(formData.get('password') || ''),
    data_nascimento: String(formData.get('data_nascimento') || ''),
    confirmacao_maioridade: formData.get('confirmacao_maioridade') === 'on',
    documento_verificacao_ref: String(formData.get('documento_verificacao_ref') || ''),
    whatsapp: String(formData.get('whatsapp') || ''),
    pais: String(formData.get('pais') || ''),
    cidade: String(formData.get('cidade') || ''),
    competencias: String(formData.get('competencias') || ''),
    experiencia: String(formData.get('experiencia') || ''),
    area_pretendida: String(formData.get('area_pretendida') || ''),
    disponibilidade: String(formData.get('disponibilidade') || ''),
    consentimento_dados: formData.get('consentimento_dados') === 'on',
    website_honeypot: String(formData.get('website_honeypot') || '')
  };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.errors[0].message };
  }

  const supabase = await createServerSupabaseClient();

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password
  });

  if (authError || !authData.user) {
    return { error: authError?.message || 'Não foi possível criar a conta. Verifica os dados.' };
  }

  const adminClient = createAdminSupabaseClient();
  const { error: profileError } = await adminClient.from('profiles').insert({
    id: authData.user.id,
    nome_completo: parsed.data.nome_completo,
    email: parsed.data.email,
    data_nascimento: parsed.data.data_nascimento,
    maioridade_confirmada: true,
    documento_verificacao_ref: parsed.data.documento_verificacao_ref || null,
    verificacao_estado: 'pendente_analise',
    conta_ativada: false,
    whatsapp: parsed.data.whatsapp || null,
    pais: parsed.data.pais,
    cidade: parsed.data.cidade,
    competencias: parseArray(parsed.data.competencias),
    experiencia: parsed.data.experiencia || null,
    area_pretendida: parsed.data.area_pretendida,
    disponibilidade: parsed.data.disponibilidade,
    consentimento_dados: true,
    role: 'candidate'
  });

  if (profileError) {
    await adminClient.auth.admin.deleteUser(authData.user.id);
    return { error: 'Erro ao guardar o perfil profissional. Tenta novamente.' };
  }

  redirect('/painel');
}

export async function loginUser(formData: FormData) {
  const email = String(formData.get('email') || '').trim();
  const password = String(formData.get('password') || '');

  if (!email || !password) {
    return { error: 'Preenche o email e a palavra-passe.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    return { error: 'Credenciais inválidas ou conta bloqueada temporariamente por excesso de tentativas.' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single();

  if (profile?.role === 'admin') {
    redirect('/admin');
  }
  redirect('/painel');
}

export async function logoutUser() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  redirect('/');
}

export async function updateCandidateProfile(formData: FormData) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Sessão expirada.' };

  const raw = {
    nome_completo: String(formData.get('nome_completo') || ''),
    whatsapp: String(formData.get('whatsapp') || ''),
    pais: String(formData.get('pais') || ''),
    cidade: String(formData.get('cidade') || ''),
    competencias: String(formData.get('competencias') || ''),
    experiencia: String(formData.get('experiencia') || ''),
    area_pretendida: String(formData.get('area_pretendida') || ''),
    disponibilidade: String(formData.get('disponibilidade') || '')
  };

  const parsed = updateProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.errors[0].message };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      nome_completo: parsed.data.nome_completo,
      whatsapp: parsed.data.whatsapp || null,
      pais: parsed.data.pais,
      cidade: parsed.data.cidade,
      competencias: parseArray(parsed.data.competencias),
      experiencia: parsed.data.experiencia || null,
      area_pretendida: parsed.data.area_pretendida,
      disponibilidade: parsed.data.disponibilidade,
      updated_at: new Date().toISOString()
    })
    .eq('id', user.id);

  if (error) return { error: 'Não foi possível atualizar o perfil.' };

  revalidatePath('/painel');
  return { success: 'Perfil atualizado com sucesso.' };
}

export async function applyToOpportunity(opportunityId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { error } = await supabase.from('applications').insert({
    candidate_id: user.id,
    opportunity_id: opportunityId,
    estado: 'pendente'
  });

  if (error) {
    if (error.code === '23505') {
      return { error: 'Já submeteste candidatura para esta oportunidade.' };
    }
    return { error: 'Não foi possível submeter a candidatura.' };
  }

  revalidatePath('/oportunidades');
  revalidatePath('/painel');
  return { success: 'Candidatura registada com sucesso!' };
}

export async function deleteOwnAccount() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Não autenticado.' };

  const adminClient = createAdminSupabaseClient();
  const { error } = await adminClient.auth.admin.deleteUser(user.id);

  if (error) {
    return { error: 'Erro ao eliminar a conta. Contacta o suporte oficial.' };
  }

  await supabase.auth.signOut();
  redirect('/');
}

export async function submitContactMessage(formData: FormData) {
  const raw = {
    nome: String(formData.get('nome') || ''),
    email: String(formData.get('email') || ''),
    assunto: String(formData.get('assunto') || ''),
    mensagem: String(formData.get('mensagem') || ''),
    website_honeypot: String(formData.get('website_honeypot') || '')
  };

  // Bloqueio imediato de honeypot preenchido por bots
  if (raw.website_honeypot.trim().length > 0) {
    return { error: 'Submissão bloqueada por filtro anti-spam.' };
  }

  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.errors[0].message };
  }

  // Proteção contra spam/abuso: limitar excesso de URLs ou caracteres repetitivos
  const urlMatches = parsed.data.mensagem.match(/https?:\/\//gi) || [];
  if (urlMatches.length > 2) {
    return { error: 'A mensagem contém demasiadas ligações externas.' };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const adminClient = createAdminSupabaseClient();

  // Limitação de abuso/repetição: impedir reenvio duplicado recente para o mesmo email e assunto
  const { data: recentLogs } = await adminClient
    .from('admin_audit_logs')
    .select('id, entidade_afetada, detalhes, created_at')
    .eq('acao', 'MENSAGEM_CONTACTO_PUBLICO')
    .eq('entidade_afetada', normalizedEmail)
    .order('created_at', { ascending: false })
    .limit(5);

  const isDuplicateRecent = (recentLogs || []).some((entry: any) => {
    const sameSubject =
      String(entry?.detalhes?.assunto || '').trim().toLowerCase() ===
      parsed.data.assunto.trim().toLowerCase();
    const sameMsg =
      String(entry?.detalhes?.mensagem || '').trim() === parsed.data.mensagem.trim();
    return sameSubject && sameMsg;
  });

  if (isDuplicateRecent) {
    return { error: 'Já recebemos uma mensagem idêntica recentemente. Aguarda resposta da equipa.' };
  }

  // Nunca atribui role='admin' nem muta perfis/carteiras; regista apenas em admin_audit_logs com admin_id: null
  const { error } = await adminClient.from('admin_audit_logs').insert({
    admin_id: null,
    acao: 'MENSAGEM_CONTACTO_PUBLICO',
    entidade_afetada: normalizedEmail,
    detalhes: {
      nome: parsed.data.nome,
      assunto: parsed.data.assunto,
      mensagem: parsed.data.mensagem,
      origem: 'formulario_publico_contacto'
    }
  });

  if (error) {
    return { error: 'Não foi possível enviar a mensagem neste momento.' };
  }

  return { success: 'Mensagem enviada com sucesso. A equipa HMT responderá pelo email indicado.' };
}

// --- AÇÕES ADMINISTRATIVAS (VERIFICADAS NO SERVIDOR) ---

async function verifyAdmin() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Não autenticado');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') throw new Error('Acesso negado');
  return { supabase, adminId: user.id };
}

export async function createOpportunityAdmin(formData: FormData) {
  const { supabase, adminId } = await verifyAdmin();

  const raw = {
    entidade_responsavel: String(formData.get('entidade_responsavel') || ''),
    titulo: String(formData.get('titulo') || ''),
    descricao: String(formData.get('descricao') || ''),
    competencias_necessarias: String(formData.get('competencias_necessarias') || ''),
    paises_elegiveis: String(formData.get('paises_elegiveis') || ''),
    tipo_trabalho: String(formData.get('tipo_trabalho') || ''),
    condicoes_pagamento: String(formData.get('condicoes_pagamento') || ''),
    processo_candidatura: String(formData.get('processo_candidatura') || '')
  };

  const parsed = opportunitySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const { data, error } = await supabase
    .from('opportunities')
    .insert({
      entidade_responsavel: parsed.data.entidade_responsavel,
      titulo: parsed.data.titulo,
      descricao: parsed.data.descricao,
      competencias_necessarias: parseArray(parsed.data.competencias_necessarias),
      paises_elegiveis: parseArray(parsed.data.paises_elegiveis),
      tipo_trabalho: parsed.data.tipo_trabalho,
      condicoes_pagamento: parsed.data.condicoes_pagamento || null,
      processo_candidatura: parsed.data.processo_candidatura,
      estado: 'ativa',
      criado_por: adminId
    })
    .select('id, titulo')
    .single();

  if (error) return { error: 'Erro ao publicar oportunidade.' };

  await supabase.from('admin_audit_logs').insert({
    admin_id: adminId,
    acao: 'PUBLICACAO_OPORTUNIDADE',
    entidade_afetada: `opportunity:${data.id}`,
    detalhes: { titulo: data.titulo }
  });

  revalidatePath('/admin');
  revalidatePath('/oportunidades');
  revalidatePath('/');
  return { success: 'Oportunidade verificada publicada.' };
}

export async function updateOpportunityAdmin(opportunityId: string, formData: FormData) {
  const { supabase, adminId } = await verifyAdmin();

  const raw = {
    entidade_responsavel: String(formData.get('entidade_responsavel') || ''),
    titulo: String(formData.get('titulo') || ''),
    descricao: String(formData.get('descricao') || ''),
    competencias_necessarias: String(formData.get('competencias_necessarias') || ''),
    paises_elegiveis: String(formData.get('paises_elegiveis') || ''),
    tipo_trabalho: String(formData.get('tipo_trabalho') || ''),
    condicoes_pagamento: String(formData.get('condicoes_pagamento') || ''),
    processo_candidatura: String(formData.get('processo_candidatura') || '')
  };

  const parsed = opportunitySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const { error } = await supabase
    .from('opportunities')
    .update({
      entidade_responsavel: parsed.data.entidade_responsavel,
      titulo: parsed.data.titulo,
      descricao: parsed.data.descricao,
      competencias_necessarias: parseArray(parsed.data.competencias_necessarias),paises_elegiveis: parseArray(parsed.data.paises_elegiveis),
      tipo_trabalho: parsed.data.tipo_trabalho,
      condicoes_pagamento: parsed.data.condicoes_pagamento || null,
      processo_candidatura: parsed.data.processo_candidatura
    })
    .eq('id', opportunityId);

  if (error) return { error: 'Erro ao editar oportunidade.' };

  await supabase.from('admin_audit_logs').insert({
    admin_id: adminId,
    acao: 'EDICAO_OPORTUNIDADE',
    entidade_afetada: `opportunity:${opportunityId}`,
    detalhes: { titulo: parsed.data.titulo }
  });

  revalidatePath('/admin');
  revalidatePath('/oportunidades');
  revalidatePath('/');
  return { success: 'Oportunidade atualizada.' };
}

export async function toggleOpportunityStatusAdmin(opportunityId: string, novoEstado: 'ativa' | 'encerrada') {
  const { supabase, adminId } = await verifyAdmin();

  const { error } = await supabase
    .from('opportunities')
    .update({ estado: novoEstado })
    .eq('id', opportunityId);

  if (error) return { error: 'Erro ao alterar estado da oportunidade.' };

  await supabase.from('admin_audit_logs').insert({
    admin_id: adminId,
    acao: novoEstado === 'encerrada' ? 'ENCERRAMENTO_OPORTUNIDADE' : 'REATIVACAO_OPORTUNIDADE',
    entidade_afetada: `opportunity:${opportunityId}`,
    detalhes: { novo_estado: novoEstado }
  });

  revalidatePath('/admin');
  revalidatePath('/oportunidades');
  revalidatePath('/');
  return { success: `Oportunidade marcada como ${novoEstado}.` };
}

export async function updateApplicationStatusAdmin(applicationId: string, novoEstado: string) {
  const { supabase, adminId } = await verifyAdmin();

  const estadosValidos = ['pendente', 'aprovado_analise', 'nao_selecionado', 'contactado'];
  if (!estadosValidos.includes(novoEstado)) return { error: 'Estado inválido.' };

  const { error } = await supabase
    .from('applications')
    .update({ estado: novoEstado, atualizado_em: new Date().toISOString() })
    .eq('id', applicationId);

  if (error) return { error: 'Erro ao atualizar estado.' };

  await supabase.from('admin_audit_logs').insert({
    admin_id: adminId,
    acao: 'ALTERACAO_ESTADO_CANDIDATURA',
    entidade_afetada: `application:${applicationId}`,
    detalhes: { novo_estado: novoEstado }
  });

  revalidatePath('/admin');
  revalidatePath('/painel');
  return { success: 'Estado atualizado.' };
}

export async function deleteCandidateAdmin(candidateId: string) {
  const { supabase, adminId } = await verifyAdmin();
  if (candidateId === adminId) return { error: 'Não podes eliminar a tua própria conta de administrador aqui.' };

  const adminClient = createAdminSupabaseClient();
  const { error } = await adminClient.auth.admin.deleteUser(candidateId);
  if (error) return { error: 'Erro ao eliminar candidato.' };

  await supabase.from('admin_audit_logs').insert({
    admin_id: adminId,
    acao: 'ELIMINACAO_CANDIDATO',
    entidade_afetada: `profile:${candidateId}`,
    detalhes: { motivo: 'Eliminação administrativa' }
  });

  revalidatePath('/admin');
  return { success: 'Registo eliminado permanentemente.' };
}

export async function deleteOpportunityAdmin(opportunityId: string) {
  const { supabase, adminId } = await verifyAdmin();

  const { error } = await supabase
    .from('opportunities')
    .delete()
    .eq('id', opportunityId);

  if (error) return { error: 'Erro ao eliminar oportunidade.' };

  await supabase.from('admin_audit_logs').insert({
    admin_id: adminId,
    acao: 'ELIMINACAO_OPORTUNIDADE',
    entidade_afetada: `opportunity:${opportunityId}`,
    detalhes: { motivo: 'Eliminação administrativa' }
  });

  revalidatePath('/admin');
  revalidatePath('/oportunidades');
  revalidatePath('/');
  return { success: 'Oportunidade eliminada.' };
}



export async function setLocalePreference(locale: string) {
  const safeLocale: Locale = normalizeLocale(locale);
  const cookieStore = await cookies();
  cookieStore.set('hmt_locale', safeLocale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax'
  });
  revalidatePath('/');
  revalidatePath('/carteira');
  revalidatePath('/painel');
  revalidatePath('/admin');
}

export async function requestTestWithdrawal(formData: FormData) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Autenticação obrigatória para solicitar levantamento.' };
  }

  const rawMethod = String(formData.get('method') || '');
  const rawPhone = String(formData.get('phone_number') || '').replace(/\s+/g, '');
  const rawGross = Number(formData.get('gross_amount') || 0);
  const rawCurrency = String(formData.get('currency_code') || 'XOF').toUpperCase();
  const rawOpRef = String(formData.get('operation_ref') || '').trim();
  const providedKey = String(formData.get('idempotency_key') || '').trim();
  const effectiveKey =
    providedKey.length >= 8
      ? providedKey
      : buildOperationIdempotencyKey(
          'wd',
          [user.id, rawMethod, rawPhone, rawGross.toFixed(2), rawCurrency],
          rawOpRef
        );

  const parsed = withdrawalRequestSchema.safeParse({
    method: rawMethod,
    phone_number: rawPhone,
    gross_amount: formData.get('gross_amount'),
    currency_code: rawCurrency,
    operation_ref: rawOpRef,
    idempotency_key: effectiveKey
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message || 'Dados de levantamento inválidos.' };
  }

  const { data, error } = await supabase.rpc('request_withdrawal_atomic', {
    p_method: parsed.data.method,
    p_phone_number: parsed.data.phone_number,
    p_gross_amount: parsed.data.gross_amount,
    p_currency_code: parsed.data.currency_code,
    p_idempotency_key: parsed.data.idempotency_key
  });

  if (error) {
    return { error: error.message || 'Não foi possível registar o pedido de levantamento em modo de teste.' };
  }

  revalidatePath('/carteira');
  revalidatePath('/admin');
  return {
    success: 'Pedido de levantamento de teste registado e saldo bruto reservado.',
    data: Array.isArray(data) ? data[0] : data
  };
}

export async function markWalletNotificationRead(notificationId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Não autenticado.' };

  const { error } = await supabase
    .from('wallet_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('user_id', user.id);

  if (error) return { error: 'Não foi possível atualizar a notificação.' };
  revalidatePath('/carteira');
  return { success: 'Notificação marcada como lida.' };
}

export async function reviewWithdrawalRequestAdmin(
  withdrawalId: string,
  nextStatus: 'em_analise' | 'aprovado'
) {
  const { supabase } = await verifyAdmin();
  if (!withdrawalId || !['em_analise', 'aprovado'].includes(nextStatus)) {
    return { error: 'Transição de estado inválida em modo de teste.' };
  }

  const { error } = await supabase.rpc('review_withdrawal_request_atomic', {
    p_withdrawal_id: withdrawalId,
    p_next_status: nextStatus
  });

  if (error) {
    return { error: error.message || 'Erro ao rever pedido de levantamento.' };
  }

  revalidatePath('/admin');
  revalidatePath('/carteira');
  return { success: `Pedido atualizado para ${nextStatus} (modo de simulação).` };
}

export async function rejectWithdrawalRequestAdmin(formData: FormData) {
  const { supabase } = await verifyAdmin();
  const rawWithdrawalId = String(formData.get('withdrawal_id') || '').trim();
  const rawReason = String(formData.get('reason') || '').trim();
  const rawRejectRef = String(formData.get('operation_ref') || '').trim();
  const providedRejectKey = String(formData.get('idempotency_key') || '').trim();
  const effectiveRejectKey =
    providedRejectKey.length >= 8
      ? providedRejectKey
      : buildOperationIdempotencyKey('rej', [rawWithdrawalId, rawReason], rawRejectRef);

  const parsed = rejectWithdrawalSchema.safeParse({
    withdrawal_id: rawWithdrawalId,
    reason: rawReason,
    operation_ref: rawRejectRef,
    idempotency_key: effectiveRejectKey
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message || 'Dados de rejeição inválidos.' };
  }

  const { error } = await supabase.rpc('reject_withdrawal_request_atomic', {
    p_withdrawal_id: parsed.data.withdrawal_id,
    p_reason: parsed.data.reason,
    p_idempotency_key: parsed.data.idempotency_key
  });

  if (error) {
    return { error: error.message || 'Erro ao rejeitar pedido e libertar saldo.' };
  }

  revalidatePath('/admin');
  revalidatePath('/carteira');
  return { success: 'Pedido rejeitado e saldo reservado devolvido ao saldo disponível.' };
}

export async function updateCommissionRateAdmin(formData: FormData) {
  const { supabase } = await verifyAdmin();
  const parsed = commissionRateSchema.safeParse({
    commission_rate: formData.get('commission_rate')
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message || 'Taxa de comissão inválida.' };
  }

  const { error } = await supabase.rpc('update_commission_rate_atomic', {
    p_new_rate: parsed.data.commission_rate
  });

  if (error) {
    return { error: error.message || 'Erro ao atualizar a taxa de comissão.' };
  }

  revalidatePath('/admin');
  revalidatePath('/carteira');
  return { success: 'Taxa de comissão atualizada (aplica-se a novos cálculos em modo de teste).' };
}

export async function recordTestWalletEntryAdmin(formData: FormData) {
  const { supabase } = await verifyAdmin();
  const rawTargetUserId = String(formData.get('target_user_id') || '').trim();
  const rawTxType = String(formData.get('tx_type') || 'credit').trim();
  const rawCreditAmount = Number(formData.get('gross_amount') || 0);
  const rawCreditDesc = String(formData.get('description') || '').trim();
  const rawCreditRef = String(formData.get('operation_ref') || '').trim();
  const providedCreditKey = String(formData.get('idempotency_key') || '').trim();
  const effectiveCreditKey =
    providedCreditKey.length >= 8
      ? providedCreditKey
      : buildOperationIdempotencyKey(
          'adm_cred',
          [rawTargetUserId, rawTxType, rawCreditAmount.toFixed(2), rawCreditDesc],
          rawCreditRef
        );

  const parsed = testWalletCreditSchema.safeParse({
    target_user_id: rawTargetUserId,
    tx_type: rawTxType,
    gross_amount: formData.get('gross_amount'),
    description: rawCreditDesc,
    operation_ref: rawCreditRef,
    idempotency_key: effectiveCreditKey
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message || 'Dados de lançamento de teste inválidos.' };
  }

  const { error } = await supabase.rpc('record_test_wallet_entry_atomic', {
    p_target_user_id: parsed.data.target_user_id,
    p_tx_type: parsed.data.tx_type,
    p_gross_amount: parsed.data.gross_amount,
    p_description: parsed.data.description,
    p_idempotency_key: parsed.data.idempotency_key
  });

  if (error) {
    return { error: error.message || 'Erro ao registar movimento de teste.' };
  }

  revalidatePath('/admin');
  revalidatePath('/carteira');
  return { success: 'Movimento de teste registado na carteira.' };
}
export async function reviewCandidateVerificationAdmin(
  candidateId: string,
  decision: 'aprovado' | 'rejeitado',
  notes?: string
) {
  const { supabase } = await verifyAdmin();

  const parsed = reviewCandidateVerificationSchema.safeParse({
    candidate_id: String(candidateId || '').trim(),
    decision,
    reason: notes ?? ''
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message || 'Dados de verificação inválidos.' };
  }

  const cleanReason = parsed.data.reason?.trim() || null;

  const { data, error } = await supabase.rpc('review_candidate_verification_atomic', {
    p_candidate_id: parsed.data.candidate_id,
    p_decision: parsed.data.decision,
    p_reason: cleanReason
  });

  if (error) {
    return { error: error.message || 'Não foi possível atualizar a verificação do candidato.' };
  }

  revalidatePath('/admin');
  revalidatePath('/painel');
  return {
    success:
      parsed.data.decision === 'aprovado'
        ? 'Candidato aprovado e conta ativada para acesso completo ao painel.'
        : 'Candidato rejeitado; conta mantida inativa.',
    data: Array.isArray(data) ? data[0] : data
  };
}

export async function getOrangeMoneyReadinessState() {
  // Preparação arquitetural para futura integração autorizada com Orange Money.
  // Mantém-se estritamente em modo de simulação/teste até autorização comercial, credenciais oficiais e validação.
  return {
    provider: 'orange_money',
    mode: 'simulation_only',
    realPaymentsActive: false,
    requiresCommercialApproval: true,
    requiresOfficialCredentials: true,
    requiresIdempotencyAndReconciliation: true
  };
}