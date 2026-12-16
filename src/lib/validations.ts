import { z } from 'zod';

export const registerSchema = z.object({
  nome_completo: z.string().trim().min(3, 'O nome deve ter pelo menos 3 caracteres.').max(120),
  email: z.string().trim().email('Introduz um endereço de email válido.').max(150),
  password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.').max(72),
  data_nascimento: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Indica uma data de nascimento válida (AAAA-MM-DD).')
    .refine((val) => {
      const dob = new Date(`${val}T00:00:00Z`);
      if (Number.isNaN(dob.getTime())) return false;
      const now = new Date();
      let age = now.getUTCFullYear() - dob.getUTCFullYear();
      const m = now.getUTCMonth() - dob.getUTCMonth();
      if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) {
        age--;
      }
      return age >= 18;
    }, 'O registo e a candidatura são permitidos apenas a maiores de 18 anos.'),
  confirmacao_maioridade: z.literal(true, {
    errorMap: () => ({ message: 'É obrigatório confirmar que tens 18 anos ou mais.' })
  }),
  documento_verificacao_ref: z.string().trim().max(160).optional().or(z.literal('')),
  whatsapp: z.string().trim().max(30).optional().or(z.literal('')),
  pais: z.string().trim().min(2, 'Seleciona ou indica o teu país.').max(80),
  cidade: z.string().trim().min(2, 'Indica a tua cidade.').max(80),
  competencias: z.string().trim().min(2, 'Indica pelo menos uma competência profissional.').max(500),
  experiencia: z.string().trim().max(1500).optional().or(z.literal('')),
  area_pretendida: z.string().trim().min(2, 'Seleciona uma área de trabalho.').max(100),
  disponibilidade: z.string().trim().min(2, 'Indica a tua disponibilidade.').max(80),
  consentimento_dados: z.literal(true, {
    errorMap: () => ({ message: 'É obrigatório aceitar o consentimento para tratamento de dados.' })
  }),
  website_honeypot: z.string().max(0, 'Submissão bloqueada por filtro anti-spam.').optional()
});

export const updateProfileSchema = z.object({
  nome_completo: z.string().trim().min(3).max(120),
  whatsapp: z.string().trim().max(30).optional().or(z.literal('')),
  pais: z.string().trim().min(2).max(80),
  cidade: z.string().trim().min(2).max(80),
  competencias: z.string().trim().min(2).max(500),
  experiencia: z.string().trim().max(1500).optional().or(z.literal('')),
  area_pretendida: z.string().trim().min(2).max(100),
  disponibilidade: z.string().trim().min(2).max(80)
});

export const opportunitySchema = z.object({
  entidade_responsavel: z.string().trim().min(2, 'Entidade obrigatória.').max(120),
  titulo: z.string().trim().min(4, 'Título obrigatório.').max(150),
  descricao: z.string().trim().min(20, 'Descrição demasiado curta.').max(4000),
  competencias_necessarias: z.string().trim().min(2).max(500),
  paises_elegiveis: z.string().trim().min(2).max(300),
  tipo_trabalho: z.string().trim().min(2).max(80),
  condicoes_pagamento: z.string().trim().max(200).optional().or(z.literal('')),
  processo_candidatura: z.string().trim().min(5).max(1000)
});

export const contactSchema = z.object({
  nome: z.string().trim().min(2, 'Indica o teu nome.').max(100),
  email: z.string().trim().email('Email inválido.').max(150),
  assunto: z.string().trim().min(3, 'Indica o assunto.').max(150),
  mensagem: z.string().trim().min(10, 'Escreve uma mensagem com pelo menos 10 caracteres.').max(2000),
  website_honeypot: z.string().max(0, 'Bloqueado por filtro anti-spam.').optional()
});

export const withdrawalRequestSchema = z.object({
  method: z.enum(['orange_money', 'telecel_cash'], {
    errorMap: () => ({ message: 'Seleciona Orange Money ou Telecel Cash para a Guiné-Bissau.' })
  }),
  phone_number: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s]{7,18}$/, 'Indica um número de telefone válido.'),
  gross_amount: z
    .coerce
    .number()
    .positive('O valor bruto deve ser superior a zero.')
    .max(100000000, 'Montante acima do limite de teste permitido.'),
  currency_code: z.enum(['XOF']).default('XOF'),
  operation_ref: z.string().trim().max(80).optional().or(z.literal('')),
  idempotency_key: z.string().trim().min(8, 'Chave de idempotência inválida.').max(128)
});

export const commissionRateSchema = z.object({
  commission_rate: z
    .coerce
    .number()
    .min(0, 'A comissão não pode ser negativa.')
    .max(100, 'A comissão não pode exceder 100%.')
});

export const rejectWithdrawalSchema = z.object({
  withdrawal_id: z.string().uuid('Identificador de pedido inválido.'),
  reason: z.string().trim().min(3, 'Indica o motivo da rejeição.').max(500),
  operation_ref: z.string().trim().max(80).optional().or(z.literal('')),
  idempotency_key: z.string().trim().min(8, 'Chave de idempotência inválida.').max(128)
});

export const testWalletCreditSchema = z.object({
  target_user_id: z.string().uuid('Seleciona um trabalhador válido.'),
  tx_type: z.enum(['credit', 'adjustment']),
  gross_amount: z.coerce.number().positive('O montante deve ser superior a zero.').max(100000000),
  description: z.string().trim().min(3, 'Indica uma descrição válida.').max(300),
  operation_ref: z.string().trim().max(80).optional().or(z.literal('')),
  idempotency_key: z.string().trim().min(8, 'Chave de idempotência inválida.').max(128)
});
export const reviewCandidateVerificationSchema = z.object({
  candidate_id: z.string().uuid('Identificador de candidato inválido.'),
  decision: z.enum(['aprovado', 'rejeitado'], {
    errorMap: () => ({ message: 'Decisão de verificação inválida.' })
  }),
  reason: z.string().trim().max(500).optional().or(z.literal(''))
}).superRefine((val, ctx) => {
  if (val.decision === 'rejeitado' && (!val.reason || val.reason.trim().length < 3)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['reason'],
      message: 'O motivo da rejeição é obrigatório (mínimo de 3 caracteres).'
    });
  }
})