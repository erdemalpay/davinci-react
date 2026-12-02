import { format } from "date-fns";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { MenuItem, Order } from "../../types";
import { usePreOrderShipmentMutation } from "../../utils/api/order/order";
import { getItem } from "../../utils/getItem";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import { downloadShipmentList } from "./preOrderShipmentPdf";
import {
  buildShipmentPlan,
  listPreOrderProducts,
  ShipmentPreview,
} from "./preOrderShipmentPreview";

type Props = {
  isOpen: boolean;
  close: () => void;
  orders: Order[];
  selectedItemIds: number[];
  items: MenuItem[];
};

// Tek soru "hangi ürün geldi?"; hangi siparişte ne gideceği kuraldan çıkar.
// Oluştur'dan sonra liste Erdem'in çıktısındaki gibi PDF olarak indirilir.
const PreOrderShipmentModal = ({
  isOpen,
  close,
  orders,
  selectedItemIds,
  items,
}: Props) => {
  const { t } = useTranslation();
  const { createPreOrderShipment } = usePreOrderShipmentMutation();

  const products = useMemo(
    () => listPreOrderProducts(orders, items),
    [orders, items]
  );
  // Ürün filtresinde gelen ürün seçiliyse hazır gelsin.
  const defaultItemIds = useMemo(
    () =>
      products
        .map((product) => product.itemId)
        .filter((itemId) => selectedItemIds.includes(itemId)),
    [products, selectedItemIds]
  );
  const [form, setForm] = useState<{ itemIds: number[] }>({
    itemIds: defaultItemIds,
  });

  const plan = useMemo(
    () => buildShipmentPlan(orders, items, form.itemIds ?? [], new Date()),
    [orders, items, form.itemIds]
  );

  const inputs = useMemo(
    () => [
      {
        type: InputTypes.SELECT,
        formKey: "itemIds",
        label: t("Arrived Products"),
        options: products.map((product) => ({
          value: product.itemId,
          label: `${product.name} (${product.count})`,
        })),
        placeholder: t("Arrived Products"),
        required: true,
        isMultiple: true,
      },
    ],
    [products, t]
  );
  const formKeys = useMemo(
    () => [{ key: "itemIds", type: FormKeyTypeEnum.ARRAY }],
    []
  );

  const formatPreview = (preview: ShipmentPreview) =>
    `#${preview.shopifyOrderNumber}: ${preview.sendNames.join(" + ")}${
      preview.waitingNames.length > 0
        ? ` (${t("Waiting")}: ${preview.waitingNames.join(", ")})`
        : ""
    }`;

  const upperMessage = [
    t("A 0 TL shipment order will be created for {{count}} Shopify orders.", {
      count: plan.copies.length,
    }),
    ...plan.copies.map(formatPreview),
    `${t("Open orders shipping under their own number")} (${
      plan.ownNumber.length
    })`,
    ...plan.ownNumber.map(formatPreview),
    `${t("Pick-up – customer will be notified")} (${
      plan.pickupOrderNumbers.length
    }): ${plan.pickupOrderNumbers.map((number) => `#${number}`).join(", ")}`,
    `${t("Shipment orders already created")} (${plan.createdCopies.length})`,
    ...plan.createdCopies.map(
      (copy) =>
        `#${copy.shopifyOrderNumber} → ${
          copy.copyNumber
        }: ${copy.sendNames.join(" + ")}`
    ),
  ];

  return (
    <GenericAddEditPanel
      isOpen={isOpen}
      close={close}
      inputs={inputs}
      formKeys={formKeys}
      constantValues={{ itemIds: defaultItemIds }}
      setForm={setForm}
      upperMessage={upperMessage}
      // Pencere açık kalır: kopya numaraları listeye düşer, sonra indirilir.
      isCreateCloseActive={false}
      cancelButtonLabel="Close"
      additionalButtons={[
        {
          label: t("Download List (PDF)"),
          isInputRequirementCheck: true,
          onClick: () => {
            // Numarasız liste yazdırılmasın: önce kopyalar açılmalı.
            if (plan.copies.length > 0) {
              toast.error(t("Create the shipment orders first."));
              return;
            }
            void downloadShipmentList(
              plan,
              (form.itemIds ?? []).map(
                (itemId) => getItem(itemId, items)?.name ?? ""
              ),
              format(new Date(), "dd.MM.yyyy"),
              t
            );
          },
        },
      ]}
      submitItem={(item) => {
        void item;
      }}
      submitFunction={() => {
        if (plan.copies.length === 0) {
          toast.error(t("There is no shipment order to create."));
          return;
        }
        // Sunucu kuralı yeniden uygular.
        const orderIds = plan.copies.flatMap((preview) => preview.orderIds);
        createPreOrderShipment(
          { orderIds },
          {
            onSuccess: (response) => {
              const created = response?.created?.length ?? 0;
              const failed = response?.failed?.length ?? 0;
              toast.success(
                t("{{created}} shipment orders created.", { created })
              );
              if (failed > 0) {
                toast.error(
                  t("{{failed}} shipment orders could not be created.", {
                    failed,
                  })
                );
              }
              // Kopya açılıp panele bağlanamadıysa mesajda numarası var;
              // görülmezse tekrar denenip ikinci kopya açılabilir.
              response?.failed?.forEach((failure) => {
                const orderNumber = plan.copies.find(
                  (preview) => preview.shopifyOrderId === failure.shopifyOrderId
                )?.shopifyOrderNumber;
                toast.error(`#${orderNumber ?? ""}: ${failure.message}`);
              });
            },
          }
        );
      }}
      isEditMode={false}
    />
  );
};

export default PreOrderShipmentModal;
