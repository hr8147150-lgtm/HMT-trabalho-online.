'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { reviewCandidateVerificationAdmin } from '@/lib/actions';

export interface PendingCandidateItem {
  id: string;
  nome_completo: string;
  email: string;
  pais?: string | null;
  cidade?: string | null;
  area_pretendida?: string | null;
  documento_verificacao_ref?: string | null;
  verificacao_estado?: string | null;
}

export default function PendingCandidatesReviewClient({
  initialCandidates,
}: {
  initialCandidates: PendingCandidateItem[];
}) {
  const router = useRouter();
  const [candidates, setCandidates] = useState<PendingCandidateItem[]>(initialCandidates);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<'aprovado' | 'rejeitado' | null>(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const openConfirmation = (candidateId: string, decision: 'aprovado' | 'rejeitado') => {
    setFeedback(null);
    setSelectedCandidateId(candidateId);
    setPendingDecision(decision);
    setReason('');
  };

  const cancelConfirmation = () => {
    setSelectedCandidateId(null);
    setPendingDecision(null);
    setReason('');
  };

  const confirmDecision = (candidateId: string) => {
    if (!pendingDecision) return;
    const trimmedReason = reason.trim();
    if (pendingDecision === 'rejeitado' && trimmedReason.length < 3) {
      setFeedback({ type: 'error', text: 'Indica o motivo da rejeição (mínimo de 3 caracteres).' });
      return;
    }

    startTransition(async () => {
      const res = await reviewCandidateVerificationAdmin(
        candidateId,
        pendingDecision,
        trimmedReason || undefined
      );
      if (res?.error) {
        setFeedback({ type: 'error', text: res.error });
        return;
      }
      setCandidates((prev) => prev.filter((item) => item.id !== candidateId));
      setFeedback({
        type: 'success',
        text: res?.success || 'Decisão registada com sucesso.'
      });
      cancelConfirmation();
      router.refresh();
    });
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-lg font-bold text-hmt-navy">
            Verificação de Candidatos Pendentes ({candidates.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Analisa a documentação de identidade/maioridade e aprova ou rejeita o acesso ao painel.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`mb-4 rounded-xl border p-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {candidates.length === 0 ? (
        <p className="text-sm text-slate-500">Não existem candidatos com estado pendente_analise.</p>
      ) : (
        <div className="space-y-3">
          {candidates.map((cand) => {
            const isConfirming = selectedCandidateId === cand.id && pendingDecision !== null;
            return (
              <div key={cand.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold text-hmt-navy text-sm">{cand.nome_completo}</div>
                    <div className="text-xs text-slate-500">{cand.email}</div>
                    <div className="mt-1 text-xs text-slate-600">
                      {[cand.cidade, cand.pais].filter(Boolean).join(', ') || 'Localização não indicada'}
                      {cand.area_pretendida ? ` • Área: ${cand.area_pretendida}` : ''}
                      {cand.documento_verificacao_ref ? ` • Ref. Doc: ${cand.documento_verificacao_ref}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => openConfirmation(cand.id, 'aprovado')}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      Aprovar
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => openConfirmation(cand.id, 'rejeitado')}
                      className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      Rejeitar
                    </button>
                  </div>
                </div>

                {isConfirming && (
                  <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5">
                    <p className="text-xs font-semibold text-amber-950">
                      {pendingDecision === 'aprovado'
                        ? `Confirmas aprovar e ativar a conta de ${cand.nome_completo}?`
                        : `Confirmas rejeitar o candidato ${cand.nome_completo}? O motivo é obrigatório:`}
                    </p>

                    {pendingDecision === 'rejeitado' && (
                      <input
                        type="text"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Indica o motivo da rejeição..."
                        className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    )}

                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => confirmDecision(cand.id)}
                        className="rounded-lg bg-hmt-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-hmt-blue disabled:opacity-50"
                      >
                        {isPending ? 'A processar...' : 'Confirmar decisão'}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={cancelConfirmation}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}