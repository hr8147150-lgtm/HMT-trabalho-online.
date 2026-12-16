import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <header className="bg-hmt-navy text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <span className="text-lg font-extrabold tracking-tight">HMT Trabalho Online</span>
          <nav className="flex gap-3 text-sm font-semibold">
            <Link href="/login" className="px-4 py-2 rounded-lg hover:bg-white/10">Entrar</Link>
            <Link href="/registo" className="px-4 py-2 rounded-lg bg-hmt-blue hover:opacity-90">Criar conta</Link>
          </nav>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <span className="text-xs font-bold uppercase tracking-wider text-hmt-blue">
          Oportunidades de trabalho remoto verificadas
        </span>
        <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold text-hmt-navy leading-tight">
          Trabalho online com segurança, para maiores de 18 anos.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-slate-600">
          Encontra oportunidades verificadas pela equipa HMT, candidata-te e acompanha o estado
          da tua candidatura num só lugar.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/registo" className="px-6 py-3 rounded-xl bg-hmt-navy text-white font-bold hover:bg-hmt-blue transition-colors">
            Criar conta de candidato
          </Link>
          <Link href="/oportunidades" className="px-6 py-3 rounded-xl border border-slate-300 font-bold text-hmt-navy hover:bg-slate-50">
            Ver oportunidades
          </Link>
        </div>
      </section>

      <section className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid gap-6 sm:grid-cols-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="font-bold text-hmt-navy">Vagas verificadas</h2>
            <p className="mt-2 text-sm text-slate-600">Cada oportunidade é analisada pela equipa antes de ser publicada.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="font-bold text-hmt-navy">Apenas maiores de 18</h2>
            <p className="mt-2 text-sm text-slate-600">O registo exige confirmação de maioridade e verificação da conta.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="font-bold text-hmt-navy">Acompanha tudo</h2>
            <p className="mt-2 text-sm text-slate-600">Vê o estado das tuas candidaturas no teu painel pessoal.</p>
          </div>
        </div>
      </section>

      <footer className="max-w-5xl mx-auto px-4 sm:px-6 py-8 text-xs text-slate-500 flex flex-wrap gap-4">
        <Link href="/contacto" className="hover:underline">Contacto</Link>
        <Link href="/privacidade" className="hover:underline">Privacidade</Link>
        <Link href="/termos" className="hover:underline">Termos</Link>
      </footer>
    </main>
  );
}