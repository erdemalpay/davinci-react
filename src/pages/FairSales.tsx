import { useNavigate } from "react-router-dom";
import FairList from "../components/fair/FairList";
import { Header } from "../components/header/Header";
import { Routes } from "../navigation/constants";

const FairSales = () => {
  const navigate = useNavigate();

  return (
    <>
      <Header showLocationSelector={false} />
      <div className="w-[95%] mx-auto mt-6">
        <FairList
          onSelectFair={(fairId) => navigate(`${Routes.FairSales}/${fairId}`)}
        />
      </div>
    </>
  );
};

export default FairSales;
