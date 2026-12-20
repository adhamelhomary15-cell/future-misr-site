import * as XLSX from "xlsx";
import type { ImportedAdmin, ImportedOutlet } from "./types";

export function normalizeEgyptianPhone(input: string): string {
  const digits = input.trim().replace(/[^\d+]/g, "");
  const national = digits.startsWith("+20")
    ? `0${digits.slice(3)}`
    : digits.startsWith("0020")
      ? `0${digits.slice(4)}`
      : digits;
  if (!/^01[0125]\d{8}$/.test(national)) {
    throw new Error("أدخل رقم موبايل مصري صحيح يبدأ بـ 01 ويتكون من 11 رقمًا.");
  }
  return national;
}

export function toInternationalPhone(phone: string): string {
  return `20${normalizeEgyptianPhone(phone).slice(1)}`;
}

export function phoneEmail(phone: string): string {
  const domain =
    import.meta.env.VITE_AUTH_EMAIL_DOMAIN || "mawaqie-almanafez.firebaseapp.com";
  return `${toInternationalPhone(phone)}@${domain}`;
}

export function noUndef<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => noUndef(item)) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, child]) => child !== undefined)
        .map(([key, child]) => [key, noUndef(child)]),
    ) as T;
  }
  return value;
}

export function driveThumbnail(value: string): string {
  if (value.startsWith("data:")) return value;
  const match = value.match(/(?:\/d\/|[?&]id=)([a-zA-Z0-9_-]+)/);
  return match
    ? `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1024`
    : value;
}

function headerKey(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/[ىي]/g, "ي")
    .replace(/[\s_-]+/g, "");
}

function getValue(row: Record<string, unknown>, names: string[]): unknown {
  const entries = Object.entries(row);
  const exact = new Set(names.map(headerKey));
  const found = entries.find(([key]) => exact.has(headerKey(key)));
  if (found) return found[1];
  const partial = entries.find(([key]) =>
    names.some((name) => headerKey(key).includes(headerKey(name))),
  );
  return partial?.[1];
}

function recordsFromText(text: string): Record<string, unknown>[] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = firstLine.includes("|") ? "|" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"' && text[index + 1] === '"' && quoted) {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift() ?? [];
  return rows.map((cells) =>
    Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""])),
  );
}

export async function readImportRows(file: File): Promise<Record<string, unknown>[]> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "xlsx" || extension === "xls") {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) throw new Error("ملف Excel لا يحتوي على ورقة بيانات.");
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  }
  if (extension === "csv" || extension === "txt") {
    return recordsFromText(await file.text());
  }
  throw new Error("الامتدادات المدعومة هي .xlsx و.csv و.txt");
}

export function mapOutletRows(rows: Record<string, unknown>[]): ImportedOutlet[] {
  return rows.flatMap((row, index) => {
    const name = String(getValue(row, ["name", "الاسم", "اسم المنفذ", "المنفذ"]) ?? "").trim();
    if (!name) return [];
    const lat = Number(getValue(row, ["lat", "latitude", "خط العرض", "خطالعرض"]));
    const lng = Number(getValue(row, ["lng", "lon", "longitude", "خط الطول", "خطالطول"]));
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new Error(`خط العرض غير صحيح في الصف ${index + 2}.`);
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new Error(`خط الطول غير صحيح في الصف ${index + 2}.`);
    }
    const status = String(getValue(row, ["status", "الحالة", "حالة المنفذ"]) ?? "متاح").trim();
    const imageValue = String(
      getValue(row, ["image", "الصورة", "رابط الصورة", "imageurl"]) ?? "",
    ).trim();
    return [{
      name,
      status,
      lat,
      lng,
      ...(imageValue ? { image: driveThumbnail(imageValue) } : {}),
    }];
  });
}

export function mapAdminRows(rows: Record<string, unknown>[]): ImportedAdmin[] {
  return rows.flatMap((row) => {
    const name = String(getValue(row, ["name", "الاسم", "اسم الأدمن", "الاسم الكامل"]) ?? "").trim();
    const phone = String(getValue(row, ["phone", "mobile", "الموبايل", "الهاتف", "رقم الموبايل"]) ?? "").trim();
    if (!name || !phone) return [];
    const password = String(getValue(row, ["password", "كلمة المرور", "كلمة السر"]) ?? "").trim();
    return [{ name, phone, ...(password ? { password } : {}) }];
  });
}
