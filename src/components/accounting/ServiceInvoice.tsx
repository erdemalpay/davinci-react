import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiEdit } from "react-icons/fi";
import { HiOutlineTrash } from "react-icons/hi2";
import { IoCheckmark, IoCloseOutline } from "react-icons/io5";
import { useFilterContext } from "../../context/Filter.context";
import { useGeneralContext } from "../../context/General.context";
import { useUserContext } from "../../context/User.context";
import {
  AccountExpenseType,
  ActionEnum,
  DateRangeKey,
  DisabledConditionEnum,
  ExpenseTypes,
  NOTPAID,
  commonDateOptions,
} from "../../types";
import {
  useAccountExpenseMutations,
  useGetAccountExpenses,
} from "../../utils/api/account/expense";
import {
  useAccountExpenseTypeMutations,
  useGetAccountExpenseTypes,
} from "../../utils/api/account/expenseType";
import { useGetAccountPaymentMethods } from "../../utils/api/account/paymentMethod";
import {
  useAccountServiceMutations,
  useGetAccountServices,
} from "../../utils/api/account/service";
import {
  useAccountVendorMutations,
  useGetAccountVendors,
} from "../../utils/api/account/vendor";
import { dateRanges } from "../../utils/api/dateRanges";
import { useGetStockLocations } from "../../utils/api/location";
import { useGetDisabledConditions } from "../../utils/api/panelControl/disabledCondition";
import { formatAsLocalDate } from "../../utils/format";
import { getItem } from "../../utils/getItem";
import { getActiveLocations } from "../../utils/locationVisibility";
import { isActionDisabled } from "../../utils/permissions";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { QuickCreateTarget, useQuickCreate } from "../common/QuickCreate";
import { QuickDateRangeFilter } from "../common/QuickDateRangeFilter";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import GenericTable from "../panelComponents/Tables/GenericTable";
import { P1 } from "../panelComponents/Typography";
import SwitchButton from "../panelComponents/common/SwitchButton";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import { getLabelStyle } from "../../utils/labelColor";

