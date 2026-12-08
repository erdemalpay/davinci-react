import { ReleaseNoteItem } from "../types";

const ITEMS_SEPARATOR = "\n";
const TITLE_DESC_SEP = " | ";

export function parseItemsText(text: string): ReleaseNoteItem[] {
  if (!text || typeof text !== "string") return [];
  return text
    .split(ITEMS_SEPARATOR)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(TITLE_DESC_SEP);
      if (idx === -1) return { title: line, description: "" };
      return {
        title: line.slice(0, idx).trim(),
        description: line.slice(idx + TITLE_DESC_SEP.length).trim(),
      };
    });
}

export function serializeItems(items: ReleaseNoteItem[]): string {
  if (!items?.length) return "";
  return items
    .map((i) =>
      i.description ? `${i.title}${TITLE_DESC_SEP}${i.description}` : i.title
    )
    .join(ITEMS_SEPARATOR);
}
