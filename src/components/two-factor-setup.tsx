"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ErrorMessage } from "@/components/ui";
import { t } from "@/lib/text";

export function TwoFactorSetup() {
  const router = useRouter();
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function copySetupKey() {
    setError("");
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setError(t.twoFactor.copyFailed);
    }
  }

  async function startSetup() {
    setBusy(true);
    setError("");
    setCopied(false);
    const { data, error: enrollError } = await createClient().auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Couply authenticator",
    });
    if (enrollError || data.type !== "totp") {
      setError(t.twoFactor.setupFailed);
      setBusy(false);
      return;
    }
    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret);
    setBusy(false);
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const supabase = createClient();
    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
    if (challengeError) {
      setError(t.twoFactor.verifyFailed);
      setBusy(false);
      return;
    }
    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: code.trim(),
    });
    if (verifyError) {
      setError(t.twoFactor.verifyFailed);
      setBusy(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-7 py-12">
      <div>
        <h1 className="text-3xl font-bold">{t.twoFactor.title}</h1>
        <p className="mt-2 text-sm text-ink-soft">{t.twoFactor.intro}</p>
      </div>
      {factorId ? (
        <form className="space-y-4" onSubmit={verifyCode}>
          <p className="text-sm">{t.twoFactor.scan}</p>
          <Image
            className="mx-auto h-48 w-48"
            src={qrCode}
            alt={t.twoFactor.qrAlt}
            width={192}
            height={192}
            unoptimized
          />
          <div className="space-y-2">
            <p className="break-all text-xs text-ink-soft">{t.twoFactor.manualKey} {secret}</p>
            <button
              className="secondary-button w-full"
              type="button"
              onClick={copySetupKey}
            >
              {copied ? t.twoFactor.keyCopied : t.twoFactor.copyKey}
            </button>
            <p className="text-xs text-ink-soft">{t.twoFactor.secretWarning}</p>
          </div>
          <label className="field-label">
            <span>{t.twoFactor.code}</span>
            <input
              className="field-input"
              name="code"
              placeholder={t.twoFactor.codePlaceholder}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={8}
            />
          </label>
          <button className="primary-button w-full" disabled={busy}>
            {busy ? t.twoFactor.verifying : t.twoFactor.verify}
          </button>
        </form>
      ) : (
        <button className="primary-button w-full" onClick={startSetup} disabled={busy}>
          {busy ? t.twoFactor.starting : t.twoFactor.start}
        </button>
      )}
      <ErrorMessage>{error}</ErrorMessage>
    </main>
  );
}
