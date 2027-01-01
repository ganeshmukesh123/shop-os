import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { CoreError, validPin } from "@shopos/core";

const COST = 2 ** 17;
const PREFIX = "scrypt$131072$8$1";
const FORMAT = /^scrypt\$131072\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{64})$/;
export function isPinHash(value: unknown) {
  return typeof value === "string" && FORMAT.test(value);
}
function derive(pin: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      pin,
      salt,
      32,
      { cost: COST, blockSize: 8, parallelization: 1, maxmem: 256 * 1024 * 1024 },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });
}
export async function hashPin(pin: string): Promise<string> {
  if (!validPin(pin)) throw new CoreError("INVALID_PIN", "Enter 4 to 6 digits.");
  return hashSecret(pin);
}
export async function hashSecret(pin: string) {
  const salt = randomBytes(16);
  const key = await derive(pin, salt);
  return [PREFIX, salt.toString("hex"), key.toString("hex")].join("$");
}
export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  return validPin(pin) && verifySecret(pin, stored);
}
export async function verifySecret(pin: string, stored: string) {
  const match = FORMAT.exec(stored);
  if (!match) return false;
  const key = await derive(pin, Buffer.from(match[1]!, "hex"));
  return timingSafeEqual(key, Buffer.from(match[2]!, "hex"));
}
