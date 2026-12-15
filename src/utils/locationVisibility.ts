import { Location } from "../types";

type LocationId = number | string | null | undefined;

// Locations that can be picked for new records. Archived ones are left out,
// except those already chosen on the record being edited. Use the unfiltered
// list to look up names, so past records keep showing archived locations.
export const getActiveLocations = (
  locations?: Location[],
  selected?: LocationId | LocationId[]
): Location[] => {
  const selectedIds = [selected].flat().map(String);
  return (
    locations?.filter(
      (location) =>
        !location.isArchived || selectedIds.includes(String(location._id))
    ) ?? []
  );
};

// Stock locations offered while taking an order. The location already chosen in
// the form always stays, so a hidden default never leaves the select empty.
export const getOrderStockLocations = (
  locations?: Location[],
  selected?: LocationId
): Location[] =>
  getActiveLocations(locations, selected).filter(
    (location) =>
      location.isVisibleInOrder !== false ||
      String(location._id) === String(selected)
  );
