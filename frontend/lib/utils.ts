export function formatMeetingCode(code: string): string {
  const digits = code.replace(/\D/g, "");
  if (digits.length !== 10) return code;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

export function extractMeetingCode(input: string): string {
  const trimmed = input.trim();

  try {
    const url = new URL(trimmed);
    const queryCode = url.searchParams.get("meetingId");
    if (queryCode) return queryCode.replace(/\D/g, "");
  } catch {
    // The input may be a plain meeting ID rather than a URL.
  }

  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}
