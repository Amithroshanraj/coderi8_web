import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";
import { createHash, createHmac } from "node:crypto";
import {
  validateRegistration,
  type NormalizedRegistration,
  type WebinarId,
  webinars,
} from "../../src/lib/webinarCatalog";
import {
  ensureIndexEntry,
  hashAccessToken,
  registrationIndexKey,
  registrationKey,
  type RegistrationStore,
  type WebinarRegistrationRecord,
  WEBINAR_AMOUNT_PAISE,
  WEBINAR_CURRENCY,
} from "./_shared/webinarState";

type StateStore = RegistrationStore;

type SavedRegistration = {
  state: "saved";
  fingerprint: string;
  response: { registrationId: string; webinarId: WebinarId; paymentStatus: "PENDING" };
};
type ProcessingRegistration = {
  state: "processing";
  fingerprint: string;
  leaseUntil: number;
};
type RegistrationState = SavedRegistration | ProcessingRegistration;

type HandlerDependencies = {
  store: StateStore;
  env: Record<string, string | undefined>;
  now?: () => Date;
};

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const LOCK_LEASE_MS = 2 * 60 * 1000;
const MAX_BODY_BYTES = 8 * 1024;

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function requiredConfig(env: Record<string, string | undefined>) {
  const idempotencySecret = env.WEBINAR_IDEMPOTENCY_SECRET;
  return idempotencySecret && idempotencySecret.length >= 32 ? idempotencySecret : null;
}

function createRegistrationId(secret: string, registration: NormalizedRegistration) {
  const uniqueStudentKey = `${registration.webinarId}\u0000${registration.email.toLowerCase()}`;
  return `WR-${createHmac("sha256", secret).update(uniqueStudentKey).digest("hex").slice(0, 24).toUpperCase()}`;
}

async function claimIdempotency(
  store: StateStore,
  key: string,
  fingerprint: string,
  now: number,
) {
  const processing: ProcessingRegistration = {
    state: "processing",
    fingerprint,
    leaseUntil: now + LOCK_LEASE_MS,
  };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const existing = await store.getWithMetadata(key);
    if (!existing) {
      const created = await store.set(key, JSON.stringify(processing), { onlyIfNew: true });
      if (created.modified) return { claimed: true, etag: created.etag };
      continue;
    }

    let state: RegistrationState;
    try {
      state = JSON.parse(existing.data) as RegistrationState;
    } catch {
      throw new Error("IDEMPOTENCY_STATE_INVALID");
    }
    if (state.fingerprint !== fingerprint) throw new Error("IDEMPOTENCY_CONFLICT");
    if (state.state === "saved") return { claimed: false, saved: state.response };
    if (state.leaseUntil > now) return { claimed: false, inProgress: true };
    if (!existing.etag) throw new Error("IDEMPOTENCY_STATE_INVALID");
    const replaced = await store.set(key, JSON.stringify(processing), {
      onlyIfMatch: existing.etag,
    });
    if (replaced.modified) return { claimed: true, etag: replaced.etag };
  }
  return { claimed: false, inProgress: true };
}

async function enforceRateLimit(
  store: StateStore,
  ip: string,
  secret: string,
  now: number,
) {
  const key = `rate:${createHmac("sha256", secret).update(ip).digest("hex")}`;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const existing = await store.getWithMetadata(key);
    let count = 0;
    let windowStart = now;
    if (existing) {
      if (!existing.etag) throw new Error("RATE_LIMIT_STATE_MISSING_ETAG");
      const previous = JSON.parse(existing.data) as { count: number; windowStart: number };
      if (now - previous.windowStart < RATE_LIMIT_WINDOW_MS) {
        count = previous.count;
        windowStart = previous.windowStart;
      }
    }
    if (count >= RATE_LIMIT_MAX) {
      return Math.max(1, Math.ceil((windowStart + RATE_LIMIT_WINDOW_MS - now) / 1000));
    }
    const next = JSON.stringify({ count: count + 1, windowStart });
    const result = existing
      ? await store.set(key, next, { onlyIfMatch: existing.etag })
      : await store.set(key, next, { onlyIfNew: true });
    if (result.modified) return 0;
  }
  throw new Error("RATE_LIMIT_CONTENTION");
}

function getFingerprint(registration: NormalizedRegistration) {
  const { idempotencyKey: _idempotencyKey, ...data } = registration;
  return hash(JSON.stringify(data));
}

