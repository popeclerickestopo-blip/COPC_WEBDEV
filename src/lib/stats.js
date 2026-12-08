export const BUCKETS = ['Assessed', 'Under review', 'Returned', 'Not submitted'];

export function countBuckets(items) {
  const c = { Assessed: 0, 'Under review': 0, Returned: 0, 'Not submitted': 0 };
  for (const i of items) c[i.bucket] += 1;
  return c;
}
export const pct = (n, total) => (total ? Math.round((n * 100) / total) : 0);

// Waiting for the Coordinator's check, or accepted and waiting for the assessment.
export const isWaiting = (r) => !!r && r.bucket === 'Under review' && r.review !== 'Evidence accepted';
export const isToAssess = (r) => !!r && r.review === 'Evidence accepted' && r.assessment === 'Not assessed';

export function byArea(rows, areas) {
  return areas.map((area) => {
    const own = rows.filter((r) => r.indicator.areaId === area.id);
    return { area, total: own.length, counts: countBuckets(own), rows: own };
  });
}
