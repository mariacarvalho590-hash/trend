import { useNavigate } from "react-router-dom";
import { LogOut, Moon, Palette, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useThemeStore } from "@/store/theme";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/store/toast";

export default function SettingsPage() {
  const { theme, toggle } = useThemeStore();
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">Configurações</h1>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="size-4" /> Aparência
          </CardTitle>
          <CardDescription>Personalize o visual do TrendHub.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <Label className="flex items-center gap-2">
            <Moon className="size-4" /> Modo escuro
          </Label>
          <Switch checked={theme === "dark"} onCheckedChange={toggle} />
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4" /> Privacidade & Notificações
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <Label>Perfil privado</Label>
            <Switch />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <Label>Notificações por email</Label>
            <Switch defaultChecked />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <Label>Mostrar status de atividade</Label>
            <Switch defaultChecked />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Conta</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button
            variant="outline"
            className="justify-start"
            onClick={async () => {
              await signOut();
              navigate("/");
            }}
          >
            <LogOut className="size-4" /> Sair da conta
          </Button>
          <Button
            variant="destructive"
            className="justify-start"
            onClick={() => toast.error("Ação indisponível na demo")}
          >
            <Trash2 className="size-4" /> Excluir conta
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
