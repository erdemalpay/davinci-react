import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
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
import { useGetAccountBrands } from "../../utils/api/account/brand";
import {
  useAccountExpenseMutations,
  useGetAccountExpenses,
} from "../../utils/api/account/expense";
import { useGetAccountExpenseTypes } from "../../utils/api/account/expenseType";
import { useGetAccountPaymentMethods } from "../../utils/api/account/paymentMethod";
import { useGetAccountProducts } from "../../utils/api/account/product";
import { useGetAccountServices } from "../../utils/api/account/service";
import { useGetAccountVendors } from "../../utils/api/account/vendor";
import { dateRanges } from "../../utils/api/dateRanges";
import { useGetStockLocations } from "../../utils/api/location";
import { useGetDisabledConditions } from "../../utils/api/panelControl/disabledCondition";
import { formatAsLocalDate } from "../../utils/format";
import { getItem } from "../../utils/getItem";
import { getActiveLocations } from "../../utils/locationVisibility";
import { isActionDisabled } from "../../utils/permissions";
import { QuickCreateTarget, useQuickCreate } from "../common/QuickCreate";
import { QuickDateRangeFilter } from "../common/QuickDateRangeFilter";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import GenericTable from "../panelComponents/Tables/GenericTable";
import { P1 } from "../panelComponents/Typography";
import SwitchButton from "../panelComponents/common/SwitchButton";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import { getLabelStyle } from "../../utils/labelColor";

