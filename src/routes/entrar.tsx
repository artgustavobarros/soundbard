import { createFileRoute } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { type FormEvent, useCallback, useState } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

function Entrar() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const clearError = useCallback(() => setError(""), []);
  const togglePassword = useCallback(
    () => setPasswordVisible((visible) => !visible),
    []
  );

  const submit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/login", {
        body: new FormData(event.currentTarget),
        credentials: "same-origin",
        method: "POST",
      });
      if (response.ok) {
        window.location.replace("/");
        return;
      }
      if (response.status === 401) {
        setError("Senha incorreta. Tente novamente.");
      } else if (response.status === 429) {
        setError("Muitas tentativas. Aguarde um minuto e tente novamente.");
      } else {
        setError("Não foi possível entrar. Tente novamente.");
      }
    } catch {
      setError("Sem conexão. Verifique sua rede e tente novamente.");
    } finally {
      setPending(false);
    }
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <section aria-labelledby="login-title" className="w-full max-w-sm">
        <div className="mb-10 border-b border-(--border) pb-6">
          <h1 id="login-title">Soundbard</h1>
          <p className="mt-2 text-base text-(--muted)">
            Digite a senha para abrir sua mesa de som.
          </p>
        </div>
        <form className="space-y-5" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <div className="relative">
              <Input
                aria-describedby={error ? "password-error" : undefined}
                aria-invalid={error.startsWith("Senha incorreta")}
                autoCapitalize="none"
                autoComplete="current-password"
                className="pr-12 text-[16px] md:text-[16px]"
                id="password"
                maxLength={1024}
                name="password"
                onChange={clearError}
                required
                spellCheck={false}
                type={passwordVisible ? "text" : "password"}
              />
              <Button
                aria-controls="password"
                aria-label={passwordVisible ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={passwordVisible}
                className="absolute top-0 right-0 touch-manipulation select-none"
                onClick={togglePassword}
                size="icon"
                type="button"
                variant="ghost"
              >
                {passwordVisible ? (
                  <EyeOff aria-hidden="true" />
                ) : (
                  <Eye aria-hidden="true" />
                )}
              </Button>
            </div>
            {Boolean(error) && (
              <p
                className="text-sm text-(--destructive)"
                id="password-error"
                role="alert"
              >
                {error}
              </p>
            )}
          </div>
          <Button className="w-full" disabled={pending} type="submit">
            {pending ? "Entrando…" : "Entrar"}
          </Button>
        </form>
      </section>
    </main>
  );
}

export const Route = createFileRoute("/entrar")({
  component: Entrar,
  ssr: false,
  wrapInSuspense: true,
});