const ServiceInvoice = () => {
  const { t } = useTranslation();
  const {
    serviceExpenseForm,
    setServiceExpenseForm,
    rowsPerPage,
    currentPage,
    setCurrentPage,
  } = useGeneralContext();
  const { user } = useUserContext();
  const disabledConditions = useGetDisabledConditions();
  const serviceInvoicePageDisabledCondition = useMemo(() => {
    return getItem(
      DisabledConditionEnum.EXPENSES_SERVICEINVOICE,
      disabledConditions
    );
  }, [disabledConditions]);
  const locations = useGetStockLocations();
  const {
    filterExpensesPanelFormElements,
    setFilterExpensesPanelFormElements,
    showExpensesFilters,
    setShowExpensesFilters,
    isServiceInvoiceEnableEdit,
    setIsServiceInvoiceEnableEdit,
    initialFilterExpensesPanelFormElements,
  } = useFilterContext();
  const invoicesPayload = useGetAccountExpenses(
    currentPage,
    rowsPerPage,
    filterExpensesPanelFormElements,
    true,
    ExpenseTypes.NONSTOCKABLE
  );
  const invoices = invoicesPayload?.data;
  // this tab has no product/brand filter inputs, so filters left over from
  // another expenses tab would be applied without being visible here
  useEffect(() => {
    setFilterExpensesPanelFormElements({
      ...filterExpensesPanelFormElements,
      product: initialFilterExpensesPanelFormElements.product,
      brand: initialFilterExpensesPanelFormElements.brand,
    });
  }, []);
  const expenseTypes = useGetAccountExpenseTypes();
  const vendors = useGetAccountVendors();
  const paymentMethods = useGetAccountPaymentMethods();
  const services = useGetAccountServices();
  const { createNewFor, quickCreateModals } = useQuickCreate();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [rowToAction, setRowToAction] = useState<any>();
  const [currentRow, setCurrentRow] = useState<any>();
  const [isExpenseTypeEditModalOpen, setIsExpenseTypeEditModalOpen] =
    useState(false);
  const [isVendorEditModalOpen, setIsVendorEditModalOpen] = useState(false);
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false);
  const [isAddVendorOpen, setIsAddVendorOpen] = useState(false);
  const [isAddExpenseTypeOpen, setIsAddExpenseTypeOpen] = useState(false);
  const { createAccountVendor, updateAccountVendor } =
    useAccountVendorMutations();
  const { createAccountExpenseType, updateAccountExpenseType } =
    useAccountExpenseTypeMutations();
  const [isServiceEditModalOpen, setIsServiceEditModalOpen] = useState(false);
  const [addServiceForm, setAddServiceForm] = useState({
    name: "",
    vendor: [],
    expenseType: [],
  });
  const [
    isCloseAllConfirmationDialogOpen,
    setIsCloseAllConfirmationDialogOpen,
  ] = useState(false);
  const { createAccountExpense, deleteAccountExpense, updateAccountExpense } =
    useAccountExpenseMutations();
  const { createAccountService, updateAccountService } =
    useAccountServiceMutations();

  const rows = useMemo(() => {
    return invoices?.map((invoice) => {
      return {
        ...invoice,
        service: getItem(invoice?.service, services)?.name,
        expenseType: getItem(invoice?.expenseType, expenseTypes)?.name,
        vendor: getItem(invoice?.vendor, vendors)?.name,
        lctn: getItem(invoice?.location, locations)?.name,
        formattedDate: formatAsLocalDate(invoice?.date),
        unitPrice: parseFloat(
          (invoice?.quantity
            ? invoice?.totalExpense / invoice?.quantity
            : 0
          ).toFixed(4)
        ),
        expType: getItem(invoice?.expenseType, expenseTypes),
        vndr: getItem(invoice?.vendor, vendors),
        srvc: getItem(invoice?.service, services),
        paymentMethodName:
          getItem(invoice?.paymentMethod, paymentMethods)?.name ?? "",
      };
    });
  }, [invoices, services, expenseTypes, vendors, locations, paymentMethods, t]);

  const filterPanelInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "service",
        label: t("Service"),
        options: services.map((service) => ({
          value: service._id,
          label: service.name,
        })),
        placeholder: t("Service"),
        isMultiple: true,
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "vendor",
        label: t("Vendor"),
        options: vendors.map((vendor) => ({
          value: vendor._id,
          label: vendor.name,
        })),
        isMultiple: true,
        placeholder: t("Vendor"),
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "expenseType",
        label: t("Expense Type"),
        options: expenseTypes.map((expenseType) => ({
          value: expenseType._id,
          label: expenseType.name,
        })),
        placeholder: t("Expense Type"),
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "paymentMethod",
        label: t("Payment Method"),
        options:
          paymentMethods
            ?.filter((pm) => pm?.isUsedAtExpense)
            ?.map((input) => ({
              value: input._id,
              label: input.name,
            })) || [],
        placeholder: t("Payment Method"),
        isMultiple: true,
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
        type: InputTypes.SELECT,
        formKey: "date",
        label: t("Date"),
        options: commonDateOptions.map((option) => ({
          value: option.value,
          label: t(option.label),
        })),
        placeholder: t("Date"),
        required: true,
        additionalOnChange: ({
          value,
          label,
        }: {
          value: string;
          label: string;
        }) => {
          const dateRange = dateRanges[value as DateRangeKey];
          if (dateRange) {
            setFilterExpensesPanelFormElements({
              ...filterExpensesPanelFormElements,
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
        required: true,
        isDatePicker: true,
        invalidateKeys: [{ key: "date", defaultValue: "" }],
        isOnClearActive: false,
      },
      {
        type: InputTypes.DATE,
        formKey: "before",
        label: t("End Date"),
        placeholder: t("End Date"),
        required: true,
        isDatePicker: true,
        invalidateKeys: [{ key: "date", defaultValue: "" }],
        isOnClearActive: false,
      },
    ],
    [
      t,
      services,
      vendors,
      expenseTypes,
      paymentMethods,
      locations,
      filterExpensesPanelFormElements,
      setFilterExpensesPanelFormElements,
    ]
  );

  const addServiceInputs = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "name",
        label: t("Name"),
        placeholder: t("Name"),
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "expenseType",
        label: t("Expense Type"),
        options: expenseTypes.map((expenseType) => ({
          value: expenseType._id,
          label: expenseType.name,
        })),
        placeholder: t("Expense Type"),
        isMultiple: true,
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "vendor",
        label: t("Vendor"),
        options: vendors.map((vendor) => ({
          value: vendor._id,
          label: vendor.name,
        })),
        placeholder: t("Vendor"),
        isMultiple: true,
        required: true,
      },
    ],
    [t, expenseTypes, vendors]
  );
  const addServiceFormKeys = useMemo(
    () => [
      { key: "name", type: FormKeyTypeEnum.STRING },
      { key: "expenseType", type: FormKeyTypeEnum.STRING },
      { key: "vendor", type: FormKeyTypeEnum.STRING },
    ],
    []
  );
  const quickCreateTarget = useMemo<QuickCreateTarget | undefined>(
    () =>
      serviceExpenseForm?.service
        ? { kind: "service", id: serviceExpenseForm.service }
        : undefined,
    [serviceExpenseForm?.service]
  );

  const inputs = useMemo(
    () => [
      {
        type: InputTypes.DATE,
        formKey: "date",
        label: t("Date"),
        placeholder: t("Date"),
        required: true,
        isDateInitiallyOpen: false,
      },
      {
        type: InputTypes.SELECT,
        formKey: "service",
        label: t("Service"),
        options: services.map((service) => ({
          value: service._id,
          label: service.name,
        })),
        placeholder: t("Service"),
        required: true,
        invalidateKeys: [
          { key: "expenseType", defaultValue: "" },
          { key: "vendor", defaultValue: "" },
        ],
      },
      {
        type: InputTypes.SELECT,
        formKey: "expenseType",
        label: t("Expense Type"),
        options: expenseTypes
          .filter((exp) =>
            services
              .find((item) => item?._id === serviceExpenseForm?.service)
              ?.expenseType.includes(exp._id)
          )
          .map((expenseType) => ({
            value: expenseType._id,
            label: expenseType.name,
          })),
        placeholder: t("Expense Type"),
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "location",
        label: t("Location"),
        options: getActiveLocations(locations, rowToAction?.location).map(
          (input) => ({
            value: input._id,
            label: input.name,
          })
        ),
        placeholder: t("Location"),
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "vendor",
        label: t("Vendor"),
        options:
          vendors
            ?.filter((vndr) =>
              services
                .find((item) => item?._id === serviceExpenseForm?.service)
                ?.vendor?.includes(vndr._id)
            )
            .map((vendor) => ({
              value: vendor._id,
              label: vendor.name,
            })) || [],
        placeholder: t("Vendor"),
        required: true,
        createNew: createNewFor("vendor", quickCreateTarget),
      },
      {
        type: InputTypes.SELECT,
        formKey: "paymentMethod",
        label: t("Payment Method"),
        options:
          paymentMethods
            ?.filter((pm) => pm?.isUsedAtExpense)
            ?.map((input) => ({
              value: input._id,
              label: input.name,
            })) || [],
        placeholder: t("Payment Method"),
        required: true,
      },
      {
        type: InputTypes.NUMBER,
        formKey: "quantity",
        label: t("Quantity"),
        placeholder: t("Quantity"),
        required: true,
        isNumberButtonActive: false,
      },
      {
        type: InputTypes.CHECKBOX,
        formKey: "isAfterCount",
        label: t("Is After Count"),
        placeholder: t("Is After Count"),
        required: true,
        isTopFlexRow: true,
      },
    ],
    [
      t,
      services,
      expenseTypes,
      serviceExpenseForm,
      locations,
      vendors,
      paymentMethods,
      createNewFor,
      quickCreateTarget,
      rowToAction?.location,
    ]
  );
  const formKeys = useMemo(
    () => [
      { key: "date", type: FormKeyTypeEnum.DATE },
      { key: "service", type: FormKeyTypeEnum.STRING },
      { key: "expenseType", type: FormKeyTypeEnum.STRING },
      { key: "location", type: FormKeyTypeEnum.STRING },
      { key: "vendor", type: FormKeyTypeEnum.STRING },
      { key: "note", type: FormKeyTypeEnum.STRING },
      { key: "paymentMethod", type: FormKeyTypeEnum.STRING },
      { key: "quantity", type: FormKeyTypeEnum.NUMBER },
      { key: "isAfterCount", type: FormKeyTypeEnum.BOOLEAN },
    ],
    []
  );
  const nameInput = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "name",
        label: t("Name"),
        placeholder: t("Name"),
        required: true,
      },
    ],
    [t]
  );
  const nameFormKey = useMemo(
    () => [{ key: "name", type: FormKeyTypeEnum.STRING }],
    []
  );
  const expenseTypeInputs = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "name",
        label: t("Name"),
        placeholder: t("Name"),
        required: true,
      },
      {
        type: InputTypes.COLOR,
        formKey: "backgroundColor",
        label: t("Background Color"),
        placeholder: t("Background Color"),
        required: true,
      },
    ],
    [t]
  );
  const expenseTypeFormKeys = useMemo(
    () => [
      { key: "name", type: FormKeyTypeEnum.STRING },
      { key: "backgroundColor", type: FormKeyTypeEnum.COLOR },
    ],
    []
  );
  const isUnitPriceHidden = isActionDisabled(
    serviceInvoicePageDisabledCondition,
    ActionEnum.SHOW_UNIT_PRICES,
    user
  );

  const columns = useMemo(() => {
    const cols = [
      {
        key: "ID",
        isSortable: true,
        className: "pl-2",
        correspondingKey: "_id",
      },
      {
        key: t("Date"),
        isSortable: true,
        correspondingKey: "date",
      },
      {
        key: t("Note"),
        isSortable: true,
        correspondingKey: "note",
      },
      {
        key: t("Vendor"),
        isSortable: true,
        isAddable: isServiceInvoiceEnableEdit,
        onClick: () => setIsAddVendorOpen(true),
        correspondingKey: "vendor",
      },
      {
        key: t("Location"),
        isSortable: true,
        isAddable: isServiceInvoiceEnableEdit,
        correspondingKey: "location",
      },
      {
        key: t("Expense Type"),
        className: `${isServiceInvoiceEnableEdit ? "min-w-40" : "min-w-32 "}`,
        isSortable: true,
        isAddable: isServiceInvoiceEnableEdit,
        onClick: () => setIsAddExpenseTypeOpen(true),
        correspondingKey: "expenseType",
      },
      {
        key: t("Service"),
        isSortable: true,
        isAddable: isServiceInvoiceEnableEdit,
        onClick: () => setIsAddServiceModalOpen(true),
        correspondingKey: "service",
      },
      {
        key: t("Payment Method"),
        className: `${isServiceInvoiceEnableEdit ? "min-w-40" : "min-w-32 "}`,
        isSortable: true,
        correspondingKey: "paymentMethod",
      },
      {
        key: t("Quantity"),
        isSortable: true,
        correspondingKey: "quantity",
      },
      { key: t("Is After Count"), isSortable: true },
      { key: t("Unit Price"), isSortable: false },
      { key: t("Vat") + "%", isSortable: true },
      { key: t("Discount") + "%", isSortable: true },
      {
        key: t("Deposit"),
        isSortable: true,
        correspondingKey: "deposit",
      },
      {
        key: t("Total Expense"),
        isSortable: true,
        correspondingKey: "totalExpense",
      },
    ];
    if (isUnitPriceHidden) {
      return cols.filter((col) => col.key !== t("Unit Price"));
    }
    return cols;
  }, [t, isServiceInvoiceEnableEdit, isUnitPriceHidden]);

  const rowKeys = useMemo(() => {
    const keys = [
      { key: "_id", className: "min-w-32 px-2" },
      {
        key: "date",
        className: "min-w-32 pr-2",
        node: (row: any) => {
          return row?.formattedDate;
        },
      },
      { key: "note", className: "min-w-40 pr-2" },
      {
        key: "vendor",
        node: (row: any) => {
          return (
            <div
              onClick={() => {
                if (!isServiceInvoiceEnableEdit) return;
                setIsVendorEditModalOpen(true);
                setCurrentRow(row);
              }}
            >
              <p
                className={` min-w-32 pr-2 ${
                  isServiceInvoiceEnableEdit
                    ? "text-blue-700  w-fit  cursor-pointer hover:text-blue-500 transition-transform"
                    : ""
                }`}
              >
                {row?.vendor ?? "-"}
              </p>
            </div>
          );
        },
      },
      {
        key: "lctn",
        node: (row: any) => {
          return (
            <div>
              <p className={` min-w-32 pr-4 `}>{row?.lctn ?? "-"}</p>
            </div>
          );
        },
      },
      {
        key: "expenseType",
        node: (row: any) => {
          return (
            <div
              onClick={() => {
                if (!isServiceInvoiceEnableEdit) return;
                setIsExpenseTypeEditModalOpen(true);
                setCurrentRow(row);
              }}
            >
              <p
                className={`w-fit rounded-md text-sm ml-2 px-2 py-1 font-semibold  ${
                  isServiceInvoiceEnableEdit
                    ? "text-blue-700 w-fit  cursor-pointer hover:text-blue-500 transition-transform"
                    : "text-white"
                }`}
                style={
                  row?.expType && !isServiceInvoiceEnableEdit
                    ? getLabelStyle(row.expType.backgroundColor)
                    : { backgroundColor: row?.expType?.backgroundColor }
                }
              >
                {(row?.expType as AccountExpenseType)?.name}
              </p>
            </div>
          );
        },
      },
      {
        key: "service",
        className: "min-w-32 pr-2",
        node: (row: any) => {
          return (
            <div
              onClick={() => {
                if (!isServiceInvoiceEnableEdit) return;
                setIsServiceEditModalOpen(true);
                setCurrentRow(row);
              }}
            >
              <p
                className={`${
                  isServiceInvoiceEnableEdit
                    ? "text-blue-700  w-fit  cursor-pointer hover:text-blue-500 transition-transform"
                    : ""
                }`}
              >
                {row?.service}
              </p>
            </div>
          );
        },
      },
      { key: "paymentMethodName", className: "min-w-32" },
      { key: "quantity", className: "min-w-32" },
      {
        key: "isAfterCount",
        node: (row: any) => {
          return isServiceInvoiceEnableEdit ? (
            <SwitchButton
              checked={row?.isAfterCount}
              onChange={() => {
                updateAccountExpense({
                  id: row?._id,
                  updates: {
                    ...row,
                    product: invoices?.find(
                      (invoice) => invoice?._id === row?._id
                    )?.product,
                    expenseType: invoices?.find(
                      (invoice) => invoice?._id === row?._id
                    )?.expenseType,
                    quantity: row?.quantity,
                    totalExpense: row?.totalExpense,
                    brand: invoices?.find(
                      (invoice) => invoice?._id === row?._id
                    )?.brand,
                    vendor: invoices?.find(
                      (invoice) => invoice?._id === row?._id
                    )?.vendor,
                    isAfterCount: !row?.isAfterCount,
                  },
                });
              }}
            />
          ) : row?.isAfterCount ? (
            <IoCheckmark className="text-blue-500 text-2xl" />
          ) : (
            <IoCloseOutline className="text-red-800 text-2xl" />
          );
        },
      },
      {
        key: "unitPrice",
        node: (row: any) => {
          return (
            <div className="min-w-32">
              <P1>{row?.unitPrice} ₺</P1>
            </div>
          );
        },
      },
      { key: "vat", className: "min-w-32 pr-2" },
      { key: "discount", className: "min-w-32 pr-2" },
      {
        key: "deposit",
        node: (row: any) => {
          return (
            <div className="min-w-32">
              <P1>
                {parseFloat(row?.deposit ?? 0)
                  .toFixed(2)
                  .replace(/\.?0*$/, "")}{" "}
                ₺
              </P1>
            </div>
          );
        },
      },
      {
        key: "totalExpense",
        node: (row: any) => {
          return (
            <div className="min-w-32">
              <P1>
                {parseFloat(row?.totalExpense)
                  .toFixed(4)
                  .replace(/\.?0*$/, "")}{" "}
                ₺
              </P1>
            </div>
          );
        },
      },
    ];
    if (isUnitPriceHidden) {
      return keys.filter((k) => k.key !== "unitPrice");
    }
    return keys;
  }, [isServiceInvoiceEnableEdit, isUnitPriceHidden, invoices]);

  const addButton = useMemo(
    () => ({
      name: t(`Add Invoice`),
      isModal: true,
      modal: (
        <GenericAddEditPanel
          isCancelConfirmationDialogExist={true}
          isOpen={isAddModalOpen}
          close={() => setIsAddModalOpen(false)}
          inputs={[
            ...inputs,
            {
              type: InputTypes.NUMBER,
              formKey: "price",
              label: t("Price"),
              placeholder: t("Price"),
              required: true,
              isMinNumber: false,
            },
            {
              type: InputTypes.NUMBER,
              formKey: "vat",
              label: t("Vat") + "%",
              placeholder: t("Vat") + "%",
              required: false,
            },
            {
              type: InputTypes.NUMBER,
              formKey: "discount",
              label: t("Discount") + "%",
              placeholder: t("Discount") + "%",
              required: false,
            },
            {
              type: InputTypes.NUMBER,
              formKey: "deposit",
              label: t("Deposit"),
              placeholder: t("Deposit"),
              required: false,
            },
            {
              type: InputTypes.TEXTAREA,
              formKey: "note",
              label: t("Note"),
              placeholder: t("Note"),
              required: false,
            },
          ]}
          formKeys={[
            ...formKeys,
            { key: "price", type: FormKeyTypeEnum.NUMBER },
            { key: "vat", type: FormKeyTypeEnum.NUMBER },
            { key: "discount", type: FormKeyTypeEnum.NUMBER },
            { key: "deposit", type: FormKeyTypeEnum.NUMBER },
          ]}
          submitFunction={() => {
            const discountedPrice =
              Number(serviceExpenseForm.price) -
              (Number(serviceExpenseForm?.discount ?? 0) / 100) *
                Number(serviceExpenseForm.price);
            createAccountExpense({
              ...serviceExpenseForm,
              type: ExpenseTypes.NONSTOCKABLE,
              paymentMethod:
                serviceExpenseForm?.paymentMethod === NOTPAID
                  ? ""
                  : serviceExpenseForm?.paymentMethod,
              isPaid:
                serviceExpenseForm?.paymentMethod === NOTPAID ? false : true,
              totalExpense:
                discountedPrice +
                Number(serviceExpenseForm?.vat ?? 0) * (discountedPrice / 100) -
                Number(serviceExpenseForm?.deposit ?? 0),
              deposit: Number(serviceExpenseForm?.deposit ?? 0),
            });
            setServiceExpenseForm({});
          }}
          submitItem={createAccountExpense as any}
          generalClassName="overflow-scroll min-w-[90%]"
          anotherPanelTopClassName=""
          topClassName="flex flex-col gap-2"
          nonImageInputsClassName="grid grid-cols-1 sm:grid-cols-2 gap-4"
          setForm={setServiceExpenseForm}
          constantValues={{
            date: format(new Date(), "yyyy-MM-dd"),
            ...serviceExpenseForm,
            isAfterCount: true,
          }}
          additionalCancelFunction={() => {
            setServiceExpenseForm({});
          }}
        />
      ),
      isModalOpen: isAddModalOpen,
      setIsModal: setIsAddModalOpen,
      isPath: false,
      icon: null,
      className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
      isDisabled: isActionDisabled(
        serviceInvoicePageDisabledCondition,
        ActionEnum.ADD,
        user
      ),
    }),
    [
      t,
      isAddModalOpen,
      inputs,
      formKeys,
      serviceExpenseForm,
      createAccountExpense,
      setServiceExpenseForm,
      serviceInvoicePageDisabledCondition,
      user,
    ]
  );
  const actions = [
    {
      name: t("Delete"),
      isDisabled: !isServiceInvoiceEnableEdit,
      icon: <HiOutlineTrash />,
      setRow: setRowToAction,
      modal: rowToAction ? (
        <ConfirmationDialog
          isOpen={isCloseAllConfirmationDialogOpen}
          close={() => setIsCloseAllConfirmationDialogOpen(false)}
          confirm={() => {
            deleteAccountExpense(rowToAction?._id);
            setIsCloseAllConfirmationDialogOpen(false);
          }}
          title="Delete Invoice"
          text={`${rowToAction?.service} invoice will be deleted. Are you sure you want to continue?`}
        />
      ) : null,
      className: "text-red-500 cursor-pointer text-2xl  ",
      isModal: true,
      isModalOpen: isCloseAllConfirmationDialogOpen,
      setIsModal: setIsCloseAllConfirmationDialogOpen,
      isPath: false,
    },
    {
      name: t("Edit"),
      isDisabled: !isServiceInvoiceEnableEdit,
      icon: <FiEdit />,
      className: "text-blue-500 cursor-pointer text-xl ",
      isModal: true,
      setRow: setRowToAction,
      modal:
        rowToAction && invoices ? (
          <GenericAddEditPanel
            additionalCancelFunction={() => {
              setServiceExpenseForm({});
            }}
            additionalSubmitFunction={() => {
              setServiceExpenseForm({});
            }}
            isOpen={isEditModalOpen}
            close={() => setIsEditModalOpen(false)}
            inputs={[
              ...inputs,
              {
                type: InputTypes.NUMBER,
                formKey: "totalExpense",
                label: t("Total Expense"),
                placeholder: t("Total Expense"),
                required: true,
              },
              {
                type: InputTypes.NUMBER,
                formKey: "deposit",
                label: t("Deposit"),
                placeholder: t("Deposit"),
                required: false,
              },
              {
                type: InputTypes.TEXTAREA,
                formKey: "note",
                label: t("Note"),
                placeholder: t("Note"),
                required: false,
              },
            ]}
            formKeys={[
              ...formKeys,
              { key: "totalExpense", type: FormKeyTypeEnum.NUMBER },
              { key: "deposit", type: FormKeyTypeEnum.NUMBER },
            ]}
            setForm={setServiceExpenseForm}
            submitItem={updateAccountExpense as any}
            isEditMode={true}
            generalClassName="overflow-scroll min-w-[90%]"
            anotherPanelTopClassName=""
            topClassName="flex flex-col gap-2"
            nonImageInputsClassName="grid grid-cols-1 sm:grid-cols-2 gap-4"
            itemToEdit={{
              id: rowToAction?._id,
              updates: {
                ...rowToAction,
                date: rowToAction?.date,
                service: rowToAction?.srvc?._id,
                expenseType: rowToAction?.expType?._id,
                quantity: rowToAction?.quantity,
                totalExpense: rowToAction?.totalExpense,
                vendor: rowToAction?.vndr._id,
                note: rowToAction?.note,
                location: rowToAction?.location,
                paymentMethod: rowToAction?.paymentMethod,
              },
            }}
          />
        ) : null,
      isModalOpen: isEditModalOpen,
      setIsModal: setIsEditModalOpen,
      isPath: false,
    },
  ];
  const tableFilters = useMemo(
    () => [
      {
        isUpperSide: true,
        node: (
          <QuickDateRangeFilter
            startDate={filterExpensesPanelFormElements.after}
            endDate={filterExpensesPanelFormElements.before}
            onChange={(start: string, end: string) => {
              const isReset = !start && !end;
              setFilterExpensesPanelFormElements({
                ...filterExpensesPanelFormElements,
                after: isReset
                  ? initialFilterExpensesPanelFormElements.after
                  : start,
                before: isReset ? "" : end,
                date: "",
              });
            }}
          />
        ),
      },
      {
        label: t("Total") + " :",
        isUpperSide: false,
        isDisabled: isActionDisabled(
          serviceInvoicePageDisabledCondition,
          ActionEnum.SHOWTOTAL,
          user
        ),
        node: (
          <div className="flex flex-row gap-2">
            <p>
              {new Intl.NumberFormat("en-US", {
                style: "decimal",
                minimumFractionDigits: 3,
                maximumFractionDigits: 3,
              }).format(invoicesPayload?.overallTotalExpense ?? 0)}{" "}
              ₺
            </p>
          </div>
        ),
      },
      {
        label: t("Enable Edit"),
        isUpperSide: true,
        isDisabled: isActionDisabled(
          serviceInvoicePageDisabledCondition,
          ActionEnum.ENABLEEDIT,
          user
        ),
        node: (
          <SwitchButton
            checked={isServiceInvoiceEnableEdit}
            onChange={() => {
              setIsServiceInvoiceEnableEdit(!isServiceInvoiceEnableEdit);
            }}
          />
        ),
      },
      {
        label: t("Show Filters"),
        isUpperSide: true,
        node: (
          <SwitchButton
            checked={showExpensesFilters}
            onChange={() => {
              setShowExpensesFilters(!showExpensesFilters);
            }}
          />
        ),
      },
    ],
    [
      t,
      invoicesPayload,
      isServiceInvoiceEnableEdit,
      setIsServiceInvoiceEnableEdit,
      showExpensesFilters,
      setShowExpensesFilters,
      serviceInvoicePageDisabledCondition,
      user,
    ]
  );
  const filterPanel = useMemo(
    () => ({
      isFilterPanelActive: showExpensesFilters,
      inputs: filterPanelInputs,
      formElements: filterExpensesPanelFormElements,
      setFormElements: setFilterExpensesPanelFormElements,
      closeFilters: () => setShowExpensesFilters(false),
      additionalFilterCleanFunction: () => {
        setFilterExpensesPanelFormElements(
          initialFilterExpensesPanelFormElements
        );
      },
    }),
    [
      showExpensesFilters,
      filterPanelInputs,
      filterExpensesPanelFormElements,
      setFilterExpensesPanelFormElements,
      setShowExpensesFilters,
      initialFilterExpensesPanelFormElements,
    ]
  );
  const pagination = useMemo(() => {
    return invoicesPayload
      ? {
          totalPages: invoicesPayload?.totalPages,
          totalRows: invoicesPayload?.totalNumber,
        }
      : null;
  }, [invoicesPayload]);
  const outsideSort = useMemo(
    () => ({
      filterPanelFormElements: filterExpensesPanelFormElements,
      setFilterPanelFormElements: setFilterExpensesPanelFormElements,
    }),
    [filterExpensesPanelFormElements, setFilterExpensesPanelFormElements]
  );
  const outsideSearchProps = useMemo(() => {
    return {
      t,
      filterPanelFormElements: filterExpensesPanelFormElements,
      setFilterPanelFormElements: setFilterExpensesPanelFormElements,
    };
  }, [t, filterExpensesPanelFormElements, setFilterExpensesPanelFormElements]);
  useMemo(() => {
    setCurrentPage(1);
  }, [filterExpensesPanelFormElements, setCurrentPage]);

  return (
    <>
      <div className="w-[95%] mx-auto ">
        <GenericTable
          rowKeys={rowKeys}
          actions={actions}
          filters={tableFilters}
          outsideSortProps={outsideSort}
          isActionsActive={isServiceInvoiceEnableEdit}
          isActionsAtFront={isServiceInvoiceEnableEdit}
          columns={
            isServiceInvoiceEnableEdit
              ? [{ key: t("Action"), isSortable: false }, ...columns]
              : columns
          }
          rows={rows ?? []}
          title={t("Service Expenses")}
          outsideSearchProps={outsideSearchProps}
          addButton={addButton}
          filterPanel={filterPanel}
          isSearch={false}
          {...(pagination && { pagination })}
          isAllRowPerPageOption={false}
        />
        {isAddServiceModalOpen && (
          <GenericAddEditPanel
            isOpen={isAddServiceModalOpen}
            close={() => setIsAddServiceModalOpen(false)}
            inputs={addServiceInputs}
            formKeys={addServiceFormKeys}
            setForm={setAddServiceForm}
            submitItem={createAccountService as any}
            generalClassName="overflow-visible"
            submitFunction={() => {
              createAccountService({
                ...addServiceForm,
              });
              setAddServiceForm({
                name: "",
                vendor: [],
                expenseType: [],
              });
            }}
            topClassName="flex flex-col gap-2 "
          />
        )}
        {isServiceEditModalOpen && currentRow && (
          <GenericAddEditPanel
            isOpen={isServiceEditModalOpen}
            close={() => setIsServiceEditModalOpen(false)}
            inputs={addServiceInputs}
            formKeys={addServiceFormKeys}
            generalClassName="overflow-scroll"
            submitItem={updateAccountService as any}
            setForm={setAddServiceForm}
            isEditMode={true}
            topClassName="flex flex-col gap-2 "
            constantValues={{
              name: currentRow?.srvc?.name,
              expenseType: currentRow?.srvc?.expenseType,
              vendor: currentRow?.srvc?.vendor,
            }}
            handleUpdate={() => {
              updateAccountService({
                id: currentRow?.srvc?._id,
                updates: {
                  ...addServiceForm,
                },
              });
            }}
          />
        )}
        {isAddVendorOpen && (
          <GenericAddEditPanel
            isOpen={isAddVendorOpen}
            close={() => setIsAddVendorOpen(false)}
            inputs={nameInput}
            formKeys={nameFormKey}
            submitItem={createAccountVendor as any}
            topClassName="flex flex-col gap-2 "
          />
        )}
        {isAddExpenseTypeOpen && (
          <GenericAddEditPanel
            isOpen={isAddExpenseTypeOpen}
            close={() => setIsAddExpenseTypeOpen(false)}
            inputs={expenseTypeInputs}
            formKeys={expenseTypeFormKeys}
            submitItem={createAccountExpenseType as any}
            topClassName="flex flex-col gap-2 "
          />
        )}
        {isVendorEditModalOpen && currentRow && (
          <GenericAddEditPanel
            isOpen={isVendorEditModalOpen}
            close={() => setIsVendorEditModalOpen(false)}
            inputs={nameInput}
            formKeys={nameFormKey}
            submitItem={updateAccountVendor as any}
            isEditMode={true}
            topClassName="flex flex-col gap-2 "
            itemToEdit={{ id: currentRow?.vndr._id, updates: currentRow?.vndr }}
          />
        )}

        {isExpenseTypeEditModalOpen && currentRow && (
          <GenericAddEditPanel
            isOpen={isExpenseTypeEditModalOpen}
            close={() => setIsExpenseTypeEditModalOpen(false)}
            inputs={expenseTypeInputs}
            formKeys={expenseTypeFormKeys}
            submitItem={updateAccountExpenseType as any}
            isEditMode={true}
            topClassName="flex flex-col gap-2 "
            itemToEdit={{
              id: currentRow?.expType?._id,
              updates: currentRow?.expType,
            }}
          />
        )}
      </div>
      {quickCreateModals}
    </>
  );
};

export default ServiceInvoice;