export function createRegistrationHandler(dependencies: HandlerDependencies) {
  const now = dependencies.now ?? (() => new Date());
  const secret = requiredConfig(dependencies.env);

  return async (request: Request, context?: Pick<Context, "ip">) => {
    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Use POST to submit a registration." });
    }
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        if (new URL(origin).origin !== new URL(request.url).origin) {
          return jsonResponse(403, { error: "Registration requests must come from this website." });
        }
      } catch {
        return jsonResponse(403, { error: "Registration requests must come from this website." });
      }
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: "The submitted form is too large." });
    }
    if (!secret) {
      return jsonResponse(503, {
        error: "Registration is temporarily unavailable because server setup is incomplete.",
        retryable: false,
      });
    }

    const timestamp = now();
    try {
      const retryAfter = await enforceRateLimit(
        dependencies.store,
        context?.ip || "unknown",
        secret,
        timestamp.getTime(),
      );
      if (retryAfter > 0) {
        return jsonResponse(429, {
          error: "Too many registration attempts. Please wait before trying again.",
          retryAfterSeconds: retryAfter,
        });
      }
    } catch {
      console.error("Webinar registration rate limiter failed");
      return jsonResponse(503, {
        error: "Registration is temporarily unavailable. Please try again shortly.",
        retryable: true,
      });
    }

    let body: unknown;
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
        return jsonResponse(413, { error: "The submitted form is too large." });
      }
      body = JSON.parse(text);
    } catch {
      return jsonResponse(400, { error: "The form data could not be read." });
    }

    const validation = validateRegistration(body);
    if (validation.valid === false) {
      return jsonResponse(400, {
        error: "Please correct the highlighted fields and try again.",
        fieldErrors: validation.errors,
      });
    }

    const registration = validation.value;
    const registrationId = createRegistrationId(secret, registration);
    const stateKey = `submission:${hash(registration.idempotencyKey)}`;
    const fingerprint = getFingerprint(registration);
    let claim;
    try {
      claim = await claimIdempotency(
        dependencies.store,
        stateKey,
        fingerprint,
        timestamp.getTime(),
      );
    } catch (error) {
      if (error instanceof Error && error.message === "IDEMPOTENCY_CONFLICT") {
        return jsonResponse(409, {
          error: "This retry token belongs to a different form submission. Refresh and submit again.",
          retryable: false,
        });
      }
      console.error("Webinar registration idempotency storage failed");
      return jsonResponse(503, {
        error: "We could not safely prepare your registration. Please retry using the same form.",
        retryable: true,
      });
    }

    if (claim.saved) return jsonResponse(200, { ...claim.saved, replayed: true });
    if (!claim.claimed) {
      return jsonResponse(409, {
        error: "This registration is still being processed. Please retry in a few seconds.",
        retryable: true,
      });
    }

    const releaseClaim = async () => {
      if (!claim.etag) return;
      try {
        await dependencies.store.set(
          stateKey,
          JSON.stringify({ state: "processing", fingerprint, leaseUntil: 0 }),
          { onlyIfMatch: claim.etag },
        );
      } catch {
        console.error("Unable to release webinar registration retry lock");
      }
    };

    try {
      const selectedWebinar = webinars.find((webinar) => webinar.id === registration.webinarId);
      if (!selectedWebinar) throw new Error("WEBINAR_NOT_FOUND");
      const result = {
        registrationId,
        webinarId: registration.webinarId,
        paymentStatus: "PENDING" as const,
      };
      const record: WebinarRegistrationRecord = {
        registrationId,
        accessTokenHash: hashAccessToken(registration.idempotencyKey),
        fullName: registration.fullName,
        email: registration.email,
        mobile: registration.mobile,
        collegeName: registration.collegeName,
        department: registration.department,
        degree: registration.degree,
        academicYear: registration.academicYear,
        webinarId: registration.webinarId,
        webinarName: selectedWebinar.name,
        amount: WEBINAR_AMOUNT_PAISE,
        currency: WEBINAR_CURRENCY,
        paymentStatus: "PENDING",
        registrationDate: timestamp.toISOString(),
        razorpayOrderId: null,
        razorpayPaymentId: null,
        paymentVerifiedAt: null,
        orderCreationLeaseUntil: 0,
        updatedAt: timestamp.toISOString(),
      };

      const registrationKeyName = registrationKey(registrationId);
      const stored = await dependencies.store.set(registrationKeyName, JSON.stringify(record), {
        onlyIfNew: true,
      });
      if (!stored.modified) {
        const existing = await dependencies.store.getWithMetadata(registrationKeyName);
        const existingRecord = existing
          ? JSON.parse(existing.data) as WebinarRegistrationRecord
          : null;
        if (
          !existingRecord ||
          existingRecord.accessTokenHash !== record.accessTokenHash ||
          existingRecord.fullName !== record.fullName ||
          existingRecord.email !== record.email ||
          existingRecord.mobile !== record.mobile ||
          existingRecord.collegeName !== record.collegeName ||
          existingRecord.department !== record.department ||
          existingRecord.degree !== record.degree ||
          existingRecord.academicYear !== record.academicYear ||
          existingRecord.webinarId !== record.webinarId
        ) {
          await releaseClaim();
          return jsonResponse(409, {
            error: "You already have a registration for this webinar. Use its payment retry option.",
            retryable: false,
          });
        }
      }

      await ensureIndexEntry(
        dependencies.store,
        registrationIndexKey(record.registrationDate, registrationId),
        registrationId,
      );

      const savedState: SavedRegistration = {
        state: "saved",
        fingerprint,
        response: result,
      };
      if (!claim.etag) throw new Error("IDEMPOTENCY_LOCK_MISSING_ETAG");
      const completed = await dependencies.store.set(stateKey, JSON.stringify(savedState), {
        onlyIfMatch: claim.etag,
      });
      if (!completed.modified) throw new Error("IDEMPOTENCY_LOCK_LOST");
      return jsonResponse(201, result);
    } catch {
      await releaseClaim();
      console.error("Webinar registration storage failed");
      return jsonResponse(503, {
        error: "We could not confirm that your registration was saved. Please retry this form safely.",
        retryable: true,
      });
    }
  };
}

export default async (request: Request, context: Context) => {
  if (!requiredConfig(process.env)) {
    return jsonResponse(503, {
      error: "Registration is temporarily unavailable because server setup is incomplete.",
      retryable: false,
    });
  }
  const handler = createRegistrationHandler({
    store: getStore("webinar-registration-state", { consistency: "strong" }) as StateStore,
    env: process.env,
  });
  return handler(request, context);
};
