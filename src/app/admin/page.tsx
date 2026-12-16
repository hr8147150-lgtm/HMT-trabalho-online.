import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  createOpportunityAdmin,
  updateOpportunityAdmin,
  toggleOpportunityStatusAdmin,
  deleteOpportunityAdmin,
  updateApplicationStatusAdmin,
  deleteCandidateAdmin,
  reviewWithdrawalRequestAdmin,
  rejectWithdrawalRequestAdmin,
  updateCommissionRateAdmin,
  recordTestWalletEntryAdmin
} from '@/lib/actions';
import { cookies } from 'next/headers';
import { financialCopy, normalizeLocale } from '@/lib/i18n';
import PendingCandidatesReviewClient from '@/components/PendingCandidatesReviewClient';

export default async function AdminDashboardPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; pais?: string; q_app?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: adminProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (adminProfile?.role !== 'admin') redirect('/painel');

  let candidatesQuery = supabase
    .from('profiles')
    .select('*')
    .eq('role', 'candidate')
    .order('created_at', { ascending: false });

  if (params.q) {
    candidatesQuery = candidatesQuery.or(
      `nome_completo.ilike.%${params.q}%,email.ilike.%${params.q}%,area_pretendida.ilike.%${params.q}%`
    );
  }
  if (params.pais) {
    candidatesQuery = candidatesQuery.ilike('pais', `%${params.pais}%`);
  }

  const { data: candidates } = await candidatesQuery;

  const pendingVerificationCandidates = (candidates || [])
    .filter((c: any) => (c.verificacao_estado || 'pendente_analise') === 'pendente_analise')
    .map((c: any) => ({
      id: c.id,
      nome_completo: c.nome_completo,
      email: c.email,
      pais: c.pais ?? null,
      cidade: c.cidade ?? null,
      area_pretendida: c.area_pretendida ?? null,
      documento_verificacao_ref: c.documento_verificacao_ref ?? null,
      verificacao_estado: c.verificacao_estado ?? 'pendente_analise'
    }));

  const { data: allOpportunities } = await supabase
    .from('opportunities')
    .select('*')
    .order('data_publicacao', { ascending: false });

  const { data: rawApplications } = await supabase
    .from('applications')
    .select('id, estado, data_candidatura, profiles(nome_completo, email, whatsapp), opportunities(titulo)')
    .order('data_candidatura', { ascending: false });

  const applications = (rawApplications || []).filter((app: any) => {
    if (!params.q_app) return true;
    const term = params.q_app.toLowerCase();
    return (
      (app.profiles?.nome_completo || '').toLowerCase().includes(term) ||
      (app.profiles?.email || '').toLowerCase().includes(term) ||
      (app.opportunities?.titulo || '').toLowerCase().includes(term) ||
      (app.estado || '').toLowerCase().includes(term)
    );
  });

  const { data: logs } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20);

  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get('hmt_locale')?.value);
  const ft = financialCopy[locale];

  const { data: finSettings } = await supabase
    .from('platform_financial_settings')
    .select('commission_rate, currency_code, test_mode_only, real_payments_enabled, updated_at')
    .eq('id', 1)
    .single();

  const activeCommissionRate = Number(finSettings?.commission_rate ?? 3.0);
  const finCurrency = finSettings?.currency_code ?? 'XOF';

  const { data: withdrawalRequests } = await supabase
    .from('withdrawal_requests')
    .select('id, user_id, method, phone_number, gross_amount, commission_rate, commission_amount, net_amount, status, rejection_reason, is_test_data, created_at, profiles(nome_completo, email)')
    .order('created_at', { ascending: false })
    .limit(40);

  const { data: finTransactions } = await supabase
    .from('financial_transactions')
    .select('id, wallet_user_id, withdrawal_request_id, tx_type, gross_amount, commission_rate, commission_amount, net_amount, description, is_test_data, created_at')
    .order('created_at', { ascending: false })
    .limit(30);

  const { data: finAuditLogs } = await supabase
    .from('financial_audit_logs')
    .select('id, actor_id, acao, entidade_afetada, resultado, detalhes, created_at')
    .order('created_at', { ascending: false })
    .limit(25);


  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-hmt-blue">Acesso Restrito • Equipa HMT</span>
          <h1 className="text-3xl font-extrabold text-hmt-navy mt-1">Painel de Administração</h1>
        </div>
        <div className="flex gap-4 text-xs font-semibold">
          <div className="bg-white border border-slate-200 px-4 py-2.5 rounded-xl">
            Candidatos: <span className="text-hmt-blue font-bold">{candidates?.length ?? 0}</span>
          </div>
          <div className="bg-white border border-slate-200 px-4 py-2.5 rounded-xl">
            Vagas Ativas: <span className="text-hmt-blue font-bold">{allOpportunities?.filter(o => o.estado === 'ativa').length ?? 0}</span>
          </div>
          <div className="bg-white border border-slate-200 px-4 py-2.5 rounded-xl">
            Candidaturas: <span className="text-hmt-blue font-bold">{applications?.length ?? 0}</span>
          </div>
        </div>
      </div>

      {/* 1. Publicar Nova Oportunidade Verificada */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-hmt-navy mb-4">Publicar Nova Oportunidade Verificada</h2>
        <form
          action={async (formData) => {
            'use server';
            await createOpportunityAdmin(formData);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm"
        >
          <input name="titulo" placeholder="Título da função *" required className="rounded-lg border border-slate-300 px-3 py-2" />
          <input name="entidade_responsavel" placeholder="Empresa ou entidade verificada *" required className="rounded-lg border border-slate-300 px-3 py-2" />
          <input name="tipo_trabalho" placeholder="Tipo (ex.: Tempo inteiro, Freelance) *" required className="rounded-lg border border-slate-300 px-3 py-2" />
          <input name="paises_elegiveis" placeholder="Países elegíveis (ex.: Guiné-Bissau, CPLP) *" required className="rounded-lg border border-slate-300 px-3 py-2" />
          <input name="competencias_necessarias" placeholder="Competências (separadas por vírgula) *" required className="rounded-lg border border-slate-300 px-3 py-2" />
          <input name="condicoes_pagamento" placeholder="Condições de pagamento (quando confirmadas)" className="rounded-lg border border-slate-300 px-3 py-2" />
          <textarea name="descricao" placeholder="Descrição detalhada da oportunidade *" rows={3} required className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2" />
          <input name="processo_candidatura" placeholder="Processo de candidatura e seleção *" required className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2" />
          <div className="sm:col-span-2">
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-hmt-navy text-white font-bold hover:bg-hmt-blue transition-colors">
              Publicar Oportunidade
            </button>
          </div>
        </form>
      </section>

      {/* 2. Gerir, Editar e Encerrar Oportunidades Existentes */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-hmt-navy mb-4">Gerir Oportunidades ({allOpportunities?.length ?? 0})</h2>
        <div className="space-y-4">
          {allOpportunities?.map((op) => (
            <details key={op.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <summary className="cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-semibold text-sm text-hmt-navy">
                <div>
                  <span>{op.titulo}</span> — <span className="text-slate-500 font-normal">{op.entidade_responsavel}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${op.estado === 'ativa' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                    {op.estado.toUpperCase()}
                  </span>
                  <span className="text-xs text-hmt-blue underline">Editar / Gerir</span>
                </div>
              </summary>

              <div className="mt-4 pt-4 border-t border-slate-200 space-y-4">
                <form
                  action={async (formData) => {
                    'use server';
                    await updateOpportunityAdmin(op.id, formData);
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
                >
                  <input name="titulo" defaultValue={op.titulo} required className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input name="entidade_responsavel" defaultValue={op.entidade_responsavel} required className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input name="tipo_trabalho" defaultValue={op.tipo_trabalho} required className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input name="paises_elegiveis" defaultValue={op.paises_elegiveis.join(', ')} required className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input name="competencias_necessarias" defaultValue={op.competencias_necessarias.join(', ')} required className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input name="condicoes_pagamento" defaultValue={op.condicoes_pagamento || ''} className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <textarea name="descricao" defaultValue={op.descricao} rows={2} required className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input name="processo_candidatura" defaultValue={op.processo_candidatura} required className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <div className="sm:col-span-2 flex flex-wrap gap-2">
                    <button type="submit" className="px-4 py-1.5 rounded-lg bg-hmt-blue text-white font-semibold">
                      Guardar Alterações
                    </button>
                  </div>
                </form>

                <form
                  action={async () => {
                    'use server';
                    await toggleOpportunityStatusAdmin(op.id, op.estado === 'ativa' ? 'encerrada' : 'ativa');
                  }}
                >
                  <button
                    type="submit"
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                      op.estado === 'ativa'
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                    }`}
                  >
                    {op.estado === 'ativa' ? 'Encerrar Oportunidade' : 'Reativar Oportunidade'}
                  </button>
                </form>

                <form
                  action={async () => {
                    'use server';
                    await deleteOpportunityAdmin(op.id);
                  }}
                >
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-red-100 text-red-800 hover:bg-red-200"
                  >
                    Eliminar Oportunidade
                  </button>
                </form>
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* 3. Gestão de Candidaturas */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-bold text-hmt-navy">Gestão de Candidaturas ({applications?.length ?? 0})</h2>
          <form method="GET" className="flex gap-2 text-sm">
            {params.q && <input type="hidden" name="q" value={params.q} />}
            {params.pais && <input type="hidden" name="pais" value={params.pais} />}
            <input name="q_app" defaultValue={params.q_app || ''} placeholder="Pesquisar candidato, vaga ou estado..." className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-hmt-navy text-white text-xs font-semibold">
              Pesquisar
            </button>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600 text-xs uppercase">
              <tr>
                <th className="py-2 pr-4">Candidato</th>
                <th className="py-2 pr-4">Oportunidade</th>
                <th className="py-2 pr-4">Estado Atual</th>
                <th className="py-2">Alterar Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications?.map((app: any) => (
                <tr key={app.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-hmt-navy">{app.profiles?.nome_completo}</div>
                    <div className="text-xs text-slate-500">{app.profiles?.email} {app.profiles?.whatsapp && `• ${app.profiles.whatsapp}`}</div>
                  </td>
                  <td className="py-3 pr-4">{app.opportunities?.titulo}</td>
                  <td className="py-3 pr-4 font-medium">{app.estado}</td>
                  <td className="py-3">
                    <form
                      action={async (formData) => {
                        'use server';
                        await updateApplicationStatusAdmin(app.id, String(formData.get('estado')));
                      }}
                      className="flex items-center gap-2"
                    >
                      <select name="estado" defaultValue={app.estado} className="rounded border border-slate-300 px-2 py-1 text-xs bg-white">
                        <option value="pendente">Pendente</option>
                        <option value="aprovado_analise">Aprovado para análise</option>
                        <option value="contactado">Contactado</option>
                        <option value="nao_selecionado">Não selecionado</option>
                      </select>
                      <button type="submit" className="px-2.5 py-1 rounded bg-hmt-blue text-white text-xs font-medium">
                        Guardar
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Base de Candidatos (Pesquisa e Filtros) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-bold text-hmt-navy">Candidatos Registados ({candidates?.length ?? 0})</h2>
          <form method="GET" className="flex flex-wrap gap-2 text-sm">
            <input name="q" defaultValue={params.q || ''} placeholder="Nome, email ou área..." className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <input name="pais" defaultValue={params.pais || ''} placeholder="Filtrar por país..." className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-hmt-navy text-white text-xs font-semibold">
              Filtrar
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600 text-xs uppercase">
              <tr>
                <th className="py-2 pr-4">Nome / Contacto</th>
                <th className="py-2 pr-4">Localização</th>
                <th className="py-2 pr-4">Área & Disponibilidade</th>
                <th className="py-2 pr-4">Competências</th>
                <th className="py-2">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {candidates?.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-hmt-navy">{c.nome_completo}</div>
                    <div className="text-xs text-slate-500">{c.email} {c.whatsapp && `• WA: ${c.whatsapp}`}</div>
                    </td>
                  <td className="py-3 pr-4 text-xs">{c.cidade}, {c.pais}</td>
                  <td className="py-3 pr-4 text-xs">
                    <div>{c.area_pretendida}</div>
                    <div className="text-slate-500">{c.disponibilidade}</div>
                  </td>
                  <td className="py-3 pr-4 text-xs max-w-xs">{c.competencias.join(', ')}</td>
                  <td className="py-3">
                    <form
                      action={async () => {
                        'use server';
                        await deleteCandidateAdmin(c.id);
                      }}
                    >
                      <button type="submit" className="text-xs text-red-600 hover:underline">
                        Eliminar
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4B. Verificação Administrativa de Candidatos Pendentes */}
      <PendingCandidatesReviewClient initialCandidates={pendingVerificationCandidates} />

      {/* 5. Registos de Auditoria */}
      <section className="bg-hmt-navy text-slate-200 rounded-2xl p-6">
        <h2 className="text-base font-bold text-white mb-3">Registo de Atividade Administrativa (Auditoria)</h2>
        <div className="space-y-2 text-xs font-mono">
          {logs?.map((log) => (
            <div key={log.id} className="border-b border-blue-900/70 pb-2">
              <span className="text-hmt-gold">[{new Date(log.created_at).toLocaleString('pt-PT')}]</span>{' '}
              <span className="font-bold">{log.acao}</span> → {log.entidade_afetada}{' '}
              {log.detalhes && <span className="text-slate-300">{JSON.stringify(log.detalhes)}</span>}
            </div>
          ))}
        </div>
      </section>

      {/* 6. Área Administrativa Financeira (Modo de Simulação / Teste — Sem Dinheiro Real) */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-8">
        <div className="rounded-xl border border-amber-400/60 bg-amber-50 p-4 text-amber-950">
          <p className="text-sm font-bold">{ft.testModeBannerTitle}</p>
          <p className="mt-1 text-xs">{ft.testModeBannerDesc}</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-hmt-navy">{ft.adminFinancialTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comissão ativa: <strong>{activeCommissionRate.toFixed(2)}%</strong> · Moeda: <strong>{finCurrency}</strong> ·
              Pagamentos reais: <strong>{finSettings?.real_payments_enabled ? 'ATIVOS' : 'DESATIVADOS (TESTE)'}</strong>
            </p>
          </div>
        </div>

        {/* Configuração de Comissão e Créditos Fictícios de Teste */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4">
            <h3 className="text-sm font-bold text-hmt-navy">{ft.adminCommissionTitle}</h3>
            <p className="text-xs text-slate-600">
              Altera a taxa aplicada a novos cálculos futuros (0% a 100%) sem modificar o histórico passado.
            </p>
            <form
              action={async (fd) => {
                'use server';
                await updateCommissionRateAdmin(fd);
              }}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-semibold text-slate-700">Nova Taxa (%)</label>
                <input
                  type="number"
                  name="commission_rate"
                  step="0.01"
                  min="0"
                  max="100"
                  defaultValue={activeCommissionRate.toFixed(2)}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-hmt-navy px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-hmt-blue transition-colors"
              >
                {ft.adminUpdateCommission}
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4">
            <h3 className="text-sm font-bold text-hmt-navy">{ft.adminCreditTestTitle}</h3>
            <p className="text-xs text-slate-600">
              Regista exclusivamente saldo fictício de teste para simulação de carteiras e levantamentos.
            </p>
            <form
              action={async (fd) => {
                'use server';
                await recordTestWalletEntryAdmin(fd);
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">Trabalhador</label>
                <select
                  name="target_user_id"
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                >
                  <option value="">Selecionar trabalhador...</option>
                  {(candidates || []).map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_completo} ({c.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Tipo de Movimento</label>
                <select
                  name="tx_type"
                  defaultValue="credit"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                >
                  <option value="credit">Crédito de Teste</option>
                  <option value="adjustment">Ajuste de Teste</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Montante de Teste ({finCurrency})</label>
                <input
                  type="number"
                  name="gross_amount"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="10000.00"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Descrição</label>
                <input
                  type="text"
                  name="description"
                  required
                  placeholder="Simulação de tarefa concluída"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-hmt-blue px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-hmt-navy transition-colors"
                >
                  Registar Saldo Fictício de Teste
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Lista de Pedidos de Levantamento (Análise, Aprovação em Simulação e Rejeição com Motivo) */}
        <div className="space-y-3">
          <h3 className="text-base font-bold text-hmt-navy">{ft.withdrawalsListTitle}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Trabalhador</th>
                  <th className="py-2 pr-3">Método / Telefone</th>
                  <th className="py-2 pr-3">Bruto</th>
                  <th className="py-2 pr-3">Comissão</th>
                  <th className="py-2 pr-3">Líquido</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2">Ações (Simulação)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!withdrawalRequests || withdrawalRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-4 text-slate-500">{ft.noData}</td>
                  </tr>
                ) : (
                  withdrawalRequests.map((wr: any) => {
                    const isTerminal = wr.status === 'pago' || wr.status === 'rejeitado';
                    return (
                      <tr key={wr.id} className="align-top">
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-900">{wr.profiles?.nome_completo || wr.user_id}</p>
                          <p className="text-[11px] text-slate-500">{wr.profiles?.email || ''}</p>
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-medium">
                            {wr.method === 'orange_money' ? 'Orange Money (GW)' : 'Telecel Cash (GW)'}
                          </p>
                          <p className="text-[11px] text-slate-500">{wr.phone_number}</p>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          {Number(wr.gross_amount).toFixed(2)} {finCurrency}
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap text-amber-800">
                          {Number(wr.commission_amount).toFixed(2)} {finCurrency} ({Number(wr.commission_rate).toFixed(2)}%)
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap font-bold text-slate-900">
                          {Number(wr.net_amount).toFixed(2)} {finCurrency}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                            {ft.statusLabels[wr.status as keyof typeof ft.statusLabels] || wr.status}
                          </span>
                          {wr.rejection_reason && (
                            <p className="mt-1 text-[11px] text-red-700">Motivo: {wr.rejection_reason}</p>
                          )}
                        </td>
                        <td className="py-3 space-y-2 min-w-[220px]">
                          {!isTerminal ? (
                            <>
                              <div className="flex flex-wrap gap-1.5">
                                {wr.status === 'pendente' && (
                                  <form
                                    action={async () => {
                                      'use server';
                                      await reviewWithdrawalRequestAdmin(wr.id, 'em_analise');
                                    }}
                                  >
                                    <button
                                      type="submit"
                                      className="rounded bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-300"
                                    >
                                      {ft.adminReview}
                                    </button>
                                  </form>
                                )}
                                {wr.status !== 'aprovado' && (
                                  <form
                                    action={async () => {
                                      'use server';
                                      await reviewWithdrawalRequestAdmin(wr.id, 'aprovado');
                                    }}
                                  >
                                    <button
                                      type="submit"
                                      className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                    >
                                      {ft.adminApprove}
                                    </button>
                                  </form>
                                )}
                              </div>

                              <form
                                action={async (fd) => {
                                  'use server';
                                  await rejectWithdrawalRequestAdmin(fd);
                                }}
                                className="flex flex-col sm:flex-row gap-1.5"
                              >
                                <input type="hidden" name="withdrawal_id" value={wr.id} />
                                <input
                                  type="text"
                                  name="reason"
                                  required
                                  placeholder="Motivo da rejeição..."
                                  className="flex-1 rounded border border-slate-300 px-2 py-1 text-[11px]"
                                />
                                <button
                                  type="submit"
                                  className="rounded bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                                >
                                  {ft.adminReject}
                                </button>
                              </form>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-400">Estado final (sem novas ações)</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Consulta de Histórico Financeiro e Auditoria Financeira */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-hmt-navy">{ft.historyTitle}</h3>
            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
              {!finTransactions || finTransactions.length === 0 ? (
                <p className="p-3 text-slate-500">{ft.noData}</p>
              ) : (
                finTransactions.map((tx: any) => (
                  <div key={tx.id} className="p-3 flex flex-col gap-0.5">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>{tx.tx_type}</span>
                      <span>{Number(tx.gross_amount).toFixed(2)} {finCurrency}</span>
                    </div>
                    <p className="text-slate-600">{tx.description}</p>
                    <p className="text-[11px] text-slate-400">
                      Comissão: {Number(tx.commission_amount).toFixed(2)} · Líquido: {Number(tx.net_amount).toFixed(2)} ·
                      {new Date(tx.created_at).toLocaleString('pt-PT')}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-hmt-navy">{ft.adminAuditTitle}</h3>
            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-950 text-slate-200 p-3 font-mono text-[11px] space-y-2">
              {!finAuditLogs || finAuditLogs.length === 0 ? (
                <p className="text-slate-400">{ft.noData}</p>
              ) : (
                finAuditLogs.map((al: any) => (
                  <div key={al.id} className="border-b border-slate-800 pb-1.5">
                    <span className="text-amber-300">[{new Date(al.created_at).toLocaleString('pt-PT')}]</span>{' '}
                    <span className="font-bold">{al.acao}</span> → {al.entidade_afetada} ({al.resultado})
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}