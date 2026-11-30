/* Índices por id, com erro explícito para ids duplicados ou inexistentes. */

export function indexById<T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    if (map.has(item.id)) throw new Error(`Id duplicado: ${item.id}.`);
    map.set(item.id, item);
  }
  return map;
}

export function requireById<T>(map: ReadonlyMap<string, T>, id: string, entity: string): T {
  const item = map.get(id);
  if (item === undefined) throw new Error(`${entity} inexistente: ${id}.`);
  return item;
}
