import { createHash, timingSafeEqual } from "node:crypto";
import type { WebinarId } from "../../../src/lib/webinarCatalog";

export const WEBINAR_AMOUNT_PAISE = 14_900;
export const WEBINAR_CURRENCY = "INR";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED";

export type WebinarRegistrationRecord = {
  registrationId: string;
  accessTokenHash: string;
  fullName: string;
  email: string;
  mobile: string;
  collegeName: string;
  department: string;
  degree: string;
  academicYear: string;
  webinarId: WebinarId;
  webinarName: string;
  amount: number;
  currency: typeof WEBINAR_CURRENCY;
  paymentStatus: PaymentStatus;
  registrationDate: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paymentVerifiedAt: string | null;
  orderCreationLeaseUntil: number;
  updatedAt: string;
};

export type RegistrationStore = {
  getWithMetadata: (key: string) => Promise<{ data: string; etag?: string } | null>;
  set: (
    key: string,
    value: string,
    options: { onlyIfNew: true } | { onlyIfMatch: string },
  ) => Promise<{ modified: boolean; etag?: string }>;
};

export const hashAccessToken = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");

export function isValidAccessToken(token: unknown): token is string {
  return typeof token === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token);
}

export function matchesAccessToken(record: WebinarRegistrationRecord, token: unknown) {
  if (!isValidAccessToken(token) || !/^[0-9a-f]{64}$/.test(record.accessTokenHash)) {
    return false;
  }
  const expected = Buffer.from(record.accessTokenHash, "hex");
  const actual = Buffer.from(hashAccessToken(token), "hex");
  return timingSafeEqual(expected, actual);
}

export async function getRegistration(
  store: RegistrationStore,
  registrationId: string,
) {
  if (!/^WR-[0-9A-F]{24}$/.test(registrationId)) return null;
  const saved = await store.getWithMetadata(`registration:${registrationId}`);
  if (!saved) return null;
  try {
    const record = JSON.parse(saved.data) as WebinarRegistrationRecord;
    if (
      record.registrationId !== registrationId ||
      typeof record.accessTokenHash !== "string" ||
      typeof record.fullName !== "string" ||
      typeof record.email !== "string" ||
      typeof record.razorpayOrderId !== "string" && record.razorpayOrderId !== null ||
      typeof record.paymentStatus !== "string"
    ) {
      throw new Error("INVALID_REGISTRATION_RECORD");
    }
    return { record, etag: saved.etag };
  } catch {
    throw new Error("INVALID_REGISTRATION_RECORD");
  }
}

export const registrationKey = (registrationId: string) =>
  `registration:${registrationId}`;

export const registrationIndexKey = (registrationDate: string, registrationId: string) => {
  const month = registrationDate.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("INVALID_REGISTRATION_DATE");
  return `registration-index:${month}:${registrationId}`;
};

export const orderIndexKey = (orderId: string) =>
  `order-index:${createHash("sha256").update(orderId, "utf8").digest("hex")}`;

export async function ensureIndexEntry(
  store: RegistrationStore,
  key: string,
  value: string,
) {
  const created = await store.set(key, value, { onlyIfNew: true });
  if (created.modified) return;
  const existing = await store.getWithMetadata(key);
  if (existing?.data !== value) throw new Error("BLOB_INDEX_CONFLICT");
}
