export interface AnimalIdentity { id?: number; nombre?: string | null; caravana?: string | null }

export function hasAnimalIdentity(animal: AnimalIdentity): boolean {
  return Boolean((typeof animal.nombre === 'string' && animal.nombre.trim()) || (typeof animal.caravana === 'string' && animal.caravana.trim()));
}

export function animalLabel(animal: AnimalIdentity): string {
  const name = animal.nombre?.trim();
  const tag = animal.caravana?.trim();
  return tag ? `Caravana ${tag}${name ? ' · ' + name : ''}` : name || `Animal${animal.id ? ' #' + animal.id : ''}`;
}
