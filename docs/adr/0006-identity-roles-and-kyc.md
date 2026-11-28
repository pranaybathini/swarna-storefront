# ADR-0006: One identity, guest and member sides, an admin console, and minimal KYC

- Status: accepted
- Date: 2026-11-28

## Context

Both the shop and the schemes need a guest side (browse, calculate, guest checkout) and a
signed-in side (orders, collection, scheme passbooks), and the store needs an admin console for
both. The showcase also has to run fully in the browser on Vercel, with no server.

## Decision

- **One customer identity** covers the shop and schemes. Sign-in is by mobile + OTP, which is
  what Indian buyers expect. The OTP sits behind a `Notifier` port: in the demo, the code is
  shown on screen. In MySQL mode it's logged by the server, and a real SMS provider is a
  swap-in adapter (covered in the blog, not shipped).
- **Guest side:** browse, the rate charts, the scheme calculator, and guest checkout (contact
  - address only). A guest cart merges into the account on sign-in.
- **Roles:** `customer`, `staff`, `owner`. Admin lives at `/admin` and has two areas, _Shop_
  (rates board, catalogue, orders, offers, settings) and _Schemes_ (plans, members, collections
  due, maturity, liability). Staff see PII masked (phone `98•••••210`, PAN `ABCDE••••F`), while
  the owner sees it in full and every reveal is written to an audit log.
- **Sessions:**
  - MySQL mode uses an opaque random token in an `HttpOnly; Secure; SameSite=Lax` cookie,
    stored hashed (SHA-256) in `sessions`. Staff and owner sign in the same way (OTP to their
    registered number); there are no passwords to store, leak or reset. The token reaches the
    browser through a transport-supplied sink (HttpOnly cookie on the server, localStorage in the
    browser-only demo) and never appears in a procedure result.
  - Browser mode keeps the session in IndexedDB, and every "account" lives on that device.
  - Authorisation is checked in use cases (`ctx.actor`), never only in the UI.
- **KYC for schemes:** full name, mobile (verified by OTP), email, date of birth, address,
  PAN, and a nominee (name, relationship). We **do not collect Aadhaar**, since PAN plus a
  verified mobile is enough for a jewellery advance. PAN is validated by format only, and
  verifying it is out of scope. KYC is stored once on the customer and reused at checkout,
  where the PAN gate above ₹2 L (docs/01 §4.4) is pre-filled.
- **DPDP:** customers can see, export and delete their data. A deletion that has an open
  scheme or an order still in its return window is refused with the reason.

## Consequences

- The ports grow by `UserRepo`, `SessionRepo`, `SchemeRepo`, `OrderRepo`, `Notifier`,
  `PaymentGateway`, and all of them are covered by the contract tests.
- The demo offers persona buttons (_Ananya, guest shopper_; _Pranay, scheme member_;
  _Owner_), so reviewers see every side in one click.
