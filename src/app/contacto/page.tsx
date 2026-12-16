import Link from 'next/link';

export default function ContactoPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 text-slate-900">
      <Link href="/" className="text-blue-800 hover:underline">← Voltar ao início</Link>
      <h1 className="text-3xl font-bold mt-6 mb-4">Contacto</h1>
      <p className="mb-4">
        Tens uma dúvida sobre a tua candidatura ou sobre uma vaga? Fala connosco.
      </p>
      <ul className="space-y-2">
        <li><strong>Email:</strong> hamiltonmam@icloud.com </li>
        <li><strong>WhatsApp:</strong> +245 957797934</li>
        <li><strong>Local:</strong> Bissau, Guiné-Bissau</li>
      </ul>
      <p className="mt-6 text-slate-700">
        Nunca te pediremos a palavra-passe da tua conta nem o PIN do Orange Money.
      </p>
    </main>
  );
}