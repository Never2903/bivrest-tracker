import { useId } from 'react';
import type { WorldSigil } from '../../data/crownTree';

const engravings = {
  bifrost: {
    body: 'M6 46C6 26 17 12 32 12s26 14 26 34H47c0-14-6-25-15-25S17 32 17 46ZM4 46h15v7H4Zm41 0h15v7H45Z',
    lines: 'M11 45c0-17 8-29 21-29s21 12 21 29M10 49l2 2 2-2m36 0 2 2 2-2',
    facets: 'M32 2l2.5 4-2.5 4-2.5-4ZM13 12l2 3-2 3-2-3ZM51 12l2 3-2 3-2-3Z',
  },
  'world-serpent': {
    body: 'M47 25l10-6 4 9-7 6-4-1C48 45 39 52 27 52 14 52 7 43 7 32 7 20 17 10 30 10c6 0 12 2 17 8-6-3-11-4-17-2-9 2-15 8-15 16 0 8 5 13 13 13 9 0 15-6 17-14l-2-2Z',
    lines: 'M18 45l3-4m-9-3 5-2m-5-7 4 1m0-10 4 3m4-8 2 4m15 24-3-3m9-3-4-2M23 31q4-4 9 0t9 0m-16 6q4-3 8 0t7 0',
    facets: 'M53 25l3 2-3 2-2-2ZM32 3l2 3-2 3-2-3Z',
  },
  'elf-light': {
    body: 'M32 5c2 14 5 20 15 24-10 3-13 9-15 24-2-15-5-21-15-24 10-4 13-10 15-24ZM6 16c10 2 16 6 18 11C13 26 8 22 6 16Zm52 0c-10 2-16 6-18 11 11-1 16-5 18-11ZM6 42c10-1 16-5 18-11C13 32 8 36 6 42Zm52 0c-10-1-16-5-18-11 11 1 16 5 18 11Z',
    lines: 'M32 20l5 9-5 9-5-9Zm-20 1 8 4m32-4-8 4m-32 13 8-4m32 4-8-4',
    facets: 'M15 7l2 3-2 3-2-3ZM49 7l2 3-2 3-2-3ZM15 48l2 3-2 3-2-3ZM49 48l2 3-2 3-2-3Z',
  },
  flame: {
    body: 'M33 53C21 53 13 46 14 36c1-8 7-11 8-20 5 4 5 8 4 12C35 19 29 13 34 5c1 10 16 15 16 28 1 11-6 20-17 20Z',
    lines: 'M29 51c-6-4-5-10 0-15 3-3 5-6 5-11 3 6 8 9 8 15 0 5-3 10-9 12M18 45c-1-3-1-6 1-9',
    facets: 'M49 10l2 4-2 4-2-4ZM13 16l2 3-2 3-2-3ZM52 24l2 3-2 3-2-3Z',
  },
  monolith: {
    body: 'M22 49l3-32L33 6l12 9 2 34ZM13 54l5-5h32l5 5Z',
    lines: 'M33 6l2 13-1 30M25 17l10 2 10-4M28 34l9-10v14m-9-4v-9l7 7-7 9',
    facets: 'M15 22l2 4-2 4-2-4ZM51 18l2 4-2 4-2-4Z',
  },
  anvil: {
    body: 'M5 22h54l-9 8-9 3-3 8 7 6v5H19v-5l7-6-2-8-10-3ZM21 18h24l5 4H16Z',
    lines: 'M14 30h36M24 33l8 3 9-3M26 41l6 3 6-3M19 47h26',
    facets: 'M18 9l2 4-2 4-2-4ZM32 5l2 4-2 4-2-4ZM47 9l2 4-2 4-2-4Z',
  },
  frost: {
    body: 'M32 6l8 13-8 17-8-17ZM18 20l5 9-5 12-6-12ZM46 20l6 9-6 12-5-12Z',
    lines: 'M32 7v29m-8-17 8 5 8-5M18 21v19m28-19v19M7 43c9-7 19 0 26 0 9 0 13-6 24-1M13 50c8-5 16 1 24 1 6 0 10-3 14-3',
    facets: 'M10 14l2 3-2 3-2-3ZM54 14l2 3-2 3-2-3Z',
  },
  'twin-shoots': {
    body: 'M32 7q8 8 0 17-8-9 0-17ZM12 17q14 0 15 14-13 0-15-14ZM52 17q-14 0-15 14 13 0 15-14ZM8 31q15-1 19 12Q12 44 8 31ZM56 31q-15-1-19 12 15 1 19-12Z',
    lines: 'M32 16v37m-9-27 9 10 9-10M16 36l16 13 16-13m-29 17h26',
    facets: 'M18 8l1.5 3-1.5 3-1.5-3ZM46 8l1.5 3-1.5 3-1.5-3Z',
  },
  gate: {
    body: 'M12 52V29L32 9l20 20v23H41V34l-9-10-9 10v18ZM9 52h46v4H9Z',
    lines: 'M16 50V31L32 15l16 16v19m-32-7h7m18 0h7M29 52V36l3-4 3 4v16',
    facets: 'M32 3l2 3-2 3-2-3ZM8 25l2 3-2 3-2-3ZM56 25l2 3-2 3-2-3Z',
  },
} satisfies Record<WorldSigil, { body: string; lines: string; facets: string }>;

export function CrownWorldSigil({ sigil }: { sigil: WorldSigil }) {
  const metal = useId();
  const { body, lines, facets } = engravings[sigil];
  return (
    <svg className="crown-world-sigil" data-sigil={sigil} viewBox="0 0 64 60" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={metal} x1="0%" y1="0%" x2="24%" y2="100%">
          <stop stopColor="var(--star-light)" />
          <stop offset=".54" stopColor="var(--star-color)" stopOpacity=".72" />
          <stop offset="1" stopColor="var(--star-color)" stopOpacity=".19" />
        </linearGradient>
      </defs>
      <path d={body} fill={`url(#${metal})`} stroke="var(--star-light)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d={lines} fill="none" stroke="var(--star-light)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path className="crown-sigil-facets" d={facets} fill="var(--star-light)" />
    </svg>
  );
}
