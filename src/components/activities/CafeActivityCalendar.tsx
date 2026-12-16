import { Tooltip } from "@material-tailwind/react";
import {
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { enUS, tr } from "date-fns/locale";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { useUserContext } from "../../context/User.context";
import {
  ActionEnum,
  CafeActivity,
  DisabledConditionEnum,
  FormElementsState,
} from "../../types";
import { UpdatePayload } from "../../utils/api";
import {
  useCafeActivityMutations,
  useGetCafeActivitysByDateRange,
} from "../../utils/api/cafeActivity";
import { useGetStoreLocations } from "../../utils/api/location";
import { useGetDisabledConditions } from "../../utils/api/panelControl/disabledCondition";
import { convertDateFormat } from "../../utils/format";
import { getItem } from "../../utils/getItem";
import { isActionDisabled } from "../../utils/permissions";
import { MonthlyBody, MonthlyDay } from "../calendar/MonthlyBody";
import { MonthlyCalendar, MonthlyNav } from "../calendar/MonthlyCalendar";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { GenericButton } from "../common/GenericButton";
import { MultiDateInput } from "../common/MultiDateInput";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import SwitchButton from "../panelComponents/common/SwitchButton";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import { getLabelStyle } from "../../utils/labelColor";

const DEFAULT_FALLBACK_COLOR = "#6B7280";
const CANCELLED_COLOR = "#DC2626";
const COMPLETED_COLOR = "#16A34A";

export default function CafeActivityCalendar() {
  const { t, i18n } = useTranslation();
  const calendarLocale = i18n.language?.startsWith("tr") ? tr : enUS;
  const { user } = useUserContext();
  const locations = useGetStoreLocations();
  const inputs = useMemo(
    () => [
      {
        type: InputTypes.DATE,
        formKey: "date",
        label: t("Date"),
        placeholder: t("Date"),
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "location",
        label: t("Location"),
        options: locations.map((input) => ({
          value: input._id,
          label: input.name,
        })),
        placeholder: t("Location"),
        required: true,
      },
      {
        type: InputTypes.HOUR,
        formKey: "hour",
        label: t("Hour"),
        required: true,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "personCount",
        label: t("Person Count"),
        placeholder: t("Person Count"),
        required: true,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "price",
        label: t("Price"),
        placeholder: t("Price"),
        required: true,
      },
      {
        type: InputTypes.TEXT,
        formKey: "groupName",
        label: t("Group Name"),
        placeholder: t("Group Name"),
        required: true,
      },
      {
        type: InputTypes.TEXT,
        formKey: "complimentary",
        label: t("Complimentary"),
        placeholder: t("Complimentary"),
        required: false,
      },
      {
        type: InputTypes.TEXT,
        formKey: "contact",
        label: t("Contact"),
        placeholder: t("Contact"),
        required: true,
      },
    ],
    [t, locations]
  );

  const formKeys = useMemo(
    () => [
      { key: "date", type: FormKeyTypeEnum.DATE },
      { key: "location", type: FormKeyTypeEnum.NUMBER },
      { key: "hour", type: FormKeyTypeEnum.STRING },
      { key: "personCount", type: FormKeyTypeEnum.NUMBER },
      { key: "price", type: FormKeyTypeEnum.NUMBER },
      { key: "groupName", type: FormKeyTypeEnum.STRING },
      { key: "complimentary", type: FormKeyTypeEnum.STRING },
      { key: "contact", type: FormKeyTypeEnum.STRING },
      { key: "isCompleted", type: FormKeyTypeEnum.BOOLEAN },
    ],
    []
  );

  const disabledConditions = useGetDisabledConditions();
  const disabledCondition = useMemo(
    () => getItem(DisabledConditionEnum.CAFE_ACTIVITIES, disabledConditions),
    [disabledConditions]
  );
  const [currentMonth, setCurrentMonth] = useState<Date>(
    startOfMonth(new Date())
  );
  const [showCompletedCafeActivities, setShowCompletedActivities] =
    useState(true);
  const [showCancelledCafeActivities, setShowCancelledActivities] =
    useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [addForm, setAddForm] = useState<FormElementsState>({});
  const [editForm, setEditForm] = useState<FormElementsState>({});
  const [repeatDates, setRepeatDates] = useState<string[]>([]);

  const repeatCheckboxInput = useMemo(
    () => ({
      type: InputTypes.CHECKBOX,
      formKey: "repeat",
      label: t("Repeat on multiple dates"),
      placeholder: t("Repeat on multiple dates"),
      required: false,
      isTopFlexRow: true,
    }),
    [t]
  );

  const addInputs = useMemo(
    () =>
      addForm.repeat
        ? [
            ...inputs.filter((input) => input.formKey !== "date"),
            repeatCheckboxInput,
          ]
        : [...inputs, repeatCheckboxInput],
    [inputs, addForm.repeat, repeatCheckboxInput]
  );

  const addFormKeys = useMemo(
    () => [...formKeys, { key: "repeat", type: FormKeyTypeEnum.BOOLEAN }],
    [formKeys]
  );

  // İptal notu sadece düzenleme panelinde; "İptal Et" düğmesi notla kaydeder.
  const editInputs = useMemo(
    () => [
      ...inputs,
      {
        type: InputTypes.TEXT,
        formKey: "cancelNote",
        label: t("Cancel Note"),
        placeholder: t("Cancel Note"),
        required: false,
      },
    ],
    [inputs, t]
  );

  const editFormKeys = useMemo(
    () => [...formKeys, { key: "cancelNote", type: FormKeyTypeEnum.STRING }],
    [formKeys]
  );

  // include the leading/trailing days of the adjacent months that show up
  // as shaded overflow cells on the calendar grid (week starts on Monday)
  const after = format(
    startOfWeek(currentMonth, { weekStartsOn: 1 }),
    "yyyy-MM-dd"
  );
  const before = format(
    endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 }),
    "yyyy-MM-dd"
  );
  const cafeActivities = useGetCafeActivitysByDateRange(after, before);
  const { createCafeActivity, updateCafeActivity, deleteCafeActivity } =
    useCafeActivityMutations(after, before);

  // Anahtarlar varsayılan açık; anahtarı göremeyen rol tamamlanan/iptal edilenleri görmez.
  const canShowCompleted = !isActionDisabled(
    disabledCondition,
    ActionEnum.SHOW_COMPLETED_ACTIVITIES,
    user
  );
  const canShowCancelled = !isActionDisabled(
    disabledCondition,
    ActionEnum.SHOW_CANCELLED_ACTIVITIES,
    user
  );
  const showCompleted = canShowCompleted && showCompletedCafeActivities;
  const showCancelled = canShowCancelled && showCancelledCafeActivities;

  // Gün içinde saate göre sıralı.
  const events = useMemo(
    () =>
      cafeActivities
        .filter(
          (cafeActivity) =>
            (!cafeActivity.isCompleted || showCompleted) &&
            (!cafeActivity.isCancelled || showCancelled)
        )
        .sort((a, b) => a.hour.localeCompare(b.hour)),
    [cafeActivities, showCompleted, showCancelled]
  );

  const activeCafeActivity =
    activeId === null ? undefined : getItem(activeId, cafeActivities);

  const getDetailLines = (cafeActivity: CafeActivity) => [
    `${t("Date")}: ${convertDateFormat(cafeActivity.date)}`,
    `${t("Location")}: ${
      getItem(cafeActivity.location, locations)?.name ?? ""
    }`,
    `${t("Hour")}: ${cafeActivity.hour}`,
    `${t("Group Name")}: ${cafeActivity.groupName}`,
    `${t("Person Count")}: ${cafeActivity.personCount}`,
    `${t("Price")}: ${cafeActivity.price ?? ""}`,
    `${t("Complimentary")}: ${cafeActivity.complimentary ?? ""}`,
    `${t("Contact")}: ${cafeActivity.contact}`,
    ...(cafeActivity.isCancelled
      ? [`${t("Cancel Note")}: ${cafeActivity.cancelNote ?? ""}`]
      : []),
  ];

  const closeAddModal = () => {
    setIsAddModalOpen(false);
    setAddForm({});
    setRepeatDates([]);
  };

  return (
    <div className="__className_a182b8 w-[95%] mx-auto">
      <div className="my-4 flex justify-between gap-4 flex-wrap">
        <GenericButton
          onClick={() => setIsAddModalOpen(true)}
          disabled={isActionDisabled(disabledCondition, ActionEnum.ADD, user)}
        >
          {t("Add Activity")}
        </GenericButton>
        <div className="flex items-center gap-4 flex-wrap">
          {[
            {
              isVisible: canShowCompleted,
              label: "Show Completed Activities",
              checked: showCompletedCafeActivities,
              onChange: setShowCompletedActivities,
            },
            {
              isVisible: canShowCancelled,
              label: "Show Cancelled Activities",
              checked: showCancelledCafeActivities,
              onChange: setShowCancelledActivities,
            },
          ]
            .filter((item) => item.isVisible)
            .map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span className="text-sm">{t(item.label)}</span>
                <SwitchButton checked={item.checked} onChange={item.onChange} />
              </div>
            ))}
        </div>
      </div>
      <MonthlyCalendar
        currentMonth={currentMonth}
        onCurrentMonthChange={(date) => setCurrentMonth(date)}
        locale={calendarLocale}
      >
        <MonthlyNav />
        <MonthlyBody<CafeActivity> events={events} showOverflowDays>
          <MonthlyDay<CafeActivity>
            dayClassName={(day) =>
              isSameDay(day, startOfDay(new Date())) ? "bg-yellow-100" : ""
            }
            renderDay={(dayCafeActivities) =>
              dayCafeActivities.map((cafeActivity) => (
                <li key={cafeActivity._id} className="py-1">
                  <Tooltip
                    content={getDetailLines(cafeActivity).map((line, index) => (
                      <div key={index}>{line}</div>
                    ))}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveId(cafeActivity._id)}
                      className={`w-full flex flex-col px-2 py-1 rounded-lg text-sm font-medium text-white text-left ${
                        cafeActivity.isCompleted || cafeActivity.isCancelled
                          ? "opacity-50 line-through"
                          : ""
                      }`}
                      style={getLabelStyle(
                        cafeActivity.isCancelled
                          ? CANCELLED_COLOR
                          : cafeActivity.isCompleted
                          ? COMPLETED_COLOR
                          : getItem(cafeActivity.location, locations)
                              ?.backgroundColor ?? DEFAULT_FALLBACK_COLOR
                      )}
                    >
                      <span className="flex justify-between gap-1 text-xs">
                        <span>{cafeActivity.hour}</span>
                        <span>
                          {cafeActivity.personCount} {t("Person")}
                        </span>
                      </span>
                      <span className="w-full truncate">
                        {cafeActivity.groupName}
                      </span>
                    </button>
                  </Tooltip>
                </li>
              ))
            }
          />
        </MonthlyBody>
      </MonthlyCalendar>
      {isAddModalOpen && (
        <GenericAddEditPanel
          isOpen={isAddModalOpen}
          close={closeAddModal}
          showCloseIcon
          inputs={addInputs}
          formKeys={addFormKeys}
          setForm={setAddForm}
          constantValues={{ isCompleted: false, isCancelled: false }}
          anotherPanel={
            addForm.repeat ? (
              <MultiDateInput
                selectedDates={repeatDates}
                onChange={setRepeatDates}
              />
            ) : undefined
          }
          anotherPanelTopClassName={
            addForm.repeat
              ? "flex flex-col gap-2 p-4 w-full sm:w-11/12 md:w-3/4 lg:w-1/2 xl:w-2/5 max-w-full"
              : undefined
          }
          submitItem={(item) => {
            const { repeat, ...rest } = item as Partial<CafeActivity> & {
              repeat?: boolean;
            };
            if (repeat) {
              if (repeatDates.length === 0) {
                toast.error(t("Pick at least one date"));
                return;
              }
              repeatDates.forEach((date) =>
                createCafeActivity({ ...rest, date })
              );
            } else {
              createCafeActivity(rest);
            }
          }}
          generalClassName="overflow-visible "
          topClassName="flex flex-col gap-2 "
        />
      )}
      {activeCafeActivity && (
        <GenericAddEditPanel
          isOpen={!!activeCafeActivity}
          close={() => setActiveId(null)}
          showCloseIcon
          header={activeCafeActivity.groupName}
          inputs={editInputs}
          formKeys={editFormKeys}
          setForm={setEditForm}
          submitItem={(item) =>
            updateCafeActivity(item as UpdatePayload<CafeActivity>)
          }
          isEditMode={true}
          itemToEdit={{
            id: activeCafeActivity._id,
            updates: activeCafeActivity,
          }}
          isSubmitButtonActive={
            !isActionDisabled(disabledCondition, ActionEnum.UPDATE, user)
          }
          additionalButtons={[
            // Tamamla / Yeniden Aç: kaydın isCompleted alanını çevirir.
            ...(isActionDisabled(disabledCondition, ActionEnum.TOGGLE, user)
              ? []
              : [
                  {
                    label: activeCafeActivity.isCompleted
                      ? "Reopen"
                      : "Complete",
                    onClick: () => {
                      updateCafeActivity({
                        id: activeCafeActivity._id,
                        updates: {
                          isCompleted: !activeCafeActivity.isCompleted,
                        },
                      });
                      setActiveId(null);
                    },
                  },
                ]),
            // İptal Et / İptali Geri Al: iptal ederken formdaki notu kaydeder, geri alırken siler.
            ...(isActionDisabled(disabledCondition, ActionEnum.CANCEL, user)
              ? []
              : [
                  {
                    label: activeCafeActivity.isCancelled
                      ? "Undo Cancellation"
                      : "Cancel Activity",
                    onClick: () => {
                      updateCafeActivity({
                        id: activeCafeActivity._id,
                        updates: activeCafeActivity.isCancelled
                          ? { isCancelled: false, cancelNote: "" }
                          : {
                              isCancelled: true,
                              cancelNote: editForm.cancelNote,
                            },
                      });
                      setActiveId(null);
                    },
                  },
                ]),
            ...(isActionDisabled(disabledCondition, ActionEnum.DELETE, user)
              ? []
              : [
                  {
                    label: "Delete",
                    onClick: () => setIsDeleteDialogOpen(true),
                  },
                ]),
          ]}
          topClassName="flex flex-col gap-2 "
        />
      )}
      {activeCafeActivity && (
        <ConfirmationDialog
          isOpen={isDeleteDialogOpen}
          close={() => setIsDeleteDialogOpen(false)}
          confirm={() => {
            deleteCafeActivity(activeCafeActivity._id);
            setIsDeleteDialogOpen(false);
            setActiveId(null);
          }}
          title={t("Delete Activity")}
          text={`${activeCafeActivity.groupName} ${t("GeneralDeleteMessage")}`}
        />
      )}
    </div>
  );
}
