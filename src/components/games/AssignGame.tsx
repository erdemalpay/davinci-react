import { PlusIcon } from "@heroicons/react/24/solid";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFilterContext } from "../../context/Filter.context";
import { useUserContext } from "../../context/User.context";
import {
  DateRangeKey,
  RowPerPageEnum,
  commonDateOptions,
  RoleEnum,
} from "../../types";
import {
  AssignmentPriorityEnum,
  AssignmentStatusEnum,
  AssignmentTypeEnum,
  useAssignmentMutations,
  useGetAssignments,
} from "../../utils/api/assignment";
import { dateRanges } from "../../utils/api/dateRanges";
import {
  GameWithGameplayCount,
  useGetGamesSortedByGameplayCount,
} from "../../utils/api/game";
import { useGetUsers } from "../../utils/api/user";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import GenericTable from "../panelComponents/Tables/GenericTable";
import SwitchButton from "../panelComponents/common/SwitchButton";

const openAssignmentStatuses = [
  AssignmentStatusEnum.ASSIGNED,
  AssignmentStatusEnum.IN_PROGRESS,
  AssignmentStatusEnum.OVERDUE,
];

const AssignGame = () => {
  const { t } = useTranslation();
  const { user } = useUserContext();
  const { createGameAssignments } = useAssignmentMutations();
  const {
    showAssignGameFilters,
    setShowAssignGameFilters,
    filterAssignGamePanelFormElements,
    setFilterAssignGamePanelFormElements,
  } = useFilterContext();
  const games =
    useGetGamesSortedByGameplayCount(
      filterAssignGamePanelFormElements?.after,
      filterAssignGamePanelFormElements?.before
    ) || [];
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [rowToAction, setRowToAction] = useState<GameWithGameplayCount>();
  const formDataRef = useRef<{
    dueDate?: string;
    assignUsers?: string[];
    priority?: AssignmentPriorityEnum;
    verifier?: string;
    autoVerify?: boolean;
  }>({
    dueDate: "",
    assignUsers: [],
    priority: AssignmentPriorityEnum.MEDIUM,
  });

  const users = useGetUsers();
  const existingGameAssignments = useGetAssignments(1, RowPerPageEnum.ALL, {
    subjectId: rowToAction?._id,
    assignmentType: AssignmentTypeEnum.GAME_LEARNING,
    status: openAssignmentStatuses,
  })?.data;

  const alreadyAssignedUserIds = useMemo(() => {
    return new Set(
      (existingGameAssignments ?? []).map((assignment) =>
        typeof assignment.assignedTo === "object" && assignment.assignedTo
          ? (assignment.assignedTo as unknown as { _id: string })._id
          : assignment.assignedTo
      )
    );
  }, [existingGameAssignments]);

  const gameIds = useMemo(() => {
    return games.length > 0 ? games.map((game) => game._id) : ["none"];
  }, [games]);

  const allGameAssignments = useGetAssignments(1, RowPerPageEnum.ALL, {
    subjectId: gameIds,
    assignmentType: AssignmentTypeEnum.GAME_LEARNING,
    status: openAssignmentStatuses,
  })?.data;

  const assignedUserCountByGameId = useMemo(() => {
    const counts = new Map<string, number>();
    (allGameAssignments ?? []).forEach((assignment) => {
      const gameId = assignment.subject?.entityId;
      if (gameId === undefined || gameId === null) return;
      const key = String(gameId);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
  }, [allGameAssignments]);

  const columns = useMemo(
    () => [
      { key: t("Game"), isSortable: true },
      { key: t("Gameplay Count"), isSortable: true },
      { key: t("Known User Count"), isSortable: true },
      { key: t("Assigned User Count"), isSortable: true },
      { key: t("Actions"), isSortable: false },
    ],
    [t]
  );
  const inputs = useMemo(
    () => [
      {
        type: InputTypes.DATE,
        formKey: "dueDate",
        label: t("Due Date"),
        placeholder: t("Due Date"),
        required: true,
        isDatePicker: true,
        isOnClearActive: false,
      },
      {
        type: InputTypes.SELECT,
        formKey: "assignUsers",
        label: t("Assign Users"),
        options: users
          ?.filter((user) =>
            [RoleEnum.GAMEMASTER, RoleEnum.GAMEMANAGER].includes(
              user.role._id as RoleEnum
            )
          )
          ?.filter(
            (user) =>
              !user._id.startsWith("test_") &&
              user.userGames &&
              !user.userGames.find(
                (userGameObject) => userGameObject.game === rowToAction?._id
              ) &&
              !alreadyAssignedUserIds.has(user._id)
          )
          .map((user) => ({
            value: user._id,
            label: user.name,
          })),
        placeholder: t("Assign Users"),
        isMultiple: true,
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "verifier",
        label: t("Verifier"),
        options: users
          ?.filter(
            (user) =>
              [RoleEnum.GAMEMASTER, RoleEnum.GAMEMANAGER].includes(
                user.role._id as RoleEnum
              ) &&
              !user._id.startsWith("test_") &&
              user.userGames?.some(
                (userGameObject) => userGameObject.game === rowToAction?._id
              )
          )
          .map((user) => ({
            value: user._id,
            label: user.name,
          })),
        placeholder: t("Verifier"),
        required: false,
      },
      {
        type: InputTypes.CHECKBOX,
        formKey: "autoVerify",
        label: t("Verify automatically when learned"),
        placeholder: t("Verify automatically when learned"),
        required: false,
        isTopFlexRow: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "priority",
        label: t("Priority"),
        options: [
          {
            value: AssignmentPriorityEnum.LOW,
            label: t("Low"),
          },
          {
            value: AssignmentPriorityEnum.MEDIUM,
            label: t("Medium"),
          },
          {
            value: AssignmentPriorityEnum.HIGH,
            label: t("High"),
          },
        ],
        placeholder: t("Priority"),
        required: false,
      },
    ],
    [t, users, rowToAction, alreadyAssignedUserIds]
  );

  const formKeys = useMemo(
    () => [
      { key: "dueDate", type: FormKeyTypeEnum.DATE },
      { key: "assignUsers", type: FormKeyTypeEnum.ARRAY },
      { key: "priority", type: FormKeyTypeEnum.STRING },
      { key: "verifier", type: FormKeyTypeEnum.STRING },
      { key: "autoVerify", type: FormKeyTypeEnum.BOOLEAN },
    ],
    []
  );

  const filteredGames = useMemo(() => {
    const selectedUserId = filterAssignGamePanelFormElements?.user;
    const baseGames = !selectedUserId
      ? games
      : (() => {
          const selectedUser = users?.find((u) => u._id === selectedUserId);
          if (!selectedUser) return games;
          return games.filter(
            (game) =>
              !selectedUser.userGames?.some(
                (userGameObject) => userGameObject.game === game._id
              )
          );
        })();
    return baseGames.map((game) => ({
      ...game,
      assignedUserCount: assignedUserCountByGameId.get(String(game._id)) ?? 0,
    }));
  }, [
    games,
    users,
    filterAssignGamePanelFormElements,
    assignedUserCountByGameId,
  ]);

  const filterPanelInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "user",
        label: t("User Custom"),
        options: users
          ?.filter(
            (user) =>
              !user._id.startsWith("test_") &&
              [RoleEnum.GAMEMASTER, RoleEnum.GAMEMANAGER].includes(
                user.role._id as RoleEnum
              )
          )
          ?.map((user) => ({
            value: user._id,
            label: user.name,
          })),
        placeholder: t("User"),
        required: false,
      },
      {
        type: InputTypes.SELECT,
        formKey: "date",
        label: t("Date Custom"),
        options: commonDateOptions.map((option) => ({
          value: option.value,
          label: t(option.label),
        })),
        placeholder: t("Date"),
        required: false,
        additionalOnChange: ({ value }: { value: string; label: string }) => {
          const dateRange = dateRanges[value as DateRangeKey];
          if (dateRange) {
            setFilterAssignGamePanelFormElements({
              ...filterAssignGamePanelFormElements,
              ...dateRange(),
            });
          }
        },
      },
      {
        type: InputTypes.DATE,
        formKey: "after",
        label: t("Start Date"),
        placeholder: t("Start Date"),
        required: false,
        isDatePicker: true,
        invalidateKeys: [{ key: "date", defaultValue: "" }],
        isOnClearActive: false,
      },
      {
        type: InputTypes.DATE,
        formKey: "before",
        label: t("End Date"),
        placeholder: t("End Date"),
        required: false,
        isDatePicker: true,
        invalidateKeys: [{ key: "date", defaultValue: "" }],
        isOnClearActive: false,
      },
    ],
    [t, users, filterAssignGamePanelFormElements, setFilterAssignGamePanelFormElements]
  );

  const filterPanel = useMemo(
    () => ({
      isFilterPanelActive: showAssignGameFilters,
      inputs: filterPanelInputs,
      formElements: filterAssignGamePanelFormElements,
      setFormElements: setFilterAssignGamePanelFormElements,
      closeFilters: () => setShowAssignGameFilters(false),
    }),
    [
      showAssignGameFilters,
      filterPanelInputs,
      filterAssignGamePanelFormElements,
      setFilterAssignGamePanelFormElements,
      setShowAssignGameFilters,
    ]
  );

  const filters = useMemo(
    () => [
      {
        label: t("Show Filters"),
        isUpperSide: true,
        node: (
          <SwitchButton
            checked={showAssignGameFilters}
            onChange={() => {
              setShowAssignGameFilters(!showAssignGameFilters);
            }}
          />
        ),
      },
    ],
    [t, showAssignGameFilters, setShowAssignGameFilters]
  );

  const rowKeys = useMemo(
    () => [
      { key: "name", className: "min-w-32 pr-1" },
      { key: "gameplayCount", className: "min-w-24 pr-1" },
      { key: "knownUserCount", className: "min-w-24 pr-1" },
      { key: "assignedUserCount", className: "min-w-24 pr-1" },
    ],
    []
  );

  const actions = useMemo(
    () => [
      {
        name: t("Assign"),
        icon: <PlusIcon className="w-5 h-5" />,
        className: "text-blue-500 cursor-pointer text-xl",
        isModal: true,
        isPath: false,
        setRow: setRowToAction,
        setIsModal: setIsAssignModalOpen,
        isModalOpen: isAssignModalOpen,
        modal: rowToAction ? (
          <GenericAddEditPanel
            isOpen={isAssignModalOpen}
            close={() => setIsAssignModalOpen(false)}
            header={rowToAction.name}
            inputs={inputs}
            formKeys={formKeys}
            submitItem={() => undefined}
            buttonName={t("Assign")}
            submitFunction={() => {
              if (!user?._id || !rowToAction?._id) return;
              createGameAssignments({
                gameId: rowToAction._id,
                assignedBy: user._id,
                assignUsers: (Array.isArray(formDataRef.current.assignUsers)
                  ? formDataRef.current.assignUsers
                  : []) as string[],
                dueDate: formDataRef.current.dueDate,
                priority:
                  (formDataRef.current.priority as AssignmentPriorityEnum) ||
                  AssignmentPriorityEnum.MEDIUM,
                title: rowToAction.name,
                ...(formDataRef.current.verifier
                  ? { verifier: formDataRef.current.verifier }
                  : {}),
                ...(formDataRef.current.autoVerify ? { autoVerify: true } : {}),
              });
            }}
            setForm={(item) => {
              formDataRef.current = item as {
                dueDate?: string;
                assignUsers?: string[];
                priority?: AssignmentPriorityEnum;
                verifier?: string;
                autoVerify?: boolean;
              };
            }}
            constantValues={{
              priority: AssignmentPriorityEnum.MEDIUM,
            }}
            generalClassName="overflow-scroll min-w-[90%] sm:min-w-[60%]"
            anotherPanelTopClassName=""
            topClassName="flex flex-col gap-2"
          />
        ) : null,
      },
    ],
    [
      t,
      rowToAction,
      isAssignModalOpen,
      inputs,
      formKeys,
      formDataRef,
      user?._id,
      createGameAssignments,
    ]
  );

  return (
    <div className="w-[95%] mx-auto">
      <GenericTable
        title={t("AssignGame")}
        rows={filteredGames}
        columns={columns}
        rowKeys={rowKeys}
        actions={actions}
        filters={filters}
        filterPanel={filterPanel}
        isActionsActive={true}
        isSearch={true}
        searchRowKeys={[{ key: "name" }]}
        isColumnFilter={false}
        isPagination={false}
        isRowsPerPage={false}
      />
    </div>
  );
};

export default AssignGame;
