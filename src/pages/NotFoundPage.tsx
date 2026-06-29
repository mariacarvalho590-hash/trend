import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/Logo";

export default function NotFoundPage() {
  return (
    <div className="bg-background flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
      <Logo />
      <h1 className="brand-text text-6xl font-extrabold">404</h1>
      <p className="text-muted-foreground">Página não encontrada.</p>
      <Button variant="brand" asChild>
        <Link to="/feed">Voltar ao feed</Link>
      </Button>
    </div>
  );
}
