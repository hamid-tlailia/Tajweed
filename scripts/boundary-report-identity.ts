// بصمةُ ما تُخرجه الطبقتان، لمقارنة تشغيلين بالهويّة لا بالعدد.
import { createHash } from 'node:crypto';
import type { BoundaryText } from '../src/lib/boundary-text';
import { rulesAt } from '../src/lib/boundary-deps';

export function identityOf(bs: BoundaryText[]): string {
  const h = createHash('sha256');
  for (const b of bs)
    h.update(
      JSON.stringify([b.id, b.next && `${b.next.surah}:${b.next.ayah}:${b.next.index}`, b.position, b.ending, b.classes, b.traits, b.unresolved ?? '', b.wasl, b.waqf, b.cues, b.specialist.map((t) => t.q + t.note), b.boundaryExcluded, rulesAt(b)]) + '\n',
    );
  return h.digest('hex');
}
