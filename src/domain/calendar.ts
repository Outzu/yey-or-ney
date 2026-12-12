import type { EventRecord } from "./types";

const escapeText = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** RFC 5545: maximum 75 de octeți pe linie, fără a tăia un caracter UTF-8. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      lines.push(current);
      current = " ";
      bytes = 1;
    }
    current += char;
    bytes += size;
  }
  lines.push(current);
  return lines.join("\r\n");
}

const utcStamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateStamp = (day: string) => day.replaceAll("-", "");

function dayAfter(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function eventToIcs(event: EventRecord, url: string, now: Date): string {
  const starts = event.sets.map((set) => Date.parse(set.start));
  const ends = event.sets.map((set) => Date.parse(set.end));
  // Festivalurile pe mai multe zile sau fără ore anunțate ocupă zile întregi.
  const timed = event.sets.length > 0 && event.startDate === event.endDate;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yey or Ney//RO",
    "BEGIN:VEVENT",
    `UID:${event.slug}@yey-or-ney`,
    `DTSTAMP:${utcStamp(now)}`,
    ...(timed
      ? [
          `DTSTART:${utcStamp(new Date(Math.min(...starts)))}`,
          `DTEND:${utcStamp(new Date(Math.max(...ends)))}`,
        ]
      : [
          `DTSTART;VALUE=DATE:${dateStamp(event.startDate)}`,
          // DTEND este exclusiv
          `DTEND;VALUE=DATE:${dateStamp(dayAfter(event.endDate))}`,
        ]),
    `SUMMARY:${escapeText(event.title)}`,
    `LOCATION:${escapeText(`${event.venue}, ${event.city}`)}`,
    `GEO:${event.lat};${event.lng}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
