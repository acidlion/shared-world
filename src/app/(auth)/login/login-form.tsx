"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestMagicLink, type LoginFormState } from "./actions";

interface LoginFormProps {
  initialError?: string;
  nextPath?: string;
}

const INITIAL_STATE: LoginFormState = { status: "idle" };

export function LoginForm({ initialError, nextPath }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    requestMagicLink,
    INITIAL_STATE
  );

  const errorMessage =
    state.status === "error"
      ? state.message
      : state.status === "idle"
        ? initialError
        : undefined;

  if (state.status === "success") {
    return (
      <div
        role="status"
        className="space-y-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm"
      >
        <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Enlace enviado</span>
        </div>
        <p className="text-muted-foreground">
          Revisa la bandeja de entrada (o spam) de{" "}
          <span className="font-medium text-foreground">{state.email}</span> y
          abre el enlace para entrar a la aplicación.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      <div className="space-y-2">
        <Label htmlFor="email">Correo autorizado</Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="tu-correo@ejemplo.com"
          autoComplete="email"
          required
          disabled={isPending}
        />
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Enviando enlace...
          </>
        ) : (
          <>
            <Mail className="mr-2 h-4 w-4" />
            Enviar enlace de acceso
          </>
        )}
      </Button>
    </form>
  );
}