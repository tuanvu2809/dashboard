import clsx, { ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Format currency
export function formatVND(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

// Format compact currency (Tr, Tỉ)
export function formatCompactVND(value: number) {
  if (value >= 1_000_000_000) {
    return (value / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tỉ ₫";
  }
  if (value >= 1_000_000) {
    return (value / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "tr ₫";
  }
  if (value >= 1_000) {
    return (value / 1_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "k ₫";
  }
  return value.toLocaleString("vi-VN") + " ₫";
}

// Format numbers
export function formatNum(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value);
}

// Format compact numbers
export function formatCompactNum(value: number) {
  if (value >= 1_000_000_000) {
    return (value / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "T";
  }
  if (value >= 1_000_000) {
    return (value / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "tr";
  }
  if (value >= 1_000) {
    return (value / 1_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "k";
  }
  return value.toLocaleString("vi-VN");
}
