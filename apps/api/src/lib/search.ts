// Prisma's `contains` maps to SQL LIKE, where % and _ are wildcards. A visitor
// searching for "%" should not match every row, so both are escaped here.
export function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}
