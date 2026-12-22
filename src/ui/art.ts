/** The game's own pictures. Cards are drawn by scripts/card-art.mjs. */
const files = import.meta.glob<string>('../cards/art/**/*.svg', { eager: true, import: 'default' });

const find = (name: string): string | undefined => files[`../cards/art/${name}.svg`];
export const cardArt = (id: string) => find(id);
export const arenaArt = (id: string) => find(`arenas/${id}`);
export const heroArt = (id: string) => find(`heroes/${id}`);
