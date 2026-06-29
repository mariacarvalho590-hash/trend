import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  MessageCircle,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_SLOGAN, CATEGORIES } from "@/lib/constants";

const features = [
  {
    icon: Users,
    title: "Comunidades",
    desc: "Encontre sua tribo em 14 categorias e crie a sua própria.",
  },
  {
    icon: Trophy,
    title: "Desafios",
    desc: "Participe de desafios criativos e suba no ranking.",
  },
  {
    icon: MessageCircle,
    title: "Mensagens",
    desc: "Converse em tempo real com indicador de digitação.",
  },
  {
    icon: Bell,
    title: "Notificações",
    desc: "Fique por dentro de curtidas, comentários e menções.",
  },
];

export default function LandingPage() {
  return (
    <div className="bg-background min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-4">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" asChild>
            <Link to="/auth">Entrar</Link>
          </Button>
          <Button variant="brand" asChild>
            <Link to="/auth?mode=signup">Criar conta</Link>
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 py-20 text-center">
        <div className="bg-muted text-muted-foreground mx-auto mb-6 flex w-fit items-center gap-2 rounded-full border px-4 py-1.5 text-sm">
          <Sparkles className="size-4 text-[#06B6D4]" />
          A rede social da nova geração criativa
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
          Bem-vindo ao <span className="brand-text">TrendHub</span>
        </h1>
        <p className="text-muted-foreground mx-auto mt-4 max-w-xl text-lg">
          {APP_SLOGAN}. Compartilhe ideias, participe de comunidades e desafios,
          e construa sua audiência.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" variant="brand" asChild>
            <Link to="/auth?mode=signup">
              Começar agora <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <Card key={f.title} className="text-left">
              <CardContent className="flex flex-col gap-2">
                <div className="brand-gradient flex size-10 items-center justify-center rounded-lg">
                  <f.icon className="size-5 text-white" />
                </div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="text-muted-foreground text-sm">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-center text-2xl font-bold">
          Explore por categoria
        </h2>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((c) => (
            <span
              key={c}
              className="bg-muted hover:bg-primary/10 hover:text-primary cursor-default rounded-full border px-4 py-1.5 text-sm transition-colors"
            >
              {c}
            </span>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-4xl px-4 py-20">
        <Card className="brand-gradient overflow-hidden border-0">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center text-white">
            <h2 className="text-3xl font-bold">Pronto para se conectar?</h2>
            <p className="max-w-md text-white/90">
              Junte-se a milhares de criadores no TrendHub. É grátis.
            </p>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/auth?mode=signup">Criar minha conta</Link>
            </Button>
          </CardContent>
        </Card>
      </section>

      <footer className="text-muted-foreground border-t py-8 text-center text-sm">
        © {new Date().getFullYear()} TrendHub — {APP_SLOGAN}
      </footer>
    </div>
  );
}
