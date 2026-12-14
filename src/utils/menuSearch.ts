// Menu search order: exact match, then options starting with the query,
// pages before their tabs ("Page / Tab"), then shorter labels first.
// Values and query are already normalized by AutocompleteInput.
const menuSearchRank = (value: string, query: string) => [
  value === query ? 0 : 1,
  value.startsWith(query) ? 0 : 1,
  value.includes(" / ") ? 1 : 0,
  value.length,
];

export const sortMenuSearchOptions = (a: string, b: string, query: string) => {
  const rankA = menuSearchRank(a, query);
  const rankB = menuSearchRank(b, query);
  for (let i = 0; i < rankA.length; i++) {
    if (rankA[i] !== rankB[i]) return rankA[i] - rankB[i];
  }
  return 0;
};
