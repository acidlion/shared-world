import { Suspense } from "react";
import { Lock } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

interface LoginPageProps {
  searchParams: Promise<{
    error?: string | string[];
    next?: string | string[];
  }>;
}

function getFirstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function resolveErrorMessage(code: string | undefined): string | undefined {
  switch (code) {
    case "unauthorized":
      return "Acceso denegado: tu cuenta no pertenece a los usuarios autorizados.";
    case "auth_callback_failed":
      return "El enlace de acceso expiró o ya fue utilizado. Solicita uno nuevo.";
    default:
      return undefined;
  }
}

async function LoginFormContainer({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const errorCode = getFirstParam(params.error);
  const nextPath = getFirstParam(params.next);
  const initialError = resolveErrorMessage(errorCode);

  return <LoginForm initialError={initialError} nextPath={nextPath} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Lock className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl">Shared World</CardTitle>
          <CardDescription>
            Espacio privado para dos usuarios. Ingresa tu correo autorizado para
            recibir un enlace de acceso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div className="h-32 animate-pulse rounded-lg bg-muted/50" />
            }
          >
            <LoginFormContainer searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}