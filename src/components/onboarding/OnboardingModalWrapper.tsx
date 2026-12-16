import { subMonths } from "date-fns";
import { useState } from "react";
import { isPartnerKitchen } from "../../types";
import { useGetReleaseNotes } from "../../utils/api/panelControl/releaseNote";
import { useGetUser } from "../../utils/api/user";
import { getSeenReleaseIds } from "../../utils/onboardingStorage";
import { OnboardingModal } from "./OnboardingModal";
import { ReleaseNoteApproval } from "./ReleaseNoteApproval";

export function OnboardingModalWrapper() {
  const user = useGetUser();
  const allReleases = useGetReleaseNotes();
  const [dismissed, setDismissed] = useState(false);

  if (!allReleases || !user?._id) return null;
  if (isPartnerKitchen(user.role?._id)) return null;

  const seen = getSeenReleaseIds(user._id);
  const userStart = user.jobStartDate ? new Date(user.jobStartDate) : null;
  const oneMonthAgo = subMonths(new Date(), 1);
  const unseenReleases = allReleases
    .filter((r) => {
      if (!r.isPublished) return false;
      if (seen.includes(r.releaseId)) return false;
      if (r.date && new Date(r.date) < oneMonthAgo) return false;
      if (userStart && r.date) {
        return new Date(r.date) >= userStart;
      }
      return true;
    })
    .sort((a, b) => a._id - b._id);

  if (dismissed || unseenReleases.length === 0) {
    return <ReleaseNoteApproval releases={allReleases} />;
  }

  return (
    <OnboardingModal
      releases={unseenReleases}
      onClose={() => setDismissed(true)}
    />
  );
}
