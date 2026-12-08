import { format } from "date-fns";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useUserContext } from "../../context/User.context";
import { ReleaseNote } from "../../types";
import { UpdatePayload } from "../../utils/api";
import { useReleaseNoteMutations } from "../../utils/api/panelControl/releaseNote";
import {
  getSeenReleaseIds,
  markReleaseSeen,
} from "../../utils/onboardingStorage";
import { parseItemsText, serializeItems } from "../../utils/releaseNoteItems";
import { GenericButton } from "../common/GenericButton";
import GenericAddEditPanel from "../panelComponents/FormElements/GenericAddEditPanel";
import { FormKeyTypeEnum, InputTypes } from "../panelComponents/shared/types";
import { OnboardingModal } from "./OnboardingModal";

// Taslağı onaylayan kişiler (kullanıcı _id)
const APPROVER_IDS = ["erdem", "hilmi"];

type DraftFormValues = { title: string; itemsText: string };

type Props = { releases: ReleaseNote[] };

/** En yeni sürüm notu taslaksa, onaylayacak kişilere gösterir. */
export function ReleaseNoteApproval({ releases }: Props) {
  const { t } = useTranslation();
  const { user } = useUserContext();
  const { updateReleaseNote } = useReleaseNoteMutations();
  const [postponedKey, setPostponedKey] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  const latest = [...releases].sort((a, b) => b._id - a._id)[0];

  if (!user || !APPROVER_IDS.includes(user._id)) return null;
  if (!latest || latest.isPublished) return null;

  // Tarih de anahtarda: taslağa yeni hafta eklenip tarihi değişince yeniden sorulur.
  const draftKey = `draft-${latest.releaseId}-${latest.date}`;
  if (
    postponedKey === draftKey ||
    getSeenReleaseIds(user._id).includes(draftKey)
  ) {
    return null;
  }

  const handlePostpone = () => {
    markReleaseSeen(user._id, draftKey);
    setPostponedKey(draftKey);
  };

  const handlePublish = () => {
    markReleaseSeen(user._id, latest.releaseId);
    updateReleaseNote({
      id: latest._id,
      updates: { isPublished: true, date: format(new Date(), "yyyy-MM-dd") },
    });
  };

  const handleEdit = (
    item: DraftFormValues | UpdatePayload<DraftFormValues>
  ) => {
    if (!("updates" in item)) return;
    const { title, itemsText } = item.updates;
    updateReleaseNote({
      id: latest._id,
      updates: { title, items: parseItemsText(itemsText ?? "") },
    });
  };

  if (isEditing) {
    return (
      <div className="relative z-[99999]">
        <GenericAddEditPanel<DraftFormValues>
          isOpen={isEditing}
          close={() => setIsEditing(false)}
          inputs={[
            {
              type: InputTypes.TEXT,
              formKey: "title",
              label: t("ReleaseNotesTitle"),
              placeholder: t("ReleaseNotesTitlePlaceholder"),
              required: true,
            },
            {
              type: InputTypes.TEXTAREA,
              formKey: "itemsText",
              label: t("ReleaseNotesItems"),
              placeholder: t("ReleaseNotesItemsPlaceholder"),
              required: true,
            },
          ]}
          formKeys={[
            { key: "title", type: FormKeyTypeEnum.STRING },
            { key: "itemsText", type: FormKeyTypeEnum.STRING },
          ]}
          submitItem={handleEdit}
          isEditMode={true}
          topClassName="flex flex-col gap-2"
          itemToEdit={{
            id: latest._id,
            updates: {
              title: latest.title,
              itemsText: serializeItems(latest.items),
            },
          }}
        />
      </div>
    );
  }

  return (
    <OnboardingModal
      releases={[latest]}
      onClose={handlePostpone}
      footer={
        <>
          <p className="mb-3 text-sm text-neutral-600">
            {t("ReleaseNotesApprovalInfo")}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <GenericButton variant="ghost" onClick={handlePostpone}>
              {t("Later")}
            </GenericButton>
            <GenericButton variant="outline" onClick={() => setIsEditing(true)}>
              {t("Edit")}
            </GenericButton>
            <GenericButton onClick={handlePublish}>
              {t("ReleaseNotesPublish")}
            </GenericButton>
          </div>
        </>
      }
    />
  );
}
