import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { IoCheckmark, IoCloseOutline } from "react-icons/io5";
import { toast } from "react-toastify";
import { ActionEnum, DisabledConditionEnum, ExpirationListType } from "../../types";
import { useGetAccountExpenseTypes } from "../../utils/api/account/expenseType";
import { useGetAccountProducts } from "../../utils/api/account/product";
import {
  useExpirationListMutations,
  useGetExpirationLists,
} from "../../utils/api/expiration/expirationList";
import { useGetStockLocations } from "../../utils/api/location";
import { useGetDisabledConditions } from "../../utils/api/panelControl/disabledCondition";
import { getItem } from "../../utils/getItem";
import { getActiveLocations } from "../../utils/locationVisibility";
import { ExpenseTypeInput } from "../../utils/panelInputs";
import { CheckSwitch } from "../common/CheckSwitch";
import GenericTable from "../panelComponents/Tables/GenericTable";
import SwitchButton from "../panelComponents/common/SwitchButton";
import { RowKeyType } from "../panelComponents/shared/types";
import { useUserContext } from "../../context/User.context";

type FormElementsState = {
  [key: string]: any;
};

const ExpirationListProducts = () => {
  const { t } = useTranslation();
  const { user } = useUserContext();
  const expirationLists = useGetExpirationLists();
  const [tableKey, setTableKey] = useState(0);
  const products = useGetAccountProducts();
  const locations = useGetStockLocations();
  const disabledConditions = useGetDisabledConditions();
  const [isEnableEdit, setIsEnableEdit] = useState(false);
  const { updateExpirationList } = useExpirationListMutations();
  const expenseTypes = useGetAccountExpenseTypes();
  const [filterPanelFormElements, setFilterPanelFormElements] =
    useState<FormElementsState>({
      expenseType: "",
    });
  const [showFilters, setShowFilters] = useState(false);

  const expirationListProductsPageDisabledCondition = useMemo(() => {
    return getItem(
      DisabledConditionEnum.EXPIRATIONS_EXPIRATIONLISTPRODUCTS,
      disabledConditions
    );
  }, [disabledConditions]);

  const isActionDisabled = useCallback(
    (actionType: ActionEnum) => {
      if (!user?.role?._id) {
        return true;
      }
      const action = expirationListProductsPageDisabledCondition?.actions?.find(
        (ac) => ac.action === actionType
      );
      if (!action) {
        return false;
      }
      return !action.permissionsRoles?.includes(user.role._id);
    },
    [expirationListProductsPageDisabledCondition, user]
  );
  const filterPanelInputs = useMemo(() => [ExpenseTypeInput({ expenseTypes: expenseTypes, t })], [expenseTypes, t]);
  const allRows = products.filter((product) => {
    return (
      filterPanelFormElements.expenseType === "" ||
      product.expenseType?.includes(filterPanelFormElements.expenseType)
    );
  });

  const [rows, setRows] = useState(allRows);
  function handleExpirationListUpdate(
    row: any,
    expirationList: ExpirationListType
  ) {
    if (expirationList?.products?.find((item) => item.product === row._id)) {
      const newProducts = expirationList?.products?.filter(
        (item) => item.product !== row._id
      );
      updateExpirationList({
        id: expirationList._id,
        updates: { products: newProducts },
      });
    } else {
      const newProducts = expirationList.products || [];
      newProducts.push({
        product: row._id,
        locations: getActiveLocations(locations).map((location) => location._id),
      });
      updateExpirationList({
        id: expirationList._id,
        updates: { products: newProducts },
      });

      toast.success(`${t("Expiration List updated successfully")}`);
    }
  }

  const columns = [{ key: t("Name"), isSortable: true }];

  const checkProductIsInExpirationLists = (product: string) => {
    return expirationLists?.some((expirationList) =>
      expirationList?.products?.some((item) => item.product === product)
    );
  };
  const rowKeys: RowKeyType<any>[] = [
    {
      key: "name",
      node: (row) => {
        const className = checkProductIsInExpirationLists(row._id)
          ? ""
          : "bg-red-200 w-fit px-2 py-1 rounded-md text-white";
        return <div className={className}>{row.name}</div>;
      },
    },
  ];

  // Adding location columns and rowkeys
  for (const expirationList of expirationLists) {
    columns.push({ key: expirationList.name, isSortable: true });
    rowKeys.push({
      key: expirationList._id,
      node: (row: any) => {
        const isChecked = expirationList?.products?.some(
          (item) => item.product === row._id
        );
        return isEnableEdit ? (
          <div>
            <CheckSwitch
              checked={isChecked ?? false}
              onChange={() => handleExpirationListUpdate(row, expirationList)}
            />
          </div>
        ) : isChecked ? (
          <IoCheckmark className={`text-blue-500 text-2xl`} />
        ) : (
          <IoCloseOutline className={`text-red-800 text-2xl`} />
        );
      },
    });
  }
  const filters = [
    {
      label: t("Enable Edit"),
      isDisabled: isActionDisabled(ActionEnum.ENABLEEDIT),
      isUpperSide: true,
      node: <SwitchButton checked={isEnableEdit} onChange={setIsEnableEdit} />,
    },
    {
      label: t("Show Filters"),
      isUpperSide: true,
      node: <SwitchButton checked={showFilters} onChange={setShowFilters} />,
    },
  ];
  const filterPanel = {
    isFilterPanelActive: showFilters,
    inputs: filterPanelInputs,
    formElements: filterPanelFormElements,
    setFormElements: setFilterPanelFormElements,
    closeFilters: () => setShowFilters(false),
  };
  useEffect(() => {
    setRows(allRows);
    setTableKey((prev) => prev + 1);
  }, [
    expirationLists,
    locations,
    products,
    expenseTypes,
    filterPanelFormElements,
  ]);
  return (
    <>
      <div className="w-[95%] mx-auto ">
        <GenericTable
          key={tableKey}
          rowKeys={rowKeys}
          columns={columns}
          filters={filters}
          rows={rows}
          filterPanel={filterPanel}
          title={t("Expiration List Products")}
          isActionsActive={false}
        />
      </div>
    </>
  );
};

export default ExpirationListProducts;
