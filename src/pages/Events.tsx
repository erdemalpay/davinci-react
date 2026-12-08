import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import EventCalendarPoster from "../components/activities/eventCalendar/EventCalendarPoster";
import PublicFormCard, {
  PublicFormLoading,
} from "../components/common/PublicFormCard";
import { RegistrationSource } from "../types/tournament";
import { useGetPublicEventCalendar } from "../utils/api/eventCalendar";
import { useGetPublicEventQrButton } from "../utils/api/eventQr";
import { useGetOpenTournaments } from "../utils/api/tournament";
import { registrationUrl } from "../utils/registrationUrl";

// Turnuva ve ek etkinlik butonları aynı boyut ve stilde
const buttonClass =
  "block w-full rounded-2xl bg-blue-600 px-5 py-5 text-center text-lg font-bold text-white shadow-md hover:bg-blue-700";

// Kasadaki QR'ın açtığı sayfa: etkinlik takvimi afişi + kaydı açık turnuvalar + panelden tanımlanan ek buton
const Events = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  // Instagram profil linkine kendisi utm_source=ig ekler; parametresiz gelen kasadaki/afişteki QR'dır
  const source =
    searchParams.get("utm_source") === "ig"
      ? RegistrationSource.INSTAGRAM
      : RegistrationSource.QR;
  const tournaments = useGetOpenTournaments();
  const extraButton = useGetPublicEventQrButton();
  const calendar = useGetPublicEventCalendar();

  if (
    tournaments === undefined ||
    extraButton === undefined ||
    calendar === undefined
  )
    return <PublicFormLoading />;

  return (
    <PublicFormCard
      title={t("Welcome")}
      subtitle={t("Choose the event you want to join")}
      isBrandBackground
    >
      <div className="flex flex-col gap-4">
        {calendar ? <EventCalendarPoster calendar={calendar} /> : null}
        {tournaments.map((tournament) => (
          <a
            key={tournament._id}
            href={registrationUrl(tournament.slug, source)}
            className={buttonClass}
          >
            {tournament.name}
          </a>
        ))}
        {extraButton ? (
          <a href={extraButton.url} className={buttonClass}>
            {extraButton.title}
          </a>
        ) : null}
      </div>
    </PublicFormCard>
  );
};

export default Events;
