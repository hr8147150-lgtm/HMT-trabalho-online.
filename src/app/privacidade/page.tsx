import Link from 'next/link';

export default function PrivacidadePage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 text-slate-900">
      <Link href="/" className="text-blue-800 hover:underline">← Voltar ao início</Link>
      <h1 className="text-3xl font-bold mt-6 mb-4">Privacidade</h1>

      <h2 className="text-xl font-semibold mt-6 mb-2">Que dados guardamos</h2>
      <p>O teu nome, email, data de nascimento, os documentos que enviares na candidatura e o estado da tua candidatura.</p>

      <h2 className="text-xl font-semibold mt-6 mb-2">Para que usamos</h2>
      <p>Para confirmar que tens 18 anos ou mais, ver se cumpres os requisitos, e avisar-te sobre a tua candidatura e as vagas.</p>

      <h2 className="text-xl font-semibold mt-6 mb-2">Quem vê os teus dados</h2>
      <p>Só a equipa do HMT responsável pela análise. Não vendemos os teus dados.</p>

      <h2 className="text-xl font-semibold mt-6 mb-2">Os teus direitos</h2>
      <p>Podes pedir para ver, corrigir ou apagar os teus dados. Escreve-nos através da página de Contacto.</p>
    </main>
  );
}