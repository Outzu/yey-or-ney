import type { DailyLimit, PointsRecord } from './types';

/**
 * Hotărăște, fără să scrie nimic, cât se poate acorda pentru o cheie. Ambele depozite o apelează
 * din interiorul operației lor atomice, deci regula e aceeași în memorie și în Firestore.
 */
export function grant(
  record: PointsRecord,
  key: string,
  points: number,
  limit?: DailyLimit,
): { points: number; daily?: NonNullable<PointsRecord['daily']> } | undefined {
  if (key in record.earned || points <= 0) return undefined;
  if (!limit) return { points };
  const today = record.daily?.day === limit.day ? record.daily : { day: limit.day, total: 0, kinds: {} };
  const used = today.kinds[limit.kind] ?? 0;
  const granted = Math.min(points, limit.perKind - used, limit.overall - today.total);
  if (granted <= 0) return undefined;
  return {
    points: granted,
    daily: { day: limit.day, total: today.total + granted, kinds: { ...today.kinds, [limit.kind]: used + granted } },
  };
}
