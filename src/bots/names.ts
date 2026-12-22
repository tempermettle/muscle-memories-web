export type BotId = 'timmy' | 'johnny' | 'spike';

/** Who you can play against, picked by personality rather than a difficulty slider. */
export const BOTS: { id: BotId; name: string; line: string }[] = [
  { id: 'timmy', name: 'Timmy', line: 'Wants to land the biggest hit you have ever seen.' },
  { id: 'johnny', name: 'Johnny', line: 'Is building something. You will see it when it goes off.' },
  { id: 'spike', name: 'Spike', line: 'Is here to win, and is watching how you block.' },
];
export const botName = (id: BotId): string => BOTS.find((b) => b.id === id)!.name;
