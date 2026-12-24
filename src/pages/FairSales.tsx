import { useTranslation } from "react-i18next";
import FairSaleList from "../components/fair/FairSaleList";
import { Header } from "../components/header/Header";
import { FixedLocationProvider } from "../context/Location.context";
import { FairLocationId } from "../types";
import { useGetSellLocations } from "../utils/api/location";

const FairSales = () => {
  const { t } = useTranslation();
  const locations = useGetSellLocations();
  const isFairActive = locations.some(
    (location) => location._id === FairLocationId && location.active
  );

  return (
    <>
      <Header showLocationSelector={false} />
      {isFairActive ? (
        <FixedLocationProvider locationId={FairLocationId}>
          <FairSaleList />
        </FixedLocationProvider>
      ) : (
        locations.length > 0 && (
          <p className="mt-10 text-center">
            {t("Fair location is not defined")}
          </p>
        )
      )}
    </>
  );
};

export default FairSales;
