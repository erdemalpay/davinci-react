import { format } from "date-fns";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaCheck, FaPhone } from "react-icons/fa6";
import { FiEdit } from "react-icons/fi";
import { IoLockOpenOutline } from "react-icons/io5";
import { MdCancel, MdOutlineTableRestaurant } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { GenericButton } from "../components/common/GenericButton";
import { Header } from "../components/header/Header";
import GenericAddEditPanel from "../components/panelComponents/FormElements/GenericAddEditPanel";
import ButtonTooltip from "../components/panelComponents/Tables/ButtonTooltip";
import GenericTable from "../components/panelComponents/Tables/GenericTable";
import { H5 } from "../components/panelComponents/Typography";
import SwitchButton from "../components/panelComponents/common/SwitchButton";
import {
  FormKeyTypeEnum,
  InputTypes,
} from "../components/panelComponents/shared/types";
import { ReservationCallDialog } from "../components/reservations/ReservationCallDialog";
import { useDataContext } from "../context/Data.context";
import { useLocationContext } from "../context/Location.context";
import { useUserContext } from "../context/User.context";
import { Routes } from "../navigation/constants";
import {
  ActionEnum,
  DisabledConditionEnum,
  Reservation,
  ReservationStatusEnum,
  TableTypes,
} from "../types";
import { useGetDisabledConditions } from "../utils/api/panelControl/disabledCondition";
import {
  useGetReservations,
  useReservationCallMutations,
  useReservationMutations,
  useUpdateReservationsOrderMutation,
} from "../utils/api/reservations";
import { useGetTables, useTableMutations } from "../utils/api/table";
import { getComingReservedTableNames } from "../utils/reservedTables";
import { useGetUsersMinimal } from "../utils/api/user";
import { getItem } from "../utils/getItem";
import { isActionDisabled } from "../utils/permissions";