const AllExpenses = () => {
  const { t } = useTranslation();
  const paymentMethods = useGetAccountPaymentMethods();
  const {
    rowsPerPage,
    currentPage,
    setCurrentPage,
    allExpenseForm,
    setAllExpenseForm,
  } = useGeneralContext();
  const {
    filterExpensesPanelFormElements,
    setFilterExpensesPanelFormElements,
    showExpensesFilters,
    setShowExpensesFilters,
    initialFilterExpensesPanelFormElements,
  } = useFilterContext();
  const invoicesPayload = useGetAccountExpenses(
    currentPage,
    rowsPerPage,
    filterExpensesPanelFormElements,
    true
  );
  const invoices = invoicesPayload?.data;
  // the product/service filter inputs are only enabled for the matching expense
  // category, so drop values coming from another expenses tab that cannot be
  // edited here
  useEffect(() => {
    const type = filterExpensesPanelFormElements?.type;
    setFilterExpensesPanelFormElements({
      ...filterExpensesPanelFormElements,
      product:
        type === ExpenseTypes.STOCKABLE
          ? filterExpensesPanelFormElements.product
          : initialFilterExpensesPanelFormElements.product,
      service:
        type === ExpenseTypes.NONSTOCKABLE
          ? filterExpensesPanelFormElements.service
          : initialFilterExpensesPanelFormElements.service,
    });
  }, []);
  const locations = useGetStockLocations();
  const expenseTypes = useGetAccountExpenseTypes();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const brands = useGetAccountBrands();
  const vendors = useGetAccountVendors();
  const products = useGetAccountProducts();
  const { createNewProduct, createNewFor, quickCreateModals } =
    useQuickCreate();
  const services = useGetAccountServices();
  const { createAccountExpense } = useAccountExpenseMutations();
  const { user } = useUserContext();
  const disabledConditions = useGetDisabledConditions();
  const allExpensesPageDisabledCondition = useMemo(() => {
    return getItem(
      DisabledConditionEnum.EXPENSES_ALLEXPENSES,
      disabledConditions
    );
  }, [disabledConditions]);

  const rows = useMemo(() => {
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
    return allRows || [];
  }, [invoices, products, expenseTypes, brands, vendors, locations, services]);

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
      {
        type: InputTypes.SELECT,
        formKey: "product",
        label: t("Product"),
        options: products.map((product) => ({
          value: product._id,
          label: product.name,
        })),
        placeholder: t("Product"),
        required: true,
        isDisabled:
          filterExpensesPanelFormElements?.type !== ExpenseTypes.STOCKABLE,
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
        isDisabled:
          filterExpensesPanelFormElements?.type !== ExpenseTypes.NONSTOCKABLE,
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
      {
        type: InputTypes.SELECT,
        formKey: "brand",
        label: t("Brand"),
        options: brands.map((brand) => ({
          value: brand._id,
          label: brand.name,
        })),
        isMultiple: true,
        placeholder: t("Brand"),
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
      products,
      services,
      vendors,
      brands,
      expenseTypes,
      paymentMethods,
      locations,
      filterExpensesPanelFormElements,
      setFilterExpensesPanelFormElements,
    ]
  );

  const expenseTypeInputOptions = useMemo(() => {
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
  }, [allExpenseForm, expenseTypes, products, services]);

  const brandInputOptions = useMemo(() => {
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
  }, [allExpenseForm, brands, products]);

  const vendorInputOptions = useMemo(() => {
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
  }, [allExpenseForm, vendors, products, services]);

  const quickCreateTarget = useMemo<QuickCreateTarget | undefined>(() => {
    if (
      allExpenseForm?.type === ExpenseTypes.STOCKABLE &&
      allExpenseForm?.product
    ) {
      return { kind: "product", id: allExpenseForm.product };
    }
    if (
      allExpenseForm?.type === ExpenseTypes.NONSTOCKABLE &&
      allExpenseForm?.service
    ) {
      return { kind: "service", id: allExpenseForm.service };
    }
    return undefined;
  }, [allExpenseForm?.type, allExpenseForm?.product, allExpenseForm?.service]);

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
        formKey: "type",
        label: t("Expense Category"),
        options: Object.entries(ExpenseTypes).map((item) => ({
          value: item[1],
          label: t(item[1]),
        })),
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
        createNew: createNewProduct(),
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
      {
        type: InputTypes.SELECT,
        formKey: "expenseType",
        label: t("Expense Type"),
        options: expenseTypeInputOptions.map((expenseType) => ({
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
        options: getActiveLocations(locations).map((input) => ({
          value: input._id,
          label: input.name,
        })),
        placeholder: t("Location"),
        required: true,
      },
      {
        type: InputTypes.SELECT,
        formKey: "brand",
        label: t("Brand"),
        options: brandInputOptions.map((brand) => ({
          value: brand._id,
          label: brand.name,
        })),
        placeholder: t("Brand"),
        isDisabled: allExpenseForm?.type === ExpenseTypes.NONSTOCKABLE,
        required: false,
        createNew: createNewFor("brand", quickCreateTarget),
      },
      {
        type: InputTypes.SELECT,
        formKey: "vendor",
        label: t("Vendor"),
        options: vendorInputOptions.map((vendor) => ({
          value: vendor._id,
          label: vendor.name,
        })),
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
        type: InputTypes.CHECKBOX,
        formKey: "isStockIncrement",
        label: t("Stock Increment"),
        placeholder: t("Stock Increment"),
        required: false,
        isDisabled: allExpenseForm?.type !== ExpenseTypes.STOCKABLE,
        isTopFlexRow: true,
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
      products,
      services,
      expenseTypeInputOptions,
      locations,
      brandInputOptions,
      vendorInputOptions,
      paymentMethods,
      allExpenseForm,
      createNewProduct,
      createNewFor,
      quickCreateTarget,
    ]
  );

  const formKeys = useMemo(
    () => [
      { key: "date", type: FormKeyTypeEnum.DATE },
      { key: "product", type: FormKeyTypeEnum.STRING },
      { key: "expenseType", type: FormKeyTypeEnum.STRING },
      { key: "location", type: FormKeyTypeEnum.STRING },
      { key: "brand", type: FormKeyTypeEnum.STRING },
      { key: "vendor", type: FormKeyTypeEnum.STRING },
      { key: "note", type: FormKeyTypeEnum.STRING },
      { key: "paymentMethod", type: FormKeyTypeEnum.STRING },
      { key: "isStockIncrement", type: FormKeyTypeEnum.BOOLEAN },
      { key: "quantity", type: FormKeyTypeEnum.NUMBER },
      { key: "isAfterCount", type: FormKeyTypeEnum.BOOLEAN },
    ],
    []
  );

  const isUnitPriceHidden = isActionDisabled(
    allExpensesPageDisabledCondition,
    ActionEnum.SHOW_UNIT_PRICES,
    user
  );

  const columns = useMemo(() => {
    const cols = [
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
      {
        key: t("Is After Count"),
        isSortable: true,
        correspondingKey: "isAfterCount",
      },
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
  }, [t, isUnitPriceHidden]);

  const rowKeys = useMemo(() => {
    const keys = [
      { key: "_id", className: "min-w-32 pr-2" },
      {
        key: "date",
        className: "min-w-32 pr-2",
        node: (row: any) => {
          return row?.formattedDate;
        },
      },
      {
        key: "type",
        className: "min-w-32 pr-2",
        node: (row: any) => {
          return t(row?.type);
        },
      },
      { key: "note", className: "min-w-40 pr-2" },
      {
        key: "brand",
        node: (row: any) => {
          return (
            <div>
              <p className="min-w-32 pr-2">{row?.brand ?? "-"}</p>
            </div>
          );
        },
      },
      {
        key: "vendor",
        node: (row: any) => {
          return (
            <div>
              <p className="min-w-32 pr-2">{row?.vendor ?? "-"}</p>
            </div>
          );
        },
      },
      {
        key: "lctn",
        node: (row: any) => {
          return (
            <div>
              <p className="min-w-32 pr-4">{row?.lctn ?? "-"}</p>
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
        key: "isAfterCount",
        node: (row: any) => {
          return row?.isAfterCount ? (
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
              <P1>{row?.unitPrice.toFixed(2).replace(/\.?0*$/, "")} ₺</P1>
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
                  .toFixed(2)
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
  }, [t, isUnitPriceHidden]);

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
              Number(allExpenseForm.price) -
              (Number(allExpenseForm?.discount ?? 0) / 100) *
                Number(allExpenseForm.price);
            createAccountExpense({
              ...allExpenseForm,
              paymentMethod:
                allExpenseForm.paymentMethod === NOTPAID
                  ? ""
                  : allExpenseForm.paymentMethod,
              isPaid: allExpenseForm.paymentMethod === NOTPAID ? false : true,
              quantity: Number(allExpenseForm.quantity),
              totalExpense:
                Number(discountedPrice) +
                Number(allExpenseForm?.vat ?? 0) *
                  (Number(discountedPrice) / 100) -
                Number(allExpenseForm?.deposit ?? 0),
              deposit: Number(allExpenseForm?.deposit ?? 0),
            });
            setAllExpenseForm({});
          }}
          additionalCancelFunction={() => {
            setAllExpenseForm({});
          }}
          submitItem={createAccountExpense as any}
          generalClassName="overflow-scroll min-w-[90%]"
          anotherPanelTopClassName=""
          topClassName="flex flex-col gap-2"
          nonImageInputsClassName="grid grid-cols-1 sm:grid-cols-2 gap-4"
          setForm={setAllExpenseForm}
          constantValues={{
            date: format(new Date(), "yyyy-MM-dd"),
            ...allExpenseForm,
            paymentMethod:
              allExpenseForm.paymentMethod === NOTPAID
                ? ""
                : allExpenseForm.paymentMethod,
            isPaid: allExpenseForm.paymentMethod === NOTPAID ? false : true,
            isAfterCount: true,
          }}
        />
      ),
      isModalOpen: isAddModalOpen,
      setIsModal: setIsAddModalOpen,
      isPath: false,
      icon: null,
      className: "bg-blue-500 hover:text-blue-500 hover:border-blue-500 ",
      isDisabled: isActionDisabled(
        allExpensesPageDisabledCondition,
        ActionEnum.ADD,
        user
      ),
    }),
    [
      t,
      isAddModalOpen,
      inputs,
      formKeys,
      allExpenseForm,
      createAccountExpense,
      setAllExpenseForm,
      allExpensesPageDisabledCondition,
      user,
    ]
  );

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
          allExpensesPageDisabledCondition,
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
      showExpensesFilters,
      setShowExpensesFilters,
      allExpensesPageDisabledCondition,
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
          totalPages: invoicesPayload.totalPages,
          totalRows: invoicesPayload.totalNumber,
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
  // Effect to reset current page when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [filterExpensesPanelFormElements, setCurrentPage]);

  return (
    <>
      <div className="w-[95%] mx-auto ">
        <GenericTable
          rowKeys={rowKeys}
          filters={tableFilters}
          columns={columns}
          outsideSortProps={outsideSort}
          outsideSearchProps={outsideSearchProps}
          rows={rows ?? []}
          title={t("All Expenses")}
          filterPanel={filterPanel}
          isSearch={false}
          {...(pagination && { pagination })}
          addButton={addButton}
          isActionsActive={false}
          isAllRowPerPageOption={false}
        />
      </div>
      {quickCreateModals}
    </>
  );
};

export default AllExpenses;
