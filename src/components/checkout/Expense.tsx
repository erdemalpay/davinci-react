import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiEdit } from "react-icons/fi";
import { HiOutlineTrash } from "react-icons/hi2";
import { useFilterContext } from "../../context/Filter.context";
import { useGeneralContext } from "../../context/General.context";
import { useLocationContext } from "../../context/Location.context";
import { useUserContext } from "../../context/User.context";
import {
  AccountExpenseType,
  ActionEnum,
  DisabledConditionEnum,
  ExpenseTypes,
  commonDateOptions,
  FormElementsState,
  DateRangeKey,
} from "../../types";
import { useGetAccountBrands } from "../../utils/api/account/brand";
import {
  useAccountExpenseMutations,
  useAccountExpenseSimpleMutations,
  useGetAccountExpenses,
} from "../../utils/api/account/expense";
import { useGetAccountExpenseTypes } from "../../utils/api/account/expenseType";
import { useGetAccountPaymentMethods } from "../../utils/api/account/paymentMethod";
import { useGetAccountProducts } from "../../utils/api/account/product";
import { useGetAccountServices } from "../../utils/api/account/service";
import { useGetAccountVendors } from "../../utils/api/account/vendor";
import { useGetStockLocations } from "../../utils/api/location";
import { useGetDisabledConditions } from "../../utils/api/panelControl/disabledCondition";
import { formatAsLocalDate } from "../../utils/format";
import { getItem } from "../../utils/getItem";
import {
  BrandInput,
  ExpenseTypeInput,
  PaymentMethodInput,
  ProductInput,
  QuantityInput,
  ServiceInput,
  StockLocationInput,
  VendorInput,
} from "../../utils/panelInputs";
import { ConfirmationDialog } from "../common/ConfirmationDialog";
import { QuickDateRangeFilter } from "../common/QuickDateRangeFilter";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import GenericTable from "../panelComponents/Tables/GenericTable";
import { P1 } from "../panelComponents/Typography";
import SwitchButton from "../panelComponents/common/SwitchButton";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import { dateRanges } from "../../utils/api/dateRanges";
import { getLabelStyle } from "../../utils/labelColor";

