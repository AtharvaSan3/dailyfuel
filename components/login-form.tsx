
"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useState } from "react";

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const supabase = createClient();

    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      window.location.replace("/protected");

    } catch (error: unknown) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to sign in. Please try again."
      );

      setIsLoading(false);
    }
  };

  return (
    <div
      className={cn("flex flex-col gap-6", className)}
      {...props}
    >

      <Card className="rounded-2xl bg-white shadow-sm">

        <CardHeader>

          <Link
            href="/"
            className="mb-3 flex items-center gap-2 text-xl font-bold text-emerald-800"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-800 text-white">
              D
            </span>

            DailyFuel
          </Link>

          <CardTitle className="text-2xl">
            Welcome back
          </CardTitle>

          <CardDescription>
            Sign in to your DailyFuel account.
          </CardDescription>

        </CardHeader>

        <CardContent>

          <form onSubmit={handleLogin}>

            <div className="flex flex-col gap-6">

              <div className="grid gap-2">

                <Label htmlFor="email">Email</Label>

                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

              </div>

              <div className="grid gap-2">

                <div className="flex items-center justify-between gap-2">

                  <Label htmlFor="password">
                    Password
                  </Label>

                  <Link
                    href="/auth/forgot-password"
                    className="text-xs text-emerald-800 hover:underline"
                  >
                    Forgot password?
                  </Link>

                </div>

                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />

              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 p-3 text-sm text-red-600"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="w-full bg-emerald-800 hover:bg-emerald-900"
                disabled={isLoading}
              >
                {isLoading ? "Signing in..." : "Sign in"}
              </Button>

            </div>

            <div className="mt-5 text-center text-sm">

              Don&apos;t have an account?{" "}

              <Link
                href="/auth/sign-up"
                className="font-medium text-emerald-800 underline"
              >
                Create account
              </Link>

            </div>

          </form>

        </CardContent>

      </Card>

    </div>
  );
}
