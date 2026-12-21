import { useTranslation } from "react-i18next";
import { usePrinter } from "../../hooks/usePrinter";
import {
  createPanelSettings,
  useGetPanelSettings,
  useResetRedisMutation,
} from "../../utils/api/panelControl/panelSettings";
import { GenericButton } from "../common/GenericButton";
import Loading from "../common/Loading";
import TextInput from "../panelComponents/FormElements/TextInput";
import { InputTypes } from "../panelComponents/shared/types";

const PanelSettings = () => {
  const { t } = useTranslation();
  const panelSettigns = useGetPanelSettings();
  const { mutate: resetRedis, isPending: isResettingRedis } = useResetRedisMutation();
  const { isConnected, connect } = usePrinter();
  return (
    <div className="w-5/6 sm:w-1/3 flex flex-col gap-2 px-4 py-4 border border-gray-200 rounded-lg bg-white shadow-sm mx-auto __className_a182b8 ">
      <TextInput
        type={InputTypes.CHECKBOX}
        label={t("Today is Holiday")}
        placeholder={t("Today is Holiday")}
        isTopFlexRow={true}
        value={panelSettigns?.isHoliday ?? false}
        onChange={(value) => {
          createPanelSettings({ isHoliday: value });
        }}
      />
      <TextInput
        type={InputTypes.CHECKBOX}
        label={t("Close Visit Entry")}
        placeholder={t("Close Visit Entry")}
        isTopFlexRow={true}
        value={panelSettigns?.isVisitEntryDisabled ?? false}
        onChange={(value) => {
          createPanelSettings({ isVisitEntryDisabled: value });
        }}
      />
      <TextInput
        type={InputTypes.CHECKBOX}
        label={t("Enable MeepLeo Assistant")}
        placeholder={t("Enable MeepLeo Assistant")}
        isTopFlexRow={true}
        value={panelSettigns?.isAssistantEnabled ?? false}
        onChange={(value) => {
          createPanelSettings({ isAssistantEnabled: value });
        }}
      />
      <TextInput
        type={InputTypes.CHECKBOX}
        label={t("Accept Orders From Mobile App")}
        placeholder={t("Accept Orders From Mobile App")}
        isTopFlexRow={true}
        value={panelSettigns?.isAppOrderingEnabled ?? false}
        onChange={(value) => {
          createPanelSettings({ isAppOrderingEnabled: value });
        }}
      />
      <GenericButton
        variant={isConnected ? "secondary" : "primary"}
        size="sm"
        onClick={connect}
      >
        {isConnected ? t("Printer Connected") : t("Connect Printer")}
      </GenericButton>
      <GenericButton
        variant="primary"
        size="sm"
        onClick={() => resetRedis()}
      >
        {t("Reset Redis")}
      </GenericButton>
      {isResettingRedis && <Loading />}
    </div>
  );
};

export default PanelSettings;
