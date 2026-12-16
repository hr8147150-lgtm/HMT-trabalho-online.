import Link from 'next/link';

export default function TermosPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 text-slate-900">
      <Link href="/" className="text-blue-800 hover:underline">← Voltar ao início</Link>
      <h1 className="text-3xl font-bold mt-6 mb-4">Termos de utilização</h1>

      <h2 className="text-xl font-semibold mt-6 mb-2">Quem pode usar o HMT</h2>
      <p>Só pessoas com 18 anos ou mais. Podemos pedir um documento para confirmar a idade e recusar quem não a cumprir.</p>

      <h2 className="text-xl font-semibold mt-6 mb-2">Informação verdadeira</h2>
      <p>Tudo o que enviares tem de ser verdadeiro. Documentos falsos levam à recusa da candidatura e ao bloqueio da conta.</p>

      <h2 className="text-xl font-semibold mt-6 mb-2">Aprovação</h2>
      <p>A equipa do HMT analisa cada candidatura. Se for aprovada, recebes uma mensagem para entrar e ver as vagas. Ser aprovado não garante que serás contratado por uma empresa.</p>

      <h2 className="text-xl font-semibold mt-6 mb-2">Segurança</h2>
      <p>Não partilhes a tua palavra-passe com ninguém. Nunca te pediremos o PIN do Orange Money.</p>
    </main>
  );
}