export default function Reservations() {
  const { t } = useTranslation();
  const reservations = useGetReservations();
  const navigate = useNavigate();
  const { mutate: updateReservationsOrder } =
    useUpdateReservationsOrderMutation();
  const { storeLocations, visits = [] } = useDataContext();
  const [hideCompletedReservations, setHideCompletedReservations] =
    useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [rowToAction, setRowToAction] = useState<Reservation>();
  const { updateReservation, createReservation } = useReservationMutations();
  const [selectedReservation, setSelectedReservation] = useState<Reservation>();
  const { updateReservationCall } = useReservationCallMutations();
  const { selectedLocationId, locations } = useLocationContext();
  const { user } = useUserContext();
  const { createTable } = useTableMutations();
  const users = useGetUsersMinimal();
  const disabledConditions = useGetDisabledConditions();
  const [isReservationCalledDialogOpen, setIsReservationCalledDialogOpen] =
    useState(false);
  const [isCreateTableDialogOpen, setIsCreateTableDialogOpen] = useState(false);
  const [isDurationModalOpen, setIsDurationModalOpen] = useState(false);
  const [isChangeTableModalOpen, setIsChangeTableModalOpen] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(30);
  const [selectedTableNumber, setSelectedTableNumber] = useState<string>("");
  const tables = useGetTables();
  const [tableForm, setTableForm] = useState({
    name: "",
    startHour: format(new Date(), "HH:mm"),
    playerCount: 2,
    location: selectedLocationId,
    type: TableTypes.NORMAL,
    isAutoEntryAdded: false,
    isOnlineSale: false,
    tables: [],
  });
  const usersInCafe = useMemo(() => {
    if (visits.length === 0) return [];
    const activeUserIds = visits
      .filter((visit) => !visit.finishHour)
      .map((visit) => visit.user);
    const uniqueUserIdSet = new Set(activeUserIds);
    return users.filter((user) => uniqueUserIdSet.has(user._id));
  }, [visits, users]);

  const reservedTableNames = useMemo(
    () => getComingReservedTableNames(reservations, selectedLocationId),
    [reservations, selectedLocationId]
  );

  const tableOptions = useMemo(() => {
    return (
      locations
        .find((location) => location._id === selectedLocationId)
        ?.tableNames?.filter((t) => {
          return (
            !tables.find(
              (table) =>
                (table.name === t || table?.tables?.includes(t)) &&
                !table?.finishHour
            ) &&
            // Held for another reservation on its way.
            (!reservedTableNames.has(t) ||
              t === selectedReservation?.reservedTable)
          );
        })
        ?.sort((a, b) => Number(a) - Number(b))
        ?.map((t) => {
          return {
            value: t,
            label: t,
          };
        }) || []
    );
  }, [
    locations,
    selectedLocationId,
    tables,
    reservedTableNames,
    selectedReservation,
  ]);

  const reservationsDisabledCondition = useMemo(() => {
    return getItem(DisabledConditionEnum.RESERVATIONS, disabledConditions);
  }, [disabledConditions]);

  function isCompleted(reservation: Reservation) {
    return [
      ReservationStatusEnum.NOT_COMING,
      ReservationStatusEnum.ALREADY_CAME,
      ReservationStatusEnum.CANCELLED,
    ].includes(reservation.status);
  }
  function handleCallResponse(value: ReservationStatusEnum) {
    if (!selectedReservation) return;

    if (value === ReservationStatusEnum.COMING) {
      setIsReservationCalledDialogOpen(false);
      setIsDurationModalOpen(true);
      return;
    }

    updateReservationCall({
      id: selectedReservation._id,
      updates: {
        status: value,
      },
    });

    setIsReservationCalledDialogOpen(false);
  }

  function handleMoveToEnd() {
    if (!selectedReservation) return;
    updateReservationCall({
      id: selectedReservation._id,
      updates: {
        status: ReservationStatusEnum.WAITING,
        moveToEnd: true,
      } as Partial<Reservation>,
    });
    setIsReservationCalledDialogOpen(false);
  }

  function handleDurationConfirm() {
    if (!selectedReservation) return;

    updateReservationCall({
      id: selectedReservation._id,
      updates: {
        status: ReservationStatusEnum.COMING,
        comingDurationInMinutes: selectedDuration,
        reservedTable: selectedTableNumber,
      } as Partial<Reservation>,
    });

    setIsDurationModalOpen(false);
  }

  function isCalled(reservation: Reservation) {
    return [
      ReservationStatusEnum.COMING,
      ReservationStatusEnum.NOT_COMING,
      ReservationStatusEnum.ALREADY_CAME,
    ].includes(reservation.status);
  }
  function getBgColor(reservation: Reservation) {
    switch (reservation.status) {
      case ReservationStatusEnum.WAITING:
        return "bg-white";
      case ReservationStatusEnum.NOT_COMING:
        return "bg-red-200";
      case ReservationStatusEnum.COMING:
        return "bg-blue-100";
      case ReservationStatusEnum.ALREADY_CAME:
        return "bg-green-100 ";
      case ReservationStatusEnum.NOT_RESPONDED:
        return "bg-yellow-100";
      case ReservationStatusEnum.CANCELLED:
        return "bg-red-100";
      default:
        return "bg-gray-100";
    }
  }
  const handleDrag = (DragRow: Reservation, DropRow: Reservation) => {
    updateReservationsOrder({
      id: DragRow._id,
      newOrder: DropRow.order,
    });
  };

  const inputs = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "name",
        label: t("Name"),
        placeholder: t("Name"),
        required: true,
      },
      {
        type: InputTypes.TEXT,
        formKey: "phone",
        label: t("Phone"),
        placeholder: t("Phone"),
        required: true,
        additionalType: "phone",
      },
      {
        type: InputTypes.SELECT,
        formKey: "createdBy",
        label: t("Created By"),
        options: usersInCafe.map((user) => ({
          value: user._id,
          label: user.name,
        })),
        placeholder: t("Created By"),
        required: true,
      },
      {
        type: InputTypes.TIME,
        formKey: "reservationHour",
        label: t("Reservation Time"),
        placeholder: t("Reservation Time"),
        required: true,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "playerCount",
        label: t("Player Count"),
        placeholder: t("Player Count"),
        required: false,
        minNumber: 0,
        isNumberButtonsActive: true,
        isOnClearActive: false,
      },
      {
        type: InputTypes.TEXTAREA,
        formKey: "note",
        label: t("Note"),
        placeholder: t("Note"),
        required: false,
      },
    ],
    [t, usersInCafe]
  );

  const formKeys = useMemo(
    () => [
      { key: "name", type: FormKeyTypeEnum.STRING },
      { key: "phone", type: FormKeyTypeEnum.STRING },
      { key: "createdBy", type: FormKeyTypeEnum.STRING },
      { key: "reservationHour", type: FormKeyTypeEnum.STRING },
      { key: "reservedTable", type: FormKeyTypeEnum.STRING },
      { key: "playerCount", type: FormKeyTypeEnum.NUMBER },
      { key: "location", type: FormKeyTypeEnum.NUMBER },
      { key: "note", type: FormKeyTypeEnum.STRING },
    ],
    []
  );

  const columns = useMemo(
    () => [
      { key: t("Name"), isSortable: true },
      { key: t("Phone"), isSortable: true },
      { key: t("Created By"), isSortable: true },
      { key: t("Time"), isSortable: true },
      { key: t("Table"), isSortable: true },
      { key: t("Player Count"), isSortable: true },
      { key: t("Call Hour"), isSortable: true },
      { key: t("Approved Hour"), isSortable: true },
      { key: t("Status"), isSortable: true },
      { key: t("Note"), isSortable: true },
      { key: t("Actions"), isSortable: false },
    ],
    [t]
  );

  const rowKeys = useMemo(
    () => [
      {
        key: "name",
        className: "min-w-32 pr-1",
      },
      {
        key: "phone",
        className: "min-w-40",
      },
      {
        key: "createdBy",
        node: (row: Reservation) => {
          const creator = getItem(row.createdBy, users);
          return <p>{creator ? creator.name : ""}</p>;
        },
      },
      {
        key: "reservationHour",
        className: "min-w-32",
      },
      {
        key: "reservedTable",
        className: "min-w-32",
        node: (row: Reservation) => {
          return <p>{row.reservedTable || "-"}</p>;
        },
      },
      {
        key: "playerCount",
        className: "min-w-32",
      },
      { key: "callHour" },
      { key: "approvedHour" },
      {
        key: "status",
        className: "min-w-32",
      },
      {
        key: "note",
        className: "min-w-32",
      },
    ],
    [users]
  );
  const actions = useMemo(
    () => [
      {
        name: t("Edit"),
        icon: <FiEdit />,
        className: "text-blue-500 cursor-pointer text-xl",
        isModal: true,
        setRow: setRowToAction,
        modal: rowToAction ? (
          <GenericAddEditPanel<Reservation>
            isOpen={isEditModalOpen}
            close={() => setIsEditModalOpen(false)}
            inputs={inputs}
            formKeys={formKeys}
            submitItem={(item) => {
              if ("id" in item && "updates" in item) {
                updateReservation(item);
              }
            }}
            isEditMode={true}
            topClassName="flex flex-col gap-2 "
            itemToEdit={{ id: rowToAction._id, updates: rowToAction }}
          />
        ) : null,

        isModalOpen: isEditModalOpen,
        setIsModal: setIsEditModalOpen,
        isPath: false,
        isDisabled: isActionDisabled(
          reservationsDisabledCondition,
          ActionEnum.UPDATE,
          user
        ),
      },
      {
        name: t("Called"),
        icon: null,
        isModal: false,
        isPath: false,
        setRow: setRowToAction,
        node: (row: Reservation) =>
          !isCompleted(row) && !isCalled(row) ? (
            <ButtonTooltip content={t("Called")}>
              <button
                className="text-blue-500 hover:text-blue-600 cursor-pointer p-1"
                onClick={() => {
                  setSelectedReservation(row);
                  setIsReservationCalledDialogOpen(true);
                }}
              >
                <FaPhone className="text-lg" />
              </button>
            </ButtonTooltip>
          ) : null,
        isDisabled: isActionDisabled(
          reservationsDisabledCondition,
          ActionEnum.CALLED,
          user
        ),
      },
      {
        // Changes only the table: the coming timer keeps running.
        name: "changeTableAction",
        icon: null,
        isModal: false,
        isPath: false,
        node: (row: Reservation) =>
          row.status === ReservationStatusEnum.COMING ? (
            <ButtonTooltip content={t("Change Table")}>
              <button
                className="text-purple-500 hover:text-purple-600 cursor-pointer p-1"
                onClick={() => {
                  setSelectedReservation(row);
                  setIsChangeTableModalOpen(true);
                }}
              >
                <MdOutlineTableRestaurant className="text-xl" />
              </button>
            </ButtonTooltip>
          ) : null,
      },

      {
        name: "comeAction",
        icon: null,
        isModal: false,
        isPath: false,
        node: (row: Reservation) =>
          !isCompleted(row) ? (
            <ButtonTooltip content={t("Group has come")}>
              <button
                className="text-green-500 hover:text-green-600 cursor-pointer p-1"
                onClick={() => {
                  setRowToAction(row);
                  const now = new Date();
                  const hours = String(now.getHours()).padStart(2, "0");
                  const minutes = String(now.getMinutes()).padStart(2, "0");
                  const approvedHour = `${hours}:${minutes}`;
                  updateReservation({
                    id: row._id,
                    updates: {
                      status: ReservationStatusEnum.ALREADY_CAME,
                      approvedHour,
                    },
                  });
                  setIsCreateTableDialogOpen(true); //eğer kafedekiler bu modalı kullanmaya karar verirse bunu true'ya çekeceğiz
                }}
              >
                <FaCheck className="text-xl" />
              </button>
            </ButtonTooltip>
          ) : null,
        isDisabled: isActionDisabled(
          reservationsDisabledCondition,
          ActionEnum.GROUP_CAME,
          user
        ),
      },
      {
        name: "cancelAction",
        icon: null,
        isModal: false,
        isPath: false,
        node: (row: Reservation) =>
          !isCompleted(row) ? (
            <ButtonTooltip content={t("Cancel")}>
              <button
                className="text-red-500 hover:text-red-600 cursor-pointer p-1"
                onClick={() => {
                  updateReservation({
                    id: row._id,
                    updates: { status: ReservationStatusEnum.CANCELLED },
                  });
                }}
              >
                <MdCancel className="text-xl" />
              </button>
            </ButtonTooltip>
          ) : null,
        isDisabled: isActionDisabled(
          reservationsDisabledCondition,
          ActionEnum.CANCEL,
          user
        ),
      },
      {
        name: "revertAction",
        icon: null,
        isModal: false,
        isPath: false,
        setRow: setRowToAction,
        isDisabled:
          (rowToAction && isCompleted(rowToAction)) ||
          isActionDisabled(
            reservationsDisabledCondition,
            ActionEnum.OPENBACK,
            user
          ),
        node: (row: Reservation) =>
          isCompleted(row) ? (
            <ButtonTooltip content={t("Open back")}>
              <button
                className="text-green-500 hover:text-green-600 cursor-pointer p-1"
                onClick={() => {
                  updateReservation({
                    id: row._id,
                    updates: { status: ReservationStatusEnum.WAITING },
                  });
                }}
              >
                <IoLockOpenOutline className="text-xl" />
              </button>
            </ButtonTooltip>
          ) : null,
      },
    ],
    [
      t,
      rowToAction,
      isEditModalOpen,
      inputs,
      formKeys,
      updateReservation,
      setSelectedReservation,
      setIsReservationCalledDialogOpen,
      setIsCreateTableDialogOpen,
      reservationsDisabledCondition,
      user,
    ]
  );

  const filters = useMemo(
    () => [
      {
        label: t("Hide Completed Reservations"),
        isUpperSide: false,
        node: (
          <SwitchButton
            checked={hideCompletedReservations}
            onChange={setHideCompletedReservations}
          />
        ),
        isDisabled: isActionDisabled(
          reservationsDisabledCondition,
          ActionEnum.HIDE_COMPLETED_RESERVATIONS,
          user
        ),
      },
      {
        isUpperSide: true,
        node: (
          <GenericButton
            variant="primary"
            size="sm"
            onClick={() => navigate(Routes.Tables)}
          >
            <H5>{t("Show Tables")}</H5>
          </GenericButton>
        ),
        isDisabled: isActionDisabled(
          reservationsDisabledCondition,
          ActionEnum.SHOW_TABLES,
          user
        ),
      },
    ],
    [
      t,
      hideCompletedReservations,
      navigate,
      reservationsDisabledCondition,
      user,
    ]
  );
  // Table picker shared by the "Coming" and "Change Table" forms.
  const tableSelectInput = {
    type: InputTypes.SELECT,
    label: t("Table Number"),
    options: tableOptions,
    isSortDisabled: true,
    placeholder: t("Select Table"),
    required: true,
  };
  const tableInputs = [
    {
      type: InputTypes.SELECT,
      formKey: "name",
      label: t("Name"),
      options: storeLocations
        ?.find((location) => location._id === selectedLocationId)
        ?.tableNames?.filter((t) => {
          return !tables.find(
            (table) =>
              (table.name === t || table?.tables?.includes(t)) &&
              !table?.finishHour
          );
        })
        ?.sort((a, b) => Number(a) - Number(b))
        ?.map((name) => {
          return {
            value: name,
            label: reservedTableNames.has(name)
              ? `${name} ${t("(reserved)")}`
              : name,
          };
        }),
      isSortDisabled: true,
      placeholder: t("Name"),
      required: true,
    },
    {
      type: InputTypes.HOUR,
      formKey: "startHour",
      label: t("Start Time"),
      required: true,
    },
    {
      type: InputTypes.NUMBER,
      formKey: "playerCount",
      label: t("Player Count"),
      placeholder: t("Player Count"),
      required: false,
      minNumber: 0,
      isNumberButtonsActive: true,
      isOnClearActive: false,
    },
  ];
  const tableFormKeys = [
    { key: "name", type: FormKeyTypeEnum.STRING },
    { key: "type", type: FormKeyTypeEnum.STRING },
    { key: "startHour", type: FormKeyTypeEnum.STRING },
    { key: "isAutoEntryAdded", type: FormKeyTypeEnum.BOOLEAN },
    { key: "isOnlineSale", type: FormKeyTypeEnum.BOOLEAN },
    { key: "playerCount", type: FormKeyTypeEnum.NUMBER },
    { key: "location", type: FormKeyTypeEnum.NUMBER },
    { key: "tables", type: FormKeyTypeEnum.STRING },
  ];
  const addButton = useMemo(
    () => ({
      name: t(`Add Reservation`),
      isModal: true,
      modal: (
        <GenericAddEditPanel<Reservation>
          isOpen={isAddModalOpen}
          close={() => setIsAddModalOpen(false)}
          inputs={inputs}
          formKeys={formKeys}
          constantValues={{
            location: selectedLocationId,
            reservationHour: format(new Date(), "HH:mm"),
            playerCount: 0,
          }}
          submitItem={(item) => {
            if (!("id" in item)) {
              createReservation(item as Partial<Reservation>);
            }
          }}
          topClassName="flex flex-col gap-2 "
          generalClassName="max-h-[90vh] overflow-y-auto"
        />
      ),
      isModalOpen: isAddModalOpen,
      setIsModal: setIsAddModalOpen,
      isPath: false,
      icon: null,
      className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
      isDisabled: isActionDisabled(
        reservationsDisabledCondition,
        ActionEnum.ADD,
        user
      ),
    }),
    [
      t,
      isAddModalOpen,
      inputs,
      formKeys,
      selectedLocationId,
      createReservation,
      reservationsDisabledCondition,
      user,
    ]
  );

  const filteredReservations = useMemo(() => {
    if (hideCompletedReservations) {
      return reservations.filter((reservation) => !isCompleted(reservation));
    } else if (!hideCompletedReservations) {
      return reservations;
    }
  }, [reservations, hideCompletedReservations]);

  return (
    <>
      <Header showLocationSelector={true} />
      <div className="w-[98%] mx-auto my-10">
        <GenericTable
          rows={filteredReservations ?? []}
          rowKeys={rowKeys}
          actions={actions}
          columns={columns}
          filters={filters}
          isActionsActive={true}
          title={t("Reservations")}
          addButton={addButton}
          rowClassNameFunction={getBgColor}
          isDraggable={true}
          onDragEnter={(DragRow, DropRow) => handleDrag(DragRow, DropRow)}
        />
        {isReservationCalledDialogOpen && (
          <ReservationCallDialog
            isOpen={isReservationCalledDialogOpen}
            close={() => setIsReservationCalledDialogOpen(false)}
            handle={handleCallResponse}
            moveToEnd={handleMoveToEnd}
            reservation={selectedReservation}
          />
        )}
        {isDurationModalOpen && (
          <GenericAddEditPanel
            isOpen={isDurationModalOpen}
            close={() => setIsDurationModalOpen(false)}
            inputs={[
              { ...tableSelectInput, formKey: "tableNumber" },
              {
                type: InputTypes.NUMBER,
                formKey: "duration",
                label: t("Duration (minutes)"),
                placeholder: t("Enter duration in minutes"),
                required: true,
                minNumber: 1,
                isNumberButtonsActive: true,
                isOnClearActive: false,
              },
            ]}
            formKeys={[
              { key: "tableNumber", type: FormKeyTypeEnum.STRING },
              { key: "duration", type: FormKeyTypeEnum.NUMBER },
            ]}
            constantValues={{ duration: 30 }}
            setForm={(form: { duration: number; tableNumber: string }) => {
              setSelectedDuration(form.duration);
              setSelectedTableNumber(form.tableNumber);
            }}
            submitItem={() => {
              /* submitFunction is used instead */
            }}
            submitFunction={handleDurationConfirm}
            buttonName={t("Confirm")}
            topClassName="flex flex-col gap-2"
            generalClassName="shadow-none overflow-scroll no-scrollbar sm:h-auto sm:min-w-[400px]"
          />
        )}
        {isChangeTableModalOpen && selectedReservation && (
          <GenericAddEditPanel<Partial<Reservation>>
            isOpen={isChangeTableModalOpen}
            close={() => setIsChangeTableModalOpen(false)}
            inputs={[{ ...tableSelectInput, formKey: "reservedTable" }]}
            formKeys={[{ key: "reservedTable", type: FormKeyTypeEnum.STRING }]}
            submitItem={(item) => {
              if ("id" in item && "updates" in item) {
                updateReservation(item);
              }
            }}
            isEditMode={true}
            itemToEdit={{
              id: selectedReservation._id,
              updates: { reservedTable: selectedReservation.reservedTable },
            }}
            topClassName="flex flex-col gap-2"
            generalClassName="shadow-none overflow-scroll no-scrollbar sm:h-auto sm:min-w-[400px]"
          />
        )}
        {isCreateTableDialogOpen && rowToAction && (
          <GenericAddEditPanel
            isOpen={isCreateTableDialogOpen}
            close={() => setIsCreateTableDialogOpen(false)}
            inputs={tableInputs}
            formKeys={tableFormKeys}
            setForm={setTableForm}
            constantValues={{
              startHour: format(new Date(), "HH:mm"),
              name: rowToAction.reservedTable,
              location: selectedLocationId,
              playerCount: 2,
              type: TableTypes.NORMAL,
              isOnlineSale: false,
              isAutoEntryAdded: false,
              date: format(new Date(), "yyyy-MM-dd"),
            }}
            additionalButtons={[
              {
                label: "Create Without Entry",
                isInputRequirementCheck: true,
                isInputNeedToBeReset: false,
                onClick: () => {
                  createTable({
                    tableDto: {
                      ...tableForm,
                      date: format(new Date(), "yyyy-MM-dd"),
                      isAutoEntryAdded: false,
                    },
                  } as any);
                  setIsCreateTableDialogOpen(false);
                },
              },
            ]}
            submitItem={createTable as any}
            submitFunction={() => {
              createTable({
                tableDto: {
                  ...tableForm,
                  date: format(new Date(), "yyyy-MM-dd"),
                  isAutoEntryAdded: tableForm.type !== TableTypes.ACTIVITY,
                },
              } as any);
            }}
            buttonName={
              tableForm.type !== TableTypes.ACTIVITY
                ? t("Create With Entry")
                : t("Create")
            }
            topClassName="flex flex-col gap-2 "
          />
        )}
      </div>
    </>
  );
}
