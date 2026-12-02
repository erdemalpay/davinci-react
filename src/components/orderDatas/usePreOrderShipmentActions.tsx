import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useUserContext } from "../../context/User.context";
import {
  ActionEnum,
  DisabledConditionEnum,
  MenuItem,
  Order,
} from "../../types";
import { useGetDisabledConditions } from "../../utils/api/panelControl/disabledCondition";
import { getItem } from "../../utils/getItem";
import { isActionDisabled } from "../../utils/permissions";
import ButtonFilter from "../panelComponents/common/ButtonFilter";
import PreOrderShipmentModal from "./PreOrderShipmentModal";

type Props = {
  orders: Order[] | undefined;
  items: MenuItem[] | undefined;
  selectedItemIds: number[];
};

// "Shopify Pre Orders" tablosunun üstündeki gönderim butonu ve modalı. Sayfalamadan
// bağımsız: filtredeki tüm siparişler kurala göre değerlendirilir.
export const usePreOrderShipmentActions = ({
  orders,
  items,
  selectedItemIds,
}: Props) => {
  const { t } = useTranslation();
  const { user } = useUserContext();
  const disabledConditions = useGetDisabledConditions();
  const [isShipmentOpen, setIsShipmentOpen] = useState(false);

  const isShipmentDisabled = useMemo(
    () =>
      isActionDisabled(
        getItem(
          DisabledConditionEnum.ORDERDATAS_SHOPIFYPREORDERS,
          disabledConditions
        ),
        ActionEnum.CREATE_SHIPMENT_ORDER,
        user
      ),
    [disabledConditions, user]
  );

  const shipmentFilters = useMemo(
    () =>
      isShipmentDisabled
        ? []
        : [
            {
              isUpperSide: false,
              node: (
                <ButtonFilter
                  buttonName={t("Create Shipment Orders")}
                  onclick={() => setIsShipmentOpen(true)}
                />
              ),
            },
          ],
    [isShipmentDisabled, t]
  );

  const shipmentModal = isShipmentOpen ? (
    <PreOrderShipmentModal
      isOpen={true}
      close={() => setIsShipmentOpen(false)}
      orders={orders ?? []}
      selectedItemIds={selectedItemIds}
      items={items ?? []}
    />
  ) : null;

  return { shipmentFilters, shipmentModal };
};
