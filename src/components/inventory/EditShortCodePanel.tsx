import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useGetInventoryGames,
  useUpdateInventoryGameMutation,
} from "../../utils/api/inventory";
import { getItem } from "../../utils/getItem";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";

type ShortCodeForm = { shortCode?: string };
type Props = { isOpen: boolean; close: () => void; gameId: number };

const formKeys = [{ key: "shortCode", type: FormKeyTypeEnum.STRING }];

// Oyunun kutu kısaltmasını değiştirir; tüm kutuları yeni koda geçer (DELAO-1 → DERL-1).
const EditShortCodePanel = ({ isOpen, close, gameId }: Props) => {
  const { t } = useTranslation();
  const games = useGetInventoryGames();
  const updateInventoryGame = useUpdateInventoryGameMutation();
  const game = getItem(gameId, games);
  const [form, setForm] = useState<ShortCodeForm>({});
  const shortCode = (form.shortCode ?? game?.shortCode ?? "")
    .trim()
    .toUpperCase();
  const usedBy = games.find(
    (other) => other._id !== gameId && other.shortCode === shortCode
  );

  const inputs = useMemo(
    () => [
      {
        type: InputTypes.TEXT,
        formKey: "shortCode",
        label: t("Game short code"),
        placeholder: t("Game short code"),
        required: true,
      },
    ],
    [t]
  );

  if (!game) return null;
  return (
    <GenericAddEditPanel<ShortCodeForm>
      isOpen={isOpen}
      close={close}
      header={`${t("Edit")} ${game.name}`}
      inputs={inputs}
      formKeys={formKeys}
      setForm={setForm}
      isEditMode={true}
      itemToEdit={{ id: gameId, updates: { shortCode: game.shortCode } }}
      submitItem={() =>
        updateInventoryGame({ id: gameId, updates: { shortCode } })
      }
      upperMessage={[
        usedBy
          ? t("This short code is used by {{game}}", { game: usedBy.name })
          : t("All box labels of this game must be reprinted after the change"),
      ]}
      isSubmitButtonActive={!usedBy && shortCode !== game.shortCode}
      topClassName="flex flex-col gap-2 "
    />
  );
};

export default EditShortCodePanel;
