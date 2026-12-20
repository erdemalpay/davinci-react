import { ButtonCall, ButtonCallTypeEnum } from "../../types";

// A new gameplay at a table with an open game master call: whoever the call
// is assigned to explains, and the game it asks for is preselected.
export function getGameplayDefaultsFromCall(
  calls: ButtonCall[],
  tableName: string
): { mentor?: string; game?: number } {
  const openGmCall = calls.find(
    (call) =>
      call.tableName === tableName &&
      call.type === ButtonCallTypeEnum.GAMEMASTERCALL &&
      !call.finishHour
  );
  return {
    ...(openGmCall?.assignedTo && { mentor: openGmCall.assignedTo }),
    ...(openGmCall?.game && { game: openGmCall.game }),
  };
}

// An activity table gathers several tables and the calls come from those.
// When exactly one of them has an open game master call, the game is most
// likely for that table.
export function getActivityTableWithGmCall(
  calls: ButtonCall[],
  tableNames: string[]
): string | undefined {
  const withCall = tableNames.filter((tableName) =>
    calls.some(
      (call) =>
        call.tableName === tableName &&
        call.type === ButtonCallTypeEnum.GAMEMASTERCALL &&
        !call.finishHour
    )
  );
  return withCall.length === 1 ? withCall[0] : undefined;
}

// An order taken at an activity table closes only the service call of the
// table it names, so the calling table is preselected. When several are
// calling, it's the one whose call is assigned to whoever takes the order;
// otherwise staff choose.
export function getActivityTableWithOrderCall(
  calls: ButtonCall[],
  tableNames: string[],
  userId?: string
): string | undefined {
  const openCalls = calls.filter(
    (call) =>
      tableNames.includes(call.tableName) &&
      call.type === ButtonCallTypeEnum.ORDERCALL &&
      !call.finishHour
  );
  const onlyTable = (candidates: ButtonCall[]) => {
    const names = new Set(candidates.map((call) => call.tableName));
    return names.size === 1 ? candidates[0].tableName : undefined;
  };
  return (
    onlyTable(openCalls) ??
    onlyTable(openCalls.filter((call) => call.assignedTo === userId))
  );
}
