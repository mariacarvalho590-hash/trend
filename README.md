# TrendHub

> **Conecte-se, crie e inspire-se** — uma rede social completa construída com Vite + React + TypeScript, shadcn/ui, Tailwind CSS v4 e Supabase.

![stack](https://img.shields.io/badge/Vite-6-646CFF) ![react](https://img.shields.io/badge/React-19-61DAFB) ![tailwind](https://img.shields.io/badge/Tailwind-v4-38BDF8) ![supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20DB%20%7C%20Storage-3FCF8E)

## ✨ Recursos

- 🔐 **Autenticação** Supabase (email/senha, recuperação de senha, Google opcional)
- 👤 **Perfis** com avatar, banner, bio, links sociais e níveis
- 📱 **Feed** cronológico com curtir, comentar (@menções), compartilhar e salvar
- 🏘️ **Comunidades** com categorias, regras, membros e papéis (admin/mod/membro)
- 🏆 **Desafios** com CRUD, status (ativo/em breve/encerrado), ranking e prêmios
- 💬 **Chat** com histórico, indicador de "digitando...", lida e silenciar
- 🔔 **Notificações** (seguir, curtir, comentar, mencionar, responder)
- 🌗 **Modo claro/escuro** com a paleta oficial do TrendHub
- 📱 **Responsivo** mobile-first

## 🎨 Paleta

| Cor | Hex |
|-----|-----|
| Ciano | `#06B6D4` |
| Azul | `#2563EB` |
| Violeta | `#8B5CF6` |
| Cinza | `#64748B` |
| Escuro | `#0F172A` |

## 🚀 Início rápido

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env.local
# edite .env.local com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY

# 3. Rodar em desenvolvimento
npm run dev
```

> 💡 **Modo demo:** Sem credenciais do Supabase a aplicação roda com dados de
> demonstração para você explorar a interface. Assim que preencher o
> `.env.local`, todos os dados passam a vir do banco real.

## 🗄️ Configurar o Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Em **SQL Editor**, cole e execute o arquivo [`supabase/supabase.sql`](supabase/supabase.sql).
   Ele cria todas as 12 tabelas, RLS, triggers, buckets de storage e realtime.
3. Em **Authentication → Providers → Email**, **desmarque "Confirm email"** (para testes).
4. (Opcional) Habilite o provedor **Google** e adicione as URLs de redirect.
5. Copie a **Project URL** e a **anon key** (Project Settings → API) para o `.env.local`.

### Buckets de Storage (criados pelo SQL)

`avatars` · `banners` · `posts` · `community_avatars` — todos públicos.

## 📂 Estrutura

```
src/
├── components/
│   ├── ui/        # componentes shadcn/ui
│   ├── features/  # componentes de domínio (PostCard, ChallengeCard, ...)
│   └── layout/    # Sidebar, AppLayout, ThemeToggle, ...
├── pages/         # as 13 telas
├── hooks/         # useAuth, usePosts, useMediaQuery
├── lib/           # supabase, utils, constants, demo
├── types/         # interfaces TypeScript + tipos do banco
├── store/         # estado global (zustand): auth, theme, toast
├── App.tsx
├── main.tsx
└── index.css      # tema Tailwind v4 + paleta
```

## ☁️ Deploy na Vercel

1. Faça push para o GitHub.
2. Importe o repositório na [Vercel](https://vercel.com).
3. Framework preset: **Vite** (build: `npm run build`, output: `dist`).
4. Adicione as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
5. Deploy 🎉. O `vercel.json` já trata o roteamento SPA.

## 🧰 Scripts

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Type-check + build de produção |
| `npm run preview` | Pré-visualizar build |

## 🛠️ Stack

Vite 6 · React 19 · TypeScript 5 · Tailwind CSS v4 (`@tailwindcss/postcss`) · shadcn/ui (Radix) · Supabase JS · React Router 7 · Zustand · lucide-react · date-fns.

---

© TrendHub — Conecte-se, crie e inspire-se.
