import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { ApiError } from "../lib/api";
import { DemoBoard } from "../components/DemoBoard";
import { Logo } from "../components/Layout";
import { PortfolioCredit } from "../components/PortfolioNotice";
import { useTitle } from "../lib/title";
import { Alert, Button, TextField } from "../components/ui";

type Errors = Partial<Record<"name" | "email" | "password", string>>;

function fieldErrors(err: unknown): Errors {
  if (err instanceof ApiError && err.details) {
    return Object.fromEntries(Object.entries(err.details).map(([k, v]) => [k, v[0]]));
  }
  return {};
}

function AuthShell({ title, children, footer }: { title: string; children: React.ReactNode; footer: React.ReactNode }) {
  useTitle(title);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(26rem,2fr)_3fr]">
      <main className="flex flex-col bg-white px-5 py-6 sm:px-10 lg:py-8">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="mb-6 text-3xl font-bold tracking-tight">{title}</h1>
          <TryDemo />
          {children}
          <p className="mt-6 text-sm text-ink-soft">{footer}</p>
        </div>
        <PortfolioCredit className="text-sm text-ink-soft" />
      </main>
      <aside aria-label="Sample board" className="flex flex-col justify-center bg-ink px-5 py-12 text-white sm:px-10 lg:px-14">
        <div className="mx-auto w-full max-w-2xl">
          <p className="mb-8 max-w-[18ch] text-3xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl">
            See what's left, and who has it.
          </p>
          <DemoBoard />
        </div>
      </aside>
    </div>
  );
}

function TryDemo() {
  const { startDemo } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  async function onClick() {
    setStarting(true);
    setError(null);
    try {
      // Signing in redirects to the projects page.
      await startDemo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The demo couldn't start");
      setStarting(false);
    }
  }

  return (
    <div className="mb-7 border-b border-line pb-7">
      <Button onClick={() => void onClick()} loading={starting} className="w-full py-2.5">
        Try the demo
      </Button>
      <p className="mt-2.5 text-sm text-ink-soft">Your own sample projects, no account needed.</p>
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    const local: Errors = {};
    if (!email.includes("@")) local.email = "Enter a valid email";
    if (!password) local.password = "Enter your password";
    setErrors(local);
    setError(null);
    if (Object.keys(local).length) return;

    setSubmitting(true);
    try {
      await login(email, password);
      navigate((location.state as { from?: string } | null)?.from ?? "/", { replace: true });
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      if (!Object.keys(fields).length) setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Log in to TaskFlow"
      footer={
        <>
          New here?{" "}
          <Link to="/register" className="font-medium text-pine underline underline-offset-3 hover:text-pine-dark">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <TextField label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password}
        />
        <Button type="submit" variant="secondary" className="w-full" loading={submitting}>
          Log in
        </Button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    const local: Errors = {};
    if (!name) local.name = "Enter your name";
    if (!email.includes("@")) local.email = "Enter a valid email";
    if (password.length < 8) local.password = "Password must be at least 8 characters";
    setErrors(local);
    setError(null);
    if (Object.keys(local).length) return;

    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate("/", { replace: true });
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      if (!Object.keys(fields).length) setError(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-pine underline underline-offset-3 hover:text-pine-dark">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <TextField label="Name" name="name" autoComplete="name" maxLength={80} required error={errors.name} />
        <TextField label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          required
          hint="At least 8 characters"
          error={errors.password}
        />
        <Button type="submit" variant="secondary" className="w-full" loading={submitting}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