const Expenses = () => {
  const { t } = useTranslation();
  const { user } = useUserContext();
  const { selectedLocationId } = useLocationContext();
  const {
    rowsPerPage,
    currentPage,
    setCurrentPage,
    allExpenseForm,
    setAllExpenseForm,
  } = useGeneralContext();
  const {
    initialFilterCheckoutPanelFormElements,
    filterCheckoutPanelFormElements,
    setFilterCheckoutPanelFormElements,
  } = useFilterContext();
  const invoicesPayload = useGetAccountExpenses(
    currentPage,
    rowsPerPage,
    filterCheckoutPanelFormElements
  );
  const invoices = invoicesPayload?.data;
  const locations = useGetStockLocations();
  const expenseTypes = useGetAccountExpenseTypes();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const brands = useGetAccountBrands();
  const vendors = useGetAccountVendors();
  const paymentMethods = useGetAccountPaymentMethods();
  const products = useGetAccountProducts();
  const services = useGetAccountServices();
  const [tableKey, setTableKey] = useState(0);
  const { updateAccountExpenseSimple } = useAccountExpenseSimpleMutations();
  const disabledConditions = useGetDisabledConditions();

  const expensePageDisabledCondition = useMemo(() => {
    return getItem(DisabledConditionEnum.CHECKOUT_EXPENSE, disabledConditions);
  }, [disabledConditions]);
  const [showFilters, setShowFilters] = useState(false);
  const { createAccountExpense, updateAccountExpense, deleteAccountExpense } =
    useAccountExpenseMutations();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productExpenseForm, setProductExpenseForm] = useState<any>({});
  const [isEnableEdit, setIsEnableEdit] = useState(false);
  const [rowToAction, setRowToAction] = useState<any>();
  const [
    isCloseAllConfirmationDialogOpen,
    setIsCloseAllConfirmationDialogOpen,
  ] = useState(false);
  const allRows = invoices
    ?.map((invoice) => {
      return {
        ...invoice,
        product: getItem(invoice?.product, products)?.name,
        expenseType: getItem(invoice?.expenseType, expenseTypes)?.name,
        brand: getItem(invoice?.brand, brands)?.name,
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
        service: getItem(invoice?.service, services)?.name,
      };
    })
    ?.sort((a, b) => {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  const [rows, setRows] = useState(allRows);
  const filterPanelInputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "type",
        label: t("Expense Category"),
        options: Object.entries(ExpenseTypes).map((item) => {
          return {
            value: item[1],
            label: t(item[1]),
          };
        }),
        invalidateKeys: [
          { key: "product", defaultValue: "" },
          { key: "service", defaultValue: "" },
        ],
        placeholder: t("Expense Category"),
        isMultiple: false,
        required: true,
      },
      ProductInput({
        products: products,
        required: true,
        isDisabled:
          filterCheckoutPanelFormElements?.type !== ExpenseTypes.STOCKABLE,
        t,
      }),
      ServiceInput({
        services: services,
        required: true,
        isDisabled:
          filterCheckoutPanelFormElements?.type !== ExpenseTypes.NONSTOCKABLE,
        t,
      }),

      VendorInput({ vendors: vendors, required: true, isMultiple: true, t }),
      BrandInput({ brands: brands, required: true, isMultiple: true, t }),
      ExpenseTypeInput({ expenseTypes: expenseTypes, required: true, t }),
      PaymentMethodInput({
        paymentMethods: paymentMethods?.filter((pm) => pm?.isUsedAtExpense),
        required: true,
        isMultiple: true,
        t,
      }),
      StockLocationInput({ locations: locations, t }),
      {
        type: InputTypes.SELECT,
        formKey: "date",
        label: t("Date"),
        options: commonDateOptions.map((option) => {
          return {
            value: option.value,
            label: t(option.label),
          };
        }),
        placeholder: t("Date"),
        required: true,
        additionalOnChange: ({ value }: { value: string }) => {
          const dateRange = dateRanges[value as DateRangeKey];
          if (dateRange) {
            setFilterCheckoutPanelFormElements((prev: FormElementsState) => ({
              ...prev,
              ...dateRange(),
            }));
          }
        },
      },
      {
        type: InputTypes.DATE,
        formKey: "after",
        label: t("Start Date"),
        placeholder: t("Start Date"),
        invalidateKeys: [{ key: "date", defaultValue: "" }],
        required: true,
        isDatePicker: true,
      },
      {
        type: InputTypes.DATE,
        formKey: "before",
        label: t("End Date"),
        placeholder: t("End Date"),
        invalidateKeys: [{ key: "date", defaultValue: "" }],
        required: true,
        isDatePicker: true,
      },
    ],
    [
      products,
      services,
      vendors,
      brands,
      expenseTypes,
      paymentMethods,
      locations,
      filterCheckoutPanelFormElements?.type,
      t,
    ]
  );
  const expenseTypeInputOptions = () => {
    if (allExpenseForm?.type === ExpenseTypes.STOCKABLE) {
      return (
        expenseTypes.filter((exp) =>
          products
            .find((prod) => prod._id === allExpenseForm?.product)
            ?.expenseType.includes(exp._id)
        ) ?? []
      );
    } else if (allExpenseForm?.type === ExpenseTypes.NONSTOCKABLE) {
      return (
        expenseTypes.filter((exp) =>
          services
            .find((item) => item._id === allExpenseForm?.service)
            ?.expenseType.includes(exp._id)
        ) ?? []
      );
    } else {
      return [];
    }
  };
  const brandInputOptions = () => {
    if (allExpenseForm?.type === ExpenseTypes.STOCKABLE) {
      return (
        brands?.filter((brnd) =>
          products
            .find((prod) => prod._id === allExpenseForm?.product)
            ?.brand?.includes(brnd._id)
        ) ?? []
      );
    } else {
      return [];
    }
  };
  const vendorInputOptions = () => {
    if (allExpenseForm?.type === ExpenseTypes.STOCKABLE) {
      return (
        vendors?.filter((vndr) =>
          products
            .find((prod) => prod._id === allExpenseForm?.product)
            ?.vendor?.includes(vndr._id)
        ) ?? []
      );
    } else if (allExpenseForm?.type === ExpenseTypes.NONSTOCKABLE) {
      return (
        vendors?.filter((vndr) =>
          services
            .find((item) => item._id === allExpenseForm?.service)
            ?.vendor?.includes(vndr._id)
        ) ?? []
      );
    } else {
      return [];
    }
  };
  const inputs = [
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
      formKey: "type",
      label: t("Expense Category"),
      options: Object.entries(ExpenseTypes).map((item) => {
        return {
          value: item[1],
          label: t(item[1]),
        };
      }),
      placeholder: t("Expense Category"),
      isMultiple: false,
      required: true,
      invalidateKeys: [
        { key: "product", defaultValue: "" },
        { key: "service", defaultValue: "" },
        { key: "expenseType", defaultValue: "" },
        { key: "brand", defaultValue: "" },
        { key: "vendor", defaultValue: "" },
      ],
    },
    {
      type: InputTypes.SELECT,
      formKey: "product",
      label: t("Product"),
      options: products.map((product) => ({
        value: product._id,
        label: product.name,
      })),
      placeholder: t("Product"),
      required: allExpenseForm?.type === ExpenseTypes.STOCKABLE,
      isDisabled: allExpenseForm?.type !== ExpenseTypes.STOCKABLE,
      invalidateKeys: [
        { key: "expenseType", defaultValue: "" },
        { key: "brand", defaultValue: "" },
        { key: "vendor", defaultValue: "" },
      ],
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
      required: allExpenseForm?.type === ExpenseTypes.NONSTOCKABLE,
      isDisabled: allExpenseForm?.type !== ExpenseTypes.NONSTOCKABLE,
      invalidateKeys: [
        { key: "expenseType", defaultValue: "" },
        { key: "brand", defaultValue: "" },
        { key: "vendor", defaultValue: "" },
      ],
    },
    ExpenseTypeInput({
      expenseTypes: expenseTypeInputOptions() ?? [],
      required: true,
      t,
    }),
    BrandInput({
      isDisabled: allExpenseForm?.type === ExpenseTypes.NONSTOCKABLE,
      brands: brandInputOptions() ?? [],
      t,
    }),
    VendorInput({
      vendors: vendorInputOptions() ?? [],
      required: true,
      t,
    }),
    PaymentMethodInput({
      paymentMethods: paymentMethods?.filter((pm) => pm?.isUsedAtExpense),
      required: true,
      t,
    }),
    {
      type: InputTypes.CHECKBOX,
      formKey: "isStockIncrement",
      label: t("Stock Increment"),
      placeholder: t("Stock Increment"),
      required: false,
      isDisabled: allExpenseForm?.type !== ExpenseTypes.STOCKABLE,
      isTopFlexRow: true,
    },
    QuantityInput({ t }),
    {
      type: InputTypes.CHECKBOX,
      formKey: "isAfterCount",
      label: t("Is After Count"),
      placeholder: t("Is After Count"),
      required: true,
      isTopFlexRow: true,
    },
  ];
  const formKeys = [
    { key: "date", type: FormKeyTypeEnum.DATE },
    { key: "product", type: FormKeyTypeEnum.STRING },
    { key: "expenseType", type: FormKeyTypeEnum.STRING },
    { key: "brand", type: FormKeyTypeEnum.STRING },
    { key: "vendor", type: FormKeyTypeEnum.STRING },
    { key: "note", type: FormKeyTypeEnum.STRING },
    { key: "paymentMethod", type: FormKeyTypeEnum.STRING },
    { key: "isStockIncrement", type: FormKeyTypeEnum.BOOLEAN },
    { key: "quantity", type: FormKeyTypeEnum.NUMBER },
    { key: "isAfterCount", type: FormKeyTypeEnum.BOOLEAN },
  ];
  const columns = [
    {
      key: "ID",
      isSortable: true,
      correspondingKey: "_id",
    },
    {
      key: t("Date"),
      isSortable: true,
      correspondingKey: "date",
    },
    {
      key: t("Expense Category"),
      isSortable: true,
      correspondingKey: "type",
      className: "min-w-40 pr-2",
    },
    {
      key: t("Note"),
      isSortable: true,
      correspondingKey: "note",
    },
    { key: t("Is After Count"), isSortable: true },
    {
      key: t("Brand"),
      className: "min-w-32 pr-2",
      isSortable: true,
      correspondingKey: "brand",
    },
    {
      key: t("Vendor"),
      className: "min-w-32 pr-2",
      isSortable: true,
      correspondingKey: "vendor",
    },
    {
      key: t("Location"),
      isSortable: true,
      correspondingKey: "location",
    },
    {
      key: t("Expense Type"),
      className: "min-w-40 pr-2",
      isSortable: true,
      correspondingKey: "expenseType",
    },
    {
      key: t("Product"),
      className: "min-w-32 pr-2",
      isSortable: false,
    },
    {
      key: t("Quantity"),
      isSortable: true,
      correspondingKey: "quantity",
    },
    { key: t("Unit Price"), isSortable: false },
    { key: t("Vat") + "%", isSortable: true },
    { key: t("Discount") + "%", isSortable: true },
    {
      key: t("Deposit"),
      isSortable: false,
      correspondingKey: "deposit",
    },
    {
      key: t("Total Expense"),
      isSortable: true,
      correspondingKey: "totalExpense",
    },
  ];

  const rowKeys = [
    { key: "_id", className: "min-w-32 pr-2" },
    {
      key: "date",
      className: "min-w-32 pr-2",
      node: (row: any) => {
        return row.formattedDate;
      },
    },
    {
      key: "type",
      className: "min-w-32 pr-2",
      node: (row: any) => {
        return t(row.type);
      },
    },
    { key: "note", className: "min-w-40 pr-2" },
    {
      key: "isAfterCount",
      node: (row: any) => {
        return (
          <SwitchButton
            checked={row?.isAfterCount}
            onChange={() => {
              updateAccountExpenseSimple({
                id: row._id,
                updates: {
                  ...row,
                  product: invoices?.find((invoice) => invoice?._id === row._id)
                    ?.product,
                  expenseType: invoices?.find(
                    (invoice) => invoice?._id === row._id
                  )?.expenseType,
                  quantity: row.quantity,
                  totalExpense: row.totalExpense,
                  brand: invoices?.find((invoice) => invoice?._id === row._id)
                    ?.brand,
                  vendor: invoices?.find((invoice) => invoice?._id === row._id)
                    ?.vendor,
                  isAfterCount: !row?.isAfterCount,
                },
              });
            }}
          />
        );
      },
    },
    {
      key: "brand",
      node: (row: any) => {
        return (
          <div>
            <p className="min-w-32 pr-2">{row.brand ?? "-"}</p>
          </div>
        );
      },
    },
    {
      key: "vendor",
      node: (row: any) => {
        return (
          <div>
            <p className="min-w-32 pr-2">{row.vendor ?? "-"}</p>
          </div>
        );
      },
    },
    {
      key: "lctn",
      node: (row: any) => {
        return (
          <div>
            <p className="min-w-32 pr-4">{row.lctn ?? "-"}</p>
          </div>
        );
      },
    },
    {
      key: "expenseType",
      node: (row: any) => {
        return (
          <div>
            <p
              className={`w-fit rounded-md text-sm ml-2 px-2 py-1 font-semibold text-white  `}
              style={
                row?.expType
                  ? getLabelStyle(row.expType.backgroundColor)
                  : undefined
              }
            >
              {(row?.expType as AccountExpenseType)?.name}
            </p>
          </div>
        );
      },
    },
    {
      key: "product",
      node: (row: any) => {
        return (
          <div>
            <p className="min-w-32 pr-2">
              {row?.type === ExpenseTypes.STOCKABLE
                ? row?.product
                : row?.service}
            </p>
          </div>
        );
      },
    },
    { key: "quantity", className: "min-w-32" },
    {
      key: "unitPrice",
      node: (row: any) => {
        return (
          <div className="min-w-32">
            <P1>
              {parseFloat(row.unitPrice)
                .toFixed(2)
                .replace(/\.?0*$/, "")}{" "}
              ₺
            </P1>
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
              {parseFloat(row.totalExpense)
                .toFixed(2)
                .replace(/\.?0*$/, "")}{" "}
              ₺
            </P1>
          </div>
        );
      },
    },
  ];
  const tableFilters = [
    {
      isUpperSide: true,
      node: (
        <QuickDateRangeFilter
          startDate={filterCheckoutPanelFormElements.after}
          endDate={filterCheckoutPanelFormElements.before}
          onChange={(start: string, end: string) => {
            const isReset = !start && !end;
            setFilterCheckoutPanelFormElements({
              ...filterCheckoutPanelFormElements,
              after: isReset
                ? initialFilterCheckoutPanelFormElements.after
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
      node: (
        <div className="flex flex-row gap-2">
          <p>
            {(invoicesPayload?.generalTotalExpense ?? 0)
              .toFixed(2)
              .replace(/\.?0*$/, "")}{" "}
            ₺
          </p>
        </div>
      ),
      isDisabled: expensePageDisabledCondition?.actions?.some(
        (ac) =>
          ac.action === ActionEnum.SHOWTOTAL &&
          user?.role?._id &&
          !ac?.permissionsRoles?.includes(user?.role?._id)
      ),
    },
    {
      label: t("Enable Edit"),
      isUpperSide: true,
      node: <SwitchButton checked={isEnableEdit} onChange={setIsEnableEdit} />,
      isDisabled: expensePageDisabledCondition?.actions?.some(
        (ac) =>
          ac.action === ActionEnum.ENABLEEDIT &&
          user?.role?._id &&
          !ac?.permissionsRoles?.includes(user?.role?._id)
      ),
    },
    {
      label: t("Show Filters"),
      isUpperSide: true,
      node: <SwitchButton checked={showFilters} onChange={setShowFilters} />,
    },
  ];

  const addButton = {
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
        generalClassName="overflow-scroll"
        submitFunction={() => {
          const discountedPrice =
            Number(allExpenseForm.price) -
            (Number(allExpenseForm?.discount || 0) / 100) *
              Number(allExpenseForm.price);
          createAccountExpense({
            ...allExpenseForm,
            location: selectedLocationId,
            paymentMethod: allExpenseForm.paymentMethod,
            isPaid: true,
            quantity: Number(allExpenseForm.quantity),
            totalExpense:
              discountedPrice +
              Number(allExpenseForm?.vat || 0) * (discountedPrice / 100) -
              Number(allExpenseForm?.deposit ?? 0),
            deposit: Number(allExpenseForm?.deposit ?? 0),
          });
          setAllExpenseForm({});
        }}
        additionalCancelFunction={() => {
          setAllExpenseForm({});
        }}
        submitItem={createAccountExpense as any}
        topClassName="flex flex-col gap-2 "
        setForm={setAllExpenseForm}
        constantValues={{
          date: format(new Date(), "yyyy-MM-dd"),
          ...allExpenseForm,
          location: selectedLocationId,
          isAfterCount: true,
          isStockIncrement: true,
          isPaid: true,
        }}
      />
    ),
    isModalOpen: isAddModalOpen,
    setIsModal: setIsAddModalOpen,
    isPath: false,
    icon: null,
    className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
    isDisabled: expensePageDisabledCondition?.actions?.some(
      (ac) =>
        ac.action === ActionEnum.ADD &&
        user?.role?._id &&
        !ac?.permissionsRoles?.includes(user?.role?._id)
    ),
  };
  const actions = [
    {
      name: t("Delete"),
      isDisabled: expensePageDisabledCondition?.actions?.some(
        (ac) =>
          ac.action === ActionEnum.DELETE &&
          user?.role?._id &&
          !ac?.permissionsRoles?.includes(user?.role?._id)
      ),
      icon: <HiOutlineTrash />,
      setRow: setRowToAction,
      modal: rowToAction ? (
        <ConfirmationDialog
          isOpen={isCloseAllConfirmationDialogOpen}
          close={() => setIsCloseAllConfirmationDialogOpen(false)}
          confirm={() => {
            deleteAccountExpense(rowToAction._id);
            setIsCloseAllConfirmationDialogOpen(false);
          }}
          title="Delete Invoice"
          text={`${rowToAction.product} invoice will be deleted. Are you sure you want to continue?`}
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
      isDisabled: !isEnableEdit,
      icon: <FiEdit />,
      className: "text-blue-500 cursor-pointer text-xl ",
      isModal: true,
      setRow: setRowToAction,
      modal: rowToAction ? (
        <GenericAddEditPanel
          additionalCancelFunction={() => {
            setProductExpenseForm({});
          }}
          additionalSubmitFunction={() => {
            setProductExpenseForm({});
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
          setForm={setAllExpenseForm}
          submitItem={updateAccountExpense as any}
          isEditMode={true}
          generalClassName="overflow-scroll min-w-[90%]"
          anotherPanelTopClassName=""
          topClassName="flex flex-col gap-2"
          nonImageInputsClassName="grid grid-cols-1 sm:grid-cols-2 gap-4"
          constantValues={{
            type: invoices?.find((invoice) => invoice?._id === rowToAction._id)
              ?.product
              ? ExpenseTypes.STOCKABLE
              : ExpenseTypes.NONSTOCKABLE,
          }}
          itemToEdit={{
            id: rowToAction._id,
            updates: {
              ...rowToAction,
              date: rowToAction.date,
              product: invoices?.find(
                (invoice) => invoice?._id === rowToAction._id
              )?.product,
              service: invoices?.find(
                (invoice) => invoice?._id === rowToAction._id
              )?.service,
              expenseType: invoices?.find(
                (invoice) => invoice?._id === rowToAction._id
              )?.expenseType,
              quantity: rowToAction.quantity,
              totalExpense: rowToAction.totalExpense,
              brand: invoices?.find(
                (invoice) => invoice?._id === rowToAction._id
              )?.brand,
              vendor: invoices?.find(
                (invoice) => invoice?._id === rowToAction._id
              )?.vendor,
            },
          }}
        />
      ) : null,
      isModalOpen: isEditModalOpen,
      setIsModal: setIsEditModalOpen,
      isPath: false,
    },
  ];
  const filterPanel = {
    isFilterPanelActive: showFilters,
    inputs: filterPanelInputs,
    formElements: filterCheckoutPanelFormElements,
    setFormElements: setFilterCheckoutPanelFormElements,
    closeFilters: () => setShowFilters(false),
    additionalFilterCleanFunction: () => {
      setFilterCheckoutPanelFormElements(
        initialFilterCheckoutPanelFormElements
      );
    },
  };
  const pagination = invoicesPayload
    ? {
        totalPages: invoicesPayload.totalPages,
        totalRows: invoicesPayload.totalNumber,
      }
    : null;
  const outsideSearchProps = useMemo(() => {
    return {
      t,
      filterPanelFormElements: filterCheckoutPanelFormElements,
      setFilterPanelFormElements: setFilterCheckoutPanelFormElements,
    };
  }, [t, filterCheckoutPanelFormElements, setFilterCheckoutPanelFormElements]);
  const outsideSort = {
    filterPanelFormElements: filterCheckoutPanelFormElements,
    setFilterPanelFormElements: setFilterCheckoutPanelFormElements,
  };
  useEffect(() => {
    setCurrentPage(1);
  }, [filterCheckoutPanelFormElements]);
  useEffect(() => {
    setTableKey((prev) => prev + 1);
    setRows(allRows);
  }, [
    invoicesPayload,
    filterCheckoutPanelFormElements,
    products,
    products,
    expenseTypes,
    brands,
    vendors,
    services,
    locations,
    services,
  ]);
  return (
    <>
      <div className="w-[95%] mx-auto ">
        <GenericTable
          key={tableKey}
          rowKeys={rowKeys}
          filters={tableFilters}
          outsideSortProps={outsideSort}
          isActionsAtFront={isEnableEdit}
          columns={
            isEnableEdit
              ? [{ key: t("Action"), isSortable: false }, ...columns]
              : columns
          }
          rows={rows ?? []}
          title={t("Expenses")}
          filterPanel={filterPanel}
          isSearch={false}
          addButton={addButton}
          outsideSearchProps={outsideSearchProps}
          actions={actions}
          isActionsActive={isEnableEdit}
          {...(pagination && { pagination })}
          isAllRowPerPageOption={false}
        />
      </div>
    </>
  );
};

export default Expenses;
