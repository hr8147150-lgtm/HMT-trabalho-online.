# HMT — Trabalho Online (Versão Completa v2)

Plataforma profissional de trabalho remoto com início na Guiné-Bissau e expansão internacional.
Lema: **HMT — O teu talento abre caminhos.**

## 1. Instalação e Execução Local (Gratuita)
1. Instala o **Node.js 20 LTS** (`nodejs.org`).
2. Extrai o ZIP e abre o terminal na pasta `hmt-trabalho-online`.
3. Instala as dependências:
   ```bash
   npm install
   ```
4. Copia `.env.local.example` para `.env.local` e preenche as variáveis do Supabase.
5. Inicia o servidor local:
   ```bash
   npm run dev
   ```
   Acede a `http://localhost:3000`.

## 2. Configuração do Supabase (Base de Dados e Autenticação)
1. Cria um projeto gratuito em `supabase.com` (sem cartão bancário).
2. No **SQL Editor**, executa todo o conteúdo de `supabase/schema.sql`.
3. Em **Project Settings → API**, copia `Project URL`, `anon public` e `service_role` para o `.env.local`.
4. Para criar o primeiro administrador, regista uma conta normal em `/registo` e executa no SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'o-teu-email@exemplo.com';
   ```

## 3. Publicação e Indexação no Google
1. Sobe o projeto para um repositório privado no **GitHub**.
2. Importa o repositório na **Vercel** (plano Hobby gratuito) e adiciona as variáveis de ambiente (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
3. O ficheiro `src/app/sitemap.ts` gera automaticamente `/sitemap.xml` e `src/app/robots.ts` gera `/robots.txt` (bloqueando `/admin` e `/painel` dos motores de busca).
4. Após publicar num domínio público, acede ao **Google Search Console**, verifica a propriedade do domínio e submete `https://teu-dominio.com/sitemap.xml` para indexação.
