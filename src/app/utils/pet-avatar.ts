export function petAvatar(pet: { species: string; breed?: string }): string {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const species = normalize(pet.species || '');
  const breed = normalize(pet.breed || '');
  const base = '/assets/images/mascotas/';
  if (species === 'perro') {
    if (breed.includes('golden')) return base + 'golden.jpg';
    if (/bichon|maltes/.test(breed)) return base + 'perro-pequeno.jpg';
    return base + 'perro.jpg';
  }
  if (species === 'gato') return base + 'gato.jpg';
  if (species === 'ave') return base + 'ave.svg';
  return base + 'otro.svg';
}
