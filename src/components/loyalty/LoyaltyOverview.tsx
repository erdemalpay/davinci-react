import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  LoyaltyCouponStatus,
  LoyaltyTransactionType,
  useGetLoyaltySettings,
  useGetLoyaltySummary,
  useUpdateLoyaltySettingsMutation,
} from "../../utils/api/loyalty";
import StatCard from "../common/StatCard";
import { formatLoyaltyDate } from "./loyaltyTableParts";

type TierRow = { minSpend: string; rate: string };

type SettingsForm = {
  isActive: boolean;
  earnRate: string;
  tiers: TierRow[];
  tierWindowDays: string;
  excludedCustomerTag: string;
  couponValidityDays: string;
  minRedeemPoints: string;
};

// Program totals and the settings (rate, coupon validity, minimum to redeem).
export default function LoyaltyOverview() {
  const { t } = useTranslation();
  const summary = useGetLoyaltySummary();
  const settings = useGetLoyaltySettings();
  const { mutate: updateSettings, isPending } =
    useUpdateLoyaltySettingsMutation();
  const [form, setForm] = useState<SettingsForm | null>(null);

  useEffect(() => {
    if (!settings) return;
    setForm({
      isActive: settings.isActive,
      earnRate: String(settings.earnRate),
      tiers: (settings.tiers ?? []).map((tier) => ({
        minSpend: String(tier.minSpend),
        rate: String(tier.rate),
      })),
      tierWindowDays: String(settings.tierWindowDays ?? 180),
      excludedCustomerTag: settings.excludedCustomerTag ?? "",
      couponValidityDays: String(settings.couponValidityDays),
      minRedeemPoints: String(settings.minRedeemPoints),
    });
  }, [settings]);

  const month = summary?.thisMonth ?? {};
  const coupons = summary?.coupons ?? {};
  const monthEarned =
    (month[LoyaltyTransactionType.EARN]?.points ?? 0) +
    (month[LoyaltyTransactionType.EARN_REVERSAL]?.points ?? 0);
  const monthRedeemed = -(month[LoyaltyTransactionType.REDEEM]?.points ?? 0);

  const setTier = (index: number, field: keyof TierRow, value: string) =>
    setForm((prev) =>
      prev
        ? {
            ...prev,
            tiers: prev.tiers.map((tier, i) =>
              i === index ? { ...tier, [field]: value } : tier
            ),
          }
        : prev
    );

  const numberField = (
    key: "earnRate" | "couponValidityDays" | "minRedeemPoints" | "tierWindowDays",
    label: string,
    hint: string,
    step: string
  ) => (
    <label className="flex flex-col gap-1">
      <span className="text-sm text-gray-700">{label}</span>
      <input
        type="number"
        step={step}
        min={0}
        className="border border-gray-300 rounded px-3 py-2"
        value={form?.[key] ?? ""}
        onChange={(e) =>
          setForm((prev) => (prev ? { ...prev, [key]: e.target.value } : prev))
        }
      />
      <span className="text-xs text-gray-400">{hint}</span>
    </label>
  );

  return (
    <div className="w-[95%] mx-auto flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          variant="large"
          label={t("Unused Points")}
          value={`${summary?.outstandingPoints ?? 0} ₺`}
          hint={t("What the points customers hold are worth")}
        />
        <StatCard
          variant="large"
          label={t("Customers with Points")}
          value={summary?.accountCount ?? 0}
        />
        <StatCard
          variant="large"
          label={t("Earned This Month")}
          value={monthEarned}
          hint={t("After refunds and cancellations")}
        />
        <StatCard variant="large" label={t("Turned into Coupons This Month")} value={monthRedeemed} />
        <StatCard
          variant="large"
          label={t("Active Coupons")}
          value={coupons[LoyaltyCouponStatus.ACTIVE]?.count ?? 0}
          hint={`${coupons[LoyaltyCouponStatus.ACTIVE]?.value ?? 0} ₺`}
        />
        <StatCard
          variant="large"
          label={t("Used Coupons")}
          value={coupons[LoyaltyCouponStatus.USED]?.count ?? 0}
          hint={`${coupons[LoyaltyCouponStatus.USED]?.value ?? 0} ₺`}
        />
        <StatCard
          variant="large"
          label={t("Expired Coupons")}
          value={coupons[LoyaltyCouponStatus.EXPIRED]?.count ?? 0}
          hint={`${coupons[LoyaltyCouponStatus.EXPIRED]?.value ?? 0} ₺`}
        />
        <StatCard variant="large" label={t("Total Earned")} value={summary?.totalEarned ?? 0} />
      </div>

      {form && (
        <div className="border border-gray-200 rounded-md p-4 bg-white flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="font-medium text-gray-700">{t("Program Settings")}</p>
            {settings?.updatedAt && (
              <p className="text-xs text-gray-400">
                {t("Last change")}: {formatLoyaltyDate(settings.updatedAt)}
              </p>
            )}
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm((prev) =>
                  prev ? { ...prev, isActive: e.target.checked } : prev
                )
              }
            />
            <span className="text-sm text-gray-700">
              {t("Program is on (points are earned and coupons can be created)")}
            </span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {numberField(
              "earnRate",
              t("Earn rate (%)"),
              t("Used only when there are no tiers below."),
              "0.1"
            )}
            {numberField(
              "couponValidityDays",
              t("Coupon validity (days)"),
              t("Unused points of an expired coupon are not given back."),
              "1"
            )}
            {numberField(
              "minRedeemPoints",
              t("Minimum points for a coupon"),
              t("1 point = 1 ₺ off."),
              "1"
            )}
          </div>
          <div className="flex flex-col gap-3 border-t border-gray-100 pt-4">
            <p className="font-medium text-gray-700">{t("Tiers")}</p>
            <p className="text-xs text-gray-500">
              {t(
                "The rate depends on what the customer paid in the period below: orders after discounts and refunds, without shipping. The order being earned on counts too."
              )}
            </p>
            {form.tiers.map((tier, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  step="1"
                  className="border border-gray-300 rounded px-3 py-2 w-40"
                  value={tier.minSpend}
                  onChange={(e) => setTier(index, "minSpend", e.target.value)}
                />
                <span className="text-sm text-gray-500">{t("₺ and above")}</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  className="border border-gray-300 rounded px-3 py-2 w-24"
                  value={tier.rate}
                  onChange={(e) => setTier(index, "rate", e.target.value)}
                />
                <span className="text-sm text-gray-500">%</span>
                <button
                  type="button"
                  className="text-red-500 text-sm px-2"
                  onClick={() =>
                    setForm((prev) =>
                      prev
                        ? { ...prev, tiers: prev.tiers.filter((_, i) => i !== index) }
                        : prev
                    )
                  }
                >
                  {t("Remove")}
                </button>
              </div>
            ))}
            <div>
              <button
                type="button"
                className="text-blue-600 text-sm"
                onClick={() =>
                  setForm((prev) =>
                    prev
                      ? { ...prev, tiers: [...prev.tiers, { minSpend: "", rate: "" }] }
                      : prev
                  )
                }
              >
                + {t("Add tier")}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {numberField(
                "tierWindowDays",
                t("Tier period (days)"),
                t("Spending older than this no longer counts."),
                "1"
              )}
              <label className="flex flex-col gap-1">
                <span className="text-sm text-gray-700">{t("Excluded customer tag")}</span>
                <input
                  type="text"
                  className="border border-gray-300 rounded px-3 py-2"
                  value={form.excludedCustomerTag}
                  onChange={(e) =>
                    setForm((prev) =>
                      prev ? { ...prev, excludedCustomerTag: e.target.value } : prev
                    )
                  }
                />
                <span className="text-xs text-gray-400">
                  {t("Shopify customers with this tag (corporate) earn no points.")}
                </span>
              </label>
            </div>
          </div>
          <div>
            <button
              type="button"
              disabled={isPending}
              className="px-4 py-2 rounded bg-blue-600 text-white disabled:bg-gray-300"
              onClick={() =>
                updateSettings({
                  isActive: form.isActive,
                  earnRate: Number(form.earnRate),
                  tiers: form.tiers
                    .filter((tier) => tier.minSpend !== "" && tier.rate !== "")
                    .map((tier) => ({
                      minSpend: Number(tier.minSpend),
                      rate: Number(tier.rate),
                    })),
                  tierWindowDays: Number(form.tierWindowDays),
                  excludedCustomerTag: form.excludedCustomerTag.trim(),
                  couponValidityDays: Number(form.couponValidityDays),
                  minRedeemPoints: Number(form.minRedeemPoints),
                })
              }
            >
              {t("Save")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
