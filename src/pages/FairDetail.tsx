import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MdOutlineInventory2, MdOutlinePointOfSale } from "react-icons/md";
import { useParams } from "react-router-dom";
import FairProductsTab from "../components/fair/FairProductsTab";
import FairSaleList from "../components/fair/FairSaleList";
import { Header } from "../components/header/Header";
import PageNavigator from "../components/panelComponents/PageNavigator/PageNavigator";
import UnifiedTabPanel from "../components/panelComponents/TabPanel/UnifiedTabPanel";
import { FixedLocationProvider } from "../context/Location.context";
import { Routes } from "../navigation/constants";
import { useGetFairs } from "../utils/api/fair";

const FairDetail = () => {
  const { t } = useTranslation();
  const { fairId } = useParams<{ fairId: string }>();
  const fairs = useGetFairs();
  const fair = fairs.find((item) => String(item?._id) === fairId);
  const [activeTab, setActiveTab] = useState<number>(0);

  if (!fair) {
    return (
      <>
        <Header showLocationSelector={false} />
        {/* Liste henüz yüklenmediyse "bulunamadı" göstermeyelim */}
        {fairs.length > 0 && (
          <div className="flex items-center justify-center py-20 text-gray-400 text-sm">
            {t("Fair not found")}
          </div>
        )}
      </>
    );
  }

  const pageNavigations = [
    { name: t("Fairs"), path: Routes.FairSales, canBeClicked: true },
    { name: fair.location.name, path: "", canBeClicked: false },
  ];

  const tabs = [
    {
      number: 0,
      label: "Products",
      icon: <MdOutlineInventory2 className="text-lg font-thin" />,
      count: fair.items.length,
      content: <FairProductsTab fair={fair} />,
      isDisabled: false,
    },
    {
      number: 1,
      label: "Sales",
      icon: <MdOutlinePointOfSale className="text-lg font-thin" />,
      content: (
        <FixedLocationProvider locationId={fair.location._id}>
          <FairSaleList fair={fair} />
        </FixedLocationProvider>
      ),
      isDisabled: false,
    },
  ];

  return (
    <>
      <Header showLocationSelector={false} />
      <PageNavigator navigations={pageNavigations} />
      <div className="flex flex-col gap-2 mt-5">
        <UnifiedTabPanel
          tabs={tabs}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
      </div>
    </>
  );
};

export default FairDetail;
