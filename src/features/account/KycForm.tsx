"use client";
/** The details a scheme needs (ADR-0006): name as on PAN, date of birth (18+), PAN, email,
 *  address and a nominee. No Aadhaar. */
import { useState } from "react";
import { rpc } from "@/api/hooks";
import type { Address, Kyc, User } from "@/core/domain/identity";
import { AddressForm, EMPTY_ADDRESS } from "@/features/checkout/AddressForm";
import { errorText, fieldErrors, Notice, TextInput } from "@/ui/form";

type Draft = Omit<Kyc, "submittedAt">;

export function KycForm({
  user,
  onSaved,
  submitLabel = "Save details",
}: {
  user: User;
  onSaved: (u: User) => void;
  submitLabel?: string;
}) {
  const [d, setD] = useState<Draft>(() => {
    const k = user.kyc;
    const addr: Address = k?.address ??
      user.addresses[0] ?? { ...EMPTY_ADDRESS, name: user.name ?? "", phone: user.phone };
    return {
      fullName: k?.fullName ?? user.name ?? "",
      dob: k?.dob ?? "",
      email: k?.email ?? user.email ?? "",
      pan: k?.pan ?? "",
      address: addr,
      nominee: k?.nominee ?? { name: "", relation: "" },
    };
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-8"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErrs({});
        setError(undefined);
        try {
          onSaved(await rpc("account.kyc", { ...d, pan: d.pan.toUpperCase() }));
        } catch (x) {
          setErrs(fieldErrors(x));
          setError(errorText(x));
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-sm text-muted">About you</legend>
        <TextInput
          label="Full name, as on your PAN"
          autoComplete="name"
          value={d.fullName}
          onChange={(e) => setD({ ...d, fullName: e.target.value })}
          error={errs.fullName}
          required
        />
        <TextInput
          label="Date of birth"
          type="date"
          autoComplete="bday"
          value={d.dob}
          onChange={(e) => setD({ ...d, dob: e.target.value })}
          error={errs.dob}
          hint="Members must be 18 or over."
          required
        />
        <TextInput
          label="PAN"
          autoComplete="off"
          maxLength={10}
          value={d.pan}
          onChange={(e) =>
            setD({ ...d, pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })
          }
          error={errs.pan}
          hint="Needed for gold savings by law. Shown to our staff only masked."
          required
          className="[&_input]:uppercase"
        />
        <TextInput
          label="Email"
          type="email"
          autoComplete="email"
          value={d.email}
          onChange={(e) => setD({ ...d, email: e.target.value.trim() })}
          error={errs.email}
          hint="Receipts for every instalment go here."
          required
        />
      </fieldset>
      <fieldset>
        <legend className="mb-4 text-sm text-muted">Your address</legend>
        <AddressForm
          value={d.address}
          onChange={(a) => setD({ ...d, address: a })}
          errors={errs.address ? { line1: errs.address } : {}}
          idPrefix="kyc"
        />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-sm text-muted">
          Nominee: who can redeem if you can&apos;t
        </legend>
        <TextInput
          label="Nominee's name"
          value={d.nominee.name}
          onChange={(e) => setD({ ...d, nominee: { ...d.nominee, name: e.target.value } })}
          error={errs.nominee}
          required
        />
        <TextInput
          label="Relationship to you"
          placeholder="Spouse, daughter…"
          value={d.nominee.relation}
          onChange={(e) => setD({ ...d, nominee: { ...d.nominee, relation: e.target.value } })}
          required
        />
      </fieldset>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
