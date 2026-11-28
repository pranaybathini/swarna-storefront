"use client";
import type { Address } from "@/core/domain/identity";
import { STATES, type StateCode } from "@/core/domain/gst";
import { SelectInput, TextInput } from "@/ui/form";

export const EMPTY_ADDRESS: Address = {
  name: "",
  phone: "",
  line1: "",
  city: "",
  state: "36",
  pin: "",
};

const STATE_LIST = (Object.entries(STATES) as [StateCode, string][]).sort((a, b) =>
  a[1].localeCompare(b[1]),
);

/** A delivery address. Field names match AddressSchema so server errors land on the right field. */
export function AddressForm({
  value,
  onChange,
  errors = {},
  idPrefix = "addr",
}: {
  value: Address;
  onChange: (a: Address) => void;
  errors?: Record<string, string>;
  idPrefix?: string;
}) {
  const set = (k: keyof Address) => (e: { target: { value: string } }) =>
    onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2" data-form={idPrefix}>
      <TextInput
        label="Recipient's name"
        autoComplete="shipping name"
        value={value.name}
        onChange={set("name")}
        error={errors.name}
        required
      />
      <TextInput
        label="Their mobile"
        type="tel"
        inputMode="numeric"
        autoComplete="shipping tel-national"
        maxLength={10}
        value={value.phone}
        onChange={(e) =>
          onChange({ ...value, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })
        }
        error={errors.phone}
        hint="The courier calls this number."
        required
      />
      <TextInput
        className="sm:col-span-2"
        label="House, building and street"
        autoComplete="shipping address-line1"
        value={value.line1}
        onChange={set("line1")}
        error={errors.line1}
        required
      />
      <TextInput
        className="sm:col-span-2"
        label="Area or landmark (optional)"
        autoComplete="shipping address-line2"
        value={value.line2 ?? ""}
        onChange={(e) =>
          onChange({
            ...value,
            ...(e.target.value ? { line2: e.target.value } : { line2: undefined }),
          } as Address)
        }
      />
      <TextInput
        label="City"
        autoComplete="shipping address-level2"
        value={value.city}
        onChange={set("city")}
        error={errors.city}
        required
      />
      <TextInput
        label="PIN code"
        inputMode="numeric"
        autoComplete="shipping postal-code"
        maxLength={6}
        value={value.pin}
        onChange={(e) => onChange({ ...value, pin: e.target.value.replace(/\D/g, "").slice(0, 6) })}
        error={errors.pin}
        required
      />
      <SelectInput
        className="sm:col-span-2"
        label="State"
        autoComplete="shipping address-level1"
        value={value.state}
        onChange={set("state")}
        hint="Decides whether GST is split as CGST + SGST or charged as IGST."
      >
        {STATE_LIST.map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </SelectInput>
    </div>
  );
}

export const addressLine = (a: Address) =>
  [a.line1, a.line2, a.city, `${STATES[a.state]} ${a.pin}`].filter(Boolean).join(", ");

export function addressComplete(a: Address) {
  return (
    a.name.trim().length >= 2 &&
    /^[6-9]\d{9}$/.test(a.phone) &&
    a.line1.trim().length >= 4 &&
    a.city.trim().length >= 2 &&
    /^[1-9]\d{5}$/.test(a.pin)
  );
}